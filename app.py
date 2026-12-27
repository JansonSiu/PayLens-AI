import os
from demo import ensure_demo
from typing import Literal
import market_monitor
from functools import partial
import json
import sqlite3
from contextlib import closing
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from request_limits import RequestLimits
from starlette.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

from pipeline import DB
from quarters import FPS_SQL, comparisons
from research import answer, NAMES, Refusal
from reports import make_report
from comparisons import compare, PERIOD
from freshness import describe
from rag import rag_answer
from dialogue import Context, respond


ensure_demo()
PUBLIC = True  # Retain the restricted API and disable model calls in this edition.
RIGHTS=json.loads(Path(__file__).with_name("web").joinpath("rights.json").read_text())
app = FastAPI(title="PayLens AI", openapi_url=None if PUBLIC else "/openapi.json")


app.add_middleware(RequestLimits,public=PUBLIC)


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse({"detail":"Check the request fields and format."},status_code=422)


def check_snapshot():
    with closing(sqlite3.connect(DB.as_uri()+"?mode=ro", uri=True)) as db:
        if not db.execute("SELECT 1 FROM fps LIMIT 1").fetchone():
            raise RuntimeError("Empty snapshot")


if PUBLIC:
    check_snapshot()
    hosts=["localhost","127.0.0.1"]
    for host in os.getenv("PAYLENS_HOSTS","").split(","):
        if host.strip():
            if "*" in host:
                raise ValueError("Explicit hostnames required")
            hosts.append(host.strip().lower())
    app.add_middleware(TrustedHostMiddleware,allowed_hosts=hosts,www_redirect=False)

    @app.middleware("http")
    async def public_headers(request, call_next):
        response=await call_next(request)
        response.headers['Permissions-Policy']='camera=(), microphone=(), geolocation=(), payment=()'
        response.headers['X-Frame-Options']='DENY'
        response.headers['Link']='<'+RIGHTS['terms']+'>; rel="terms-of-service", </rights.json>; rel="license"'
        response.headers['Cross-Origin-Resource-Policy']='same-origin'
        response.headers["Content-Security-Policy"] = ("default-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"]="no-store"
        return response


@app.get("/healthz")
def health():
    try:
        check_snapshot()
    except (RuntimeError,sqlite3.Error) as exc:
        raise HTTPException(503,"Snapshot unavailable") from exc
    return {"status":"ok"}


@app.get("/api/fps")
def fps():
    if not DB.exists():
        raise HTTPException(503, "Run python pipeline.py first")
    with closing(sqlite3.connect(f"{DB.as_uri()}?mode=ro", uri=True)) as db:
        db.execute("BEGIN")
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name='fps'").fetchone():
            raise HTTPException(503, "No completed ingestion yet")
        db.row_factory = sqlite3.Row
        rows = db.execute("""SELECT month,category,volume,cents/100.0 AS value,
            cents/100.0/nullif(volume,0) AS average FROM fps ORDER BY month""")
        has_svf = db.execute("SELECT 1 FROM sqlite_master WHERE name='svf'").fetchone()
        has_cards = db.execute("SELECT 1 FROM sqlite_master WHERE name='cards'").fetchone()
        def chart(table):
            return comparisons(db.execute(f"SELECT * FROM {table} ORDER BY period,category"))
        return {"public":PUBLIC,"rights":RIGHTS,"monitor":market_monitor.scan(db),
                "freshness":describe(db,DB.parent.parent,PUBLIC),"cards": chart("cards") if has_cards else [],
                "rows": [dict(r) for r in rows],
                "quarters": comparisons(db.execute(FPS_SQL)),
                "svf": chart("svf") if has_svf else [],
                "sources": [dict(r) for r in db.execute("SELECT * FROM sources")]}



if PUBLIC:
    @app.get('/api/chart/{series}')
    def chart_data(series:Literal['cards','svf']):
        with closing(sqlite3.connect(DB.as_uri()+'?mode=ro',uri=True)) as db:
            db.row_factory=sqlite3.Row
            stock=',circulation' if series=='cards' else ''
            records=db.execute(f'SELECT period,category,volume,value,url,published{stock} FROM {series} ORDER BY period,category')
            return dict(rows=comparisons(records),rights=RIGHTS)


def attributed(result):
    return {**result, "rights": RIGHTS} if PUBLIC else result


class Comparison(BaseModel):
    model_config=ConfigDict(extra="forbid")
    category: str=Field(max_length=24)
    end: str=Field(pattern="^"+PERIOD+"$")
    length: int=Field(ge=1,le=12,strict=True)
    prior: str | None=Field(default=None,pattern="^"+PERIOD+"$")


@app.post("/api/compare")
def comparison(request: Comparison):
    try:
        return attributed(compare(DB,**request.model_dump()))
    except Refusal as exc:
        raise HTTPException(422,str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(503,"Comparison snapshot unavailable") from exc


class Question(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    question: str = Field(min_length=3, max_length=350)


class Turn(Question):
    context: Context | None = None


@app.post("/api/research")
def research(request: Turn):
    return attributed(respond(request.question,request.context,partial(answer,explain=True),DB))


@app.post("/api/rag")
def generate_research(request: Turn):
    if PUBLIC:
        raise HTTPException(403,"Local model only")
    return respond(request.question,request.context,rag_answer,DB)


class Brief(BaseModel):
    model_config = ConfigDict(extra="forbid")
    period: str = Field(pattern=r"^[12]\d{3}-(Q[1-4]|0[1-9]|1[0-2])$")
    category: str = Field(max_length=24)
    ai: bool = False


@app.post("/api/report")
def report(request: Brief):
    if PUBLIC and request.ai:
        raise HTTPException(403,"Local model only")
    if request.category not in NAMES:
        raise HTTPException(422,"Unknown payment category")
    try:
        return attributed(make_report(request.period,request.category,request.ai,DB))
    except Refusal as exc:
        raise HTTPException(422,str(exc)) from exc
    except sqlite3.Error as exc:
        raise HTTPException(503,"Check the local data import.") from exc


@app.get("/demo-data/{dataset}")
def observations(dataset:Literal["svf","cards","fps-vol","fps-val"]):
    """Citations resolve to the actual generated rows used in each calculation."""
    with closing(sqlite3.connect(DB.as_uri()+"?mode=ro",uri=True)) as db:
        db.row_factory=sqlite3.Row
        queries={
            "fps-vol":"SELECT month,category,volume FROM fps",
            "fps-val":"SELECT month,category,cents FROM fps",
            "cards":"SELECT period,category,volume,value,circulation FROM cards",
            "svf":"SELECT period,category,volume,value FROM svf"}
        return dict(synthetic=True,units="value in HKD, cents in HKD cents, volume in transactions",
                    rows=[dict(r) for r in db.execute(queries[dataset])])


class Candidate(Question):
    period: str = Field(pattern=r"^\d{4}-(?:Q[1-4]|0[1-9]|1[0-2])$")
    category: str = Field(max_length=30)
    metric: str = Field(max_length=20)
    change: str = Field(max_length=10)
    unit: str = Field(max_length=16)
    value: float = Field(allow_inf_nan=False)
    urls: list[str] = Field(max_length=4)


@app.post("/api/verify")
def verify_candidate(candidate: Candidate):
    """Compare one structured claim to the requested scope. Never fetch a supplied URL."""
    result = answer(candidate.question, DB)
    if len(result["claims"]) != 1:
        return {"status":"review", "issues":["one supported measure required"]}
    expected = result["claims"][0]
    issues = [key for key in ("period","category","metric","change","unit")
              if getattr(candidate,key) != expected[key]]
    if sorted(candidate.urls) != sorted(expected["urls"]):
        issues.append("urls")
    tolerance = 0 if expected["unit"]=="payments" else 0.005
    if abs(candidate.value - expected["value"]) > tolerance:
        issues.append("value")
    return attributed({"status":"review" if issues else "checked", "issues":issues, "expected":expected})


app.mount("/", StaticFiles(directory=DB.parent.parent / "web", html=True))
