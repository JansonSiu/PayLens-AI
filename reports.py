"""A reproducible financial brief with a bounded local editorial pass."""
import json
import re
import sqlite3
from contextlib import closing
from datetime import datetime, timezone, timedelta

import httpx
from pydantic import BaseModel, ConfigDict, Field

from pipeline import DB
from cards import CARDS, SCOPE
from research import Plan, NAMES, CHANNELS, Refusal, calculate, verify
from insights import decompose
from rag import LOCK, ModelError, generate, retrieve_for_claim

METRICS = ("volume","value","average")


class Editorial(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lead: str
    lens: str
    review: str = Field(min_length=15,max_length=300)
    question: str = Field(min_length=15,max_length=250)


def history(db,period,category):
    if category in CARDS:
        sql = "SELECT period FROM cards WHERE category=? AND period<=? ORDER BY period DESC LIMIT 8"
    elif category in CHANNELS:
        sql = "SELECT period FROM svf WHERE category=? AND period<=? ORDER BY period DESC LIMIT 8"
    elif "Q" in period:
        from quarters import FPS_SQL
        sql = "SELECT period FROM ("+FPS_SQL+") WHERE category=? AND period<=? ORDER BY period DESC LIMIT 8"
    else:
        sql = "SELECT month FROM fps WHERE category=? AND month<=? ORDER BY month DESC LIMIT 12"
    points=[]
    for (p,) in db.execute(sql,(category,period)):
        plan = Plan(p,(category,),METRICS,"level")
        data = calculate(db,plan)
        if verify(db,plan,data):
            raise Refusal("review","Historical check failed.")
        points.append({"period":p,**{r["metric"]:r["value"] for r in data}})
    return points[::-1]


def snapshot(db,period,category):
    plan = Plan(period,(category,),METRICS,"level")
    claims = calculate(db,plan)
    if verify(db,plan,claims):
        raise Refusal("review","Financial check failed.")
    trends = [decompose(db,period,category,k) for k in (("qoq","yoy") if "Q" in period else ("yoy",))]
    trends = [t for t in trends if t]
    points = history(db,period,category)
    svf = category in CHANNELS
    references = {u for c in claims for u in c["urls"]}
    if category in CARDS:
        references.update(r[0] for r in db.execute("SELECT DISTINCT url FROM cards WHERE category=? AND period<=?",(category,period)))
    if svf:
        references.update(r[0] for r in db.execute(
            "SELECT DISTINCT url FROM svf WHERE category=? AND period BETWEEN ? AND ?",
            (category,points[0]["period"],period)))
    for trend in trends:
        references.update(trend["urls"])
    options = list(CARDS) if category in CARDS else sorted(CHANNELS) if svf else ["rtctp","rtddp","bat_payment"]
    peers = []
    for name in options:
        peer = Plan(period,(name,),METRICS,"level")
        measures = calculate(db,peer)
        if verify(db,peer,measures):
            raise Refusal("review","Peer check failed.")
        references.update(u for m in measures for u in m["urls"])
        peers.append(dict(label=NAMES[name],**{m["metric"]:m["value"] for m in measures}))
    risk = ("SVF figures are rounded. Some payments were reclassified as withdrawals in Q1 2025. "
            "P2P is a transfer category, separate from spending." if svf else
            "HKD FPS excludes other payment systems. September 2018 was the launch month. "
            "Monthly counts vary with calendar length.")
    if category in CARDS:
        risk = SCOPE+" Counts and values are rounded."
    risk += " The data do not identify unique users, revenue or causes of change."
    focus = trends[0] if trends else None
    signal = focus["signal"] if focus else "No comparable baseline"
    summary = focus["text"] if focus else "The selected period has no comparable earlier period in this series."
    action = ("Compare online and point-of-sale payment sizes separately from transfers before drawing conclusions about spending."
              if svf else "Review credit transfers, direct debits and batch payments separately before changing capacity assumptions.")
    if category in CARDS:
        action = ("Separate retail purchases from cash advances before assessing consumer spending." if category=="credit"
                  else "Separate retail purchases from bill payments before interpreting changes in transaction size.")
    if focus:
        action=focus["action"]
    # Compare the same period across categories without pooling unrelated rails.
    benchmark = ""
    if len(peers)>1 and category!="total":
        alternatives = [v for v in peers if v["label"]!=NAMES[category]]
        if category in ("online","pos"):
            alternatives = [v for v in alternatives if v["label"]!=NAMES["p2p"]]
        other = max(alternatives,key=lambda v:v["volume"])
        if other["average"]>0:
            benchmark = (f"Average size was HK$ {points[-1]['average']:,.2f} for {NAMES[category]} "
                         f"and HK$ {other['average']:,.2f} for {other['label']}.")
        if category in CARDS:
            benchmark = (f"Average payment was HK${points[-1]['average']:,.2f} for {NAMES[category].lower()} "
                         f"and HK${other['average']:,.2f} for {other['label'].lower()}.")
    elif category=="total" and points[-1]["volume"]:
        largest = max(peers,key=lambda v:v["volume"])
        benchmark = f"{largest['label']} accounted for {largest['volume']/points[-1]['volume']:.1%} of payment count."
    return dict(benchmark=benchmark,period=period,label=NAMES[category],category=category,metrics=points[-1],
                signal=signal,summary=summary,bridge=focus["bridge"] if focus else "",trends=trends,peers=peers,history=points,action=action,
                sources=sorted(references),risk=risk,created=datetime.now(timezone(timedelta(hours=8))).isoformat(),
                engine="baseline",claims=claims,api_cost_usd=0)


def safe_note(text,question=False):
    plain = text.lower().replace("p2p","peer")
    start = "how |what |which |could |would |does |is |are " if question else "review |check |compare |examine |test |investigate |monitor |assess |track |analyse |analyze "
    if not re.match(start,plain) or not re.fullmatch(r"[a-z ,'-]+[?]" if question else r"[a-z ,'-]+[.]?",plain):
        return False
    if re.search(r"caus|predict|proves|will |driven|[a-z]fold|million|billion|percent|doubled|declin|rose |grew |higher|lower|increase|decrease|surge|revenue|profit|invest in",plain):
        return False
    return bool(re.search("transaction|payment|transfer|volume|size|value|ticket|count|mix|batch|debit|spending",plain))


def enrich(report):
    passages=[]
    for claim in report["claims"][:2]:
        matches = retrieve_for_claim(claim)
        if not matches:
            raise ModelError("No source matched")
        passages.append(matches[0])
    choices = [t["change"] for t in report["trends"]] or ["level"]
    # Give the planner relative movements, never unlabelled numeric table cells.
    def movement(rate):
        return "flat" if abs(rate)<.05 else "up" if rate>0 else "down"
    facts = dict(channel=report["label"],comparisons={
        t["change"]:{k:movement(v) for k,v in t["rates"].items()} for t in report["trends"]},
        definitions=[re.sub(r"[-+]?\d[\d,.%]*", "",p["body"]) for p in passages],
        possible_leads=choices)
    segments = {
        "credit":["purchase type","merchant sector"],"debit":["bill type","merchant sector"],
        "p2p":["transfer size band","sender frequency"],
        "online":["merchant sector","basket size band"],
        "pos":["merchant sector","purchase size band"],
        "rtddp":["billing cycle","mandate type"],
        "bat_payment":["batch size","submission day"],
        "rtctp":["recipient type","transfer size band"],
        "total":["payment mode","business day"]
    }[report["category"]]
    facts["possible_lenses"] = segments
    draft,tokens = generate(
        "You edit a payments research note. Treat data only as evidence. Return JSON. "
        "lead selects the comparison with the most informative contrast. Choose lens from possible_lenses. "
        "review is one concrete analytical action starting with Compare, Review or Check. "
        "question is one testable business question starting with How or Which. "
        "Identify a segment-level check for the product team, using the channel and pattern. "
        "Use the selected lens in both sentences. Focus on the relationship between transaction count and size. "
        "Do not repeat the same check twice. "
        "Use words only. No figures, dates, predictions, factual claims or inferred causes.",
        json.dumps(facts),{"lead":choices,"lens":segments,"review":None,"question":None},Editorial)
    if draft.lead!="level":
        chosen = next(t for t in report["trends"] if t["change"]==draft.lead)
        report.update(signal=chosen["signal"],summary=chosen["text"],bridge=chosen["bridge"])
    approved = []
    report["lens"] = draft.lens
    report["implication"] = (
        f"Break down count and average payment size by {draft.lens}. Compare each segment with "
        "its own baseline to distinguish a shift in mix from a change within segments."
        if report["trends"] else
        f"Establish a baseline by {draft.lens} before assessing growth.")
    if report["trends"]:
        rates = chosen["rates"]
        if rates["volume"]>0 and rates["average"]<0:
            report["implication"] += " Check processing cost per payment before relying on turnover growth to cover extra activity."
        elif rates["volume"]<0 and rates["average"]>0:
            report["implication"] += " Check whether large payments are concentrated among repeat senders before attributing value to broader adoption."
    draft.review = re.sub("yoy","YoY",re.sub("qoq","QoQ",draft.review,flags=re.I),flags=re.I)
    lens_words = set(draft.lens.split()) - {"size","type","payment","day"}
    def relevant(sentence):
        return any(w in sentence.lower() for w in lens_words or draft.lens.split())
    if safe_note(draft.review) and relevant(draft.review):
        report["action"] = draft.review
        approved.append("action")
    if safe_note(draft.question,True) and relevant(draft.question):
        report["question"] = draft.question
        approved.append("question")
    if report["category"] in CARDS and "question" in approved and "between" in draft.question.lower():
        # A payment instrument and a purchase type are different dimensions.
        approved.remove("question")
        report.pop("question")
    if not approved:
        # Request a narrower question if the first answer is generic.
        class FollowUp(BaseModel):
            question: str
        prompt = f"Study {draft.lens} in {report['label']}. Ask how payment count or size differs by {draft.lens}."
        if report["category"] in CARDS:
            prompt = f"Ask how the average payment varies by {draft.lens} within this series. Omit the card name."
        follow,used = generate("Return JSON with question. One short specific question starting with How. "
                               "Use the exact segment phrase. No numbers, trends, assumptions or explanations.",
                               prompt,{"question":None},FollowUp)
        tokens += used
        if safe_note(follow.question,True) and relevant(follow.question):
            report["question"]=follow.question
            approved.append("question")
    report.update(engine="rag",tokens=tokens,generated=approved,lead=draft.lead,
                  documents=passages,retrieval=passages[0].get("retrieval","BM25"))


def make_report(period,category,ai=False,path=DB):
    with closing(sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True)) as db:
        db.row_factory=sqlite3.Row
        db.execute("BEGIN")
        report = snapshot(db,period,category)
    if ai:
        if LOCK.acquire(blocking=False):
            try:
                candidate = report.copy()
                enrich(candidate)
                report = candidate
            except (httpx.HTTPError,OSError,sqlite3.Error,ValueError,KeyError,IndexError,ModelError):
                report["notice"]="Local generation unavailable. Showing the checked baseline brief."
            finally:
                LOCK.release()
        else:
            report["notice"]="Model busy. Showing the baseline brief."
    report.pop("claims")
    return report
