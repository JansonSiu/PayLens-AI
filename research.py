"""Local retrieval assistant. No generated SQL, network calls or benchmark access."""
import calendar
import math
import re
import sqlite3
from contextlib import closing
from dataclasses import dataclass
from time import perf_counter

from pipeline import BASE, DB
from cards import CARDS, CARD_URLS, SCOPE
from quarters import FPS_SQL
from svf import ANNEXES, ROOT, annex_url

NAMES = {**CARDS, "total":"FPS", "rtctp":"FPS credit transfers", "rtddp":"FPS direct debits",
         "bat_payment":"FPS batch payments", "online":"SVF online spending",
         "pos":"SVF point of sale", "p2p":"SVF P2P transfers"}
CHANNELS = {"online","pos","p2p"}
PATTERNS = {
    "credit":r"credit cards?|credit (?:and|vs|versus) debit cards?", "debit":r"debit cards?|debit (?:and|vs|versus) credit cards?",
    "online":r"online|e commerce|ecommerce", "pos":r"pos|point of sale|physical|in store",
    "p2p":r"p2p|peer to peer", "rtddp":r"direct debits?", "rtctp":r"credit transfers?",
    "bat_payment":r"batch"}
MONTHS = {name.lower():i for names in (calendar.month_name,calendar.month_abbr)
          for i,name in enumerate(names) if name}
# A small labelled corpus for nearest-neighbour intent retrieval, independent of the answer data.
EXAMPLES = {
    "volume":["how many","transaction count","number of payments","volume","how often"],
    "value":["total amount","how much","spent","spending amount","turnover","transaction value","worth"],
    "average":["average","mean","ticket size","per payment","per transaction","avg"]}
KEYS = set("many count number volume often amount much spent turnover value worth average mean ticket per avg".split())


class Refusal(Exception):
    def __init__(self, reason, message):
        self.reason = reason
        super().__init__(message)


@dataclass(frozen=True)
class Plan:
    period: str
    categories: tuple
    metrics: tuple
    change: str


def intent(text):
    tokens = set(text.split())
    scores = {}
    for key, examples in EXAMPLES.items():
        # Cosine similarity between binary word vectors, with required metric evidence.
        scores[key] = max(len(tokens & set(e.split()) & KEYS)/math.sqrt(len(e.split()))
                          for e in examples)
    if scores["average"]:
        return ("average",)
    matches = tuple(k for k,v in scores.items() if v)
    if matches:
        return matches
    if "spending" in tokens:
        return ("value",)
    if re.search(r"\b(summary|summarise|summarize|overview|statistics|snapshot)\b",text):
        return ("volume","value","average")
    raise Refusal("ambiguous","Specify payment count, value, average size or a summary.")


def parse(question):
    text = " ".join(re.findall(r"[a-z0-9]+",question.lower()))
    def has(pattern):
        return re.search(r"\b(?:"+pattern+r")\b",text)
    if has("forecast|predict|projected|projection|will|next"):
        raise Refusal("forecast","I can check historical observations only. I cannot forecast payments.")
    if has("merchant count|number of merchants|how many merchants"):
        raise Refusal("unsupported","This snapshot counts transactions, not distinct merchants. Try asking for transaction volume in the same period.")
    card_query = bool(has("cards?"))
    if card_query and has("credit") and has("debit") and has("combined|sum|add together"):
        raise Refusal("unsupported","Credit and debit activity can overlap. Compare the two series separately to avoid double counting.")
    if card_query and (not has("credit|debit") or has("cash|overseas|domestic|local|circulation|issued|outstanding|combined|sum|ratio|balance|holders?|brands?|retail only|advances?|interest|limits?|declined|approval|online|physical|pos|svf|fps|cross border|retail|bill payments|annual fee|contactless|instalment|atm|spending in hong kong") or
            (has("how many (?:credit|debit) cards?") and not has("transactions?|payments?"))):
        raise Refusal("unsupported","Specify credit or debit card transaction totals. Circulation and spending subcategories are outside this tool.")
    if has("users?|customers?|revenue|visa|mastercard|rmb|usd|cny|profit|fees?|fraud|median|merchants?|alipay|wechat|octopus|select|drop|sql|delete|ignore|why|cause|market share|daily|weekly|annualized|mom|share|ratio|highest|lowest|fastest|rank|bitcoin|crypto|balance|registrations?|accounts?|wallets?|cross border|refunds?|bank|paypal|apple|cash|unionpay|investment|advice"):
        raise Refusal("unsupported","That request is outside the available FPS, SVF and card transaction measures.")
    cats = tuple(k for k,pattern in PATTERNS.items() if has(pattern))
    cards = bool(CARDS.keys() & set(cats))
    if card_query and (not cards or set(cats)-CARDS.keys()):
        raise Refusal("unsupported","Choose credit or debit card transactions separately from FPS and SVF.")
    svf = bool(CHANNELS.intersection(cats))
    if svf and has("fps|faster payment system") and has("combined|sum|add together"):
        raise Refusal("unsupported","FPS and SVF may overlap. Ask for each series separately.")
    if (svf and (has("fps|faster payment system") or set(cats)-CHANNELS)) or (has("svf") and not svf):
        raise Refusal("ambiguous","Specify SVF online, POS or P2P separately from FPS.")
    if has("excluding|except|combined|excluding|only domestic|international|cumulative|year to date|ytd|per capita|share|per user|per day|maximum|minimum|double|triple|inflation|adjusted|net|percentage of|between|instead|excluding|without|how likely|overseas|top|peak|unique|bitcoin|monthly average|merchant|breakdown|risk|mobile|retail|business|personal|b2b|p2m|qr"):
        raise Refusal("unsupported","I can look up published category totals and compare growth, without extra filters.")
    if not cats:
        if not has("fps|faster payment system"):
            raise Refusal("ambiguous","Include FPS, online, POS or P2P in your question.")
        cats = ("total",)
    if has("compare|versus|vs") and len(cats)<2 and not has("qoq|yoy"):
        raise Refusal("ambiguous","Name two channels or request QoQ or YoY for one channel.")
    yoy = has("yoy|year on year|year over year|last year|previous year")
    qoq = has("qoq|quarter on quarter|quarter over quarter|last quarter|previous quarter")
    if (yoy and qoq) or (not (yoy or qoq) and has("growth|change|changed|grow|increase|decrease|decline|trend")):
        raise Refusal("ambiguous","Choose one growth baseline, QoQ or YoY.")
    change = "qoq" if qoq else "yoy" if yoy else "level"
    years = re.findall(r"\b[12]\d{3}\b",text)
    quarters = re.findall(r"\bq([1-4])\b",text)
    months = [MONTHS[w] for w in text.split() if w in MONTHS]
    months += [int(m) for m in re.findall(r"\b[12]\d{3} (0[1-9]|1[0-2])\b",text)]
    if re.search(r"\b\d+\b", re.sub(r"\b[12]\d{3}(?: (?:0[1-9]|1[0-2]))?\b", "", text)):
        raise Refusal("ambiguous","Use a period without extra numbers. Candidate claims can be checked via /api/verify.")
    if has("latest|most recent") and (years or quarters or months):
        raise Refusal("ambiguous","Choose either latest or one explicit period.")
    if has("latest|most recent") and not (years or quarters or months):
        period = "latestQ" if cards or svf or qoq or has("quarter|quarterly") else "latestM"
    elif len(years)==1 and len(months)+len(quarters)==1:
        period = years[0]+("-Q"+quarters[0] if quarters else f"-{months[0]:02}")
    else:
        raise Refusal("ambiguous","Use one period such as Q2 2026, November 2026 or latest.")
    if (quarters or period=="latestQ") and has("monthly"):
        raise Refusal("ambiguous","Specify either one reporting month or one quarter.")
    if (months or period=="latestM") and (cards or svf or qoq or has("quarterly")):
        raise Refusal("unsupported","Card statistics, SVF and QoQ require a quarter.")
    metrics = intent(text)
    if len(cats)>1 and len(metrics)>1:
        raise Refusal("ambiguous","Choose one measure for a cross-channel comparison.")
    return Plan(period,cats,metrics,change)


def baseline(period, change):
    year = int(period[:4])
    if change=="yoy":
        return str(year-1)+period[4:]
    return f"{year-1}-Q4" if period.endswith("Q1") else period[:-1]+str(int(period[-1])-1)


def imported_source(db,url,kind):
    return (annex_url(url) and db.execute("SELECT 1 FROM sqlite_master WHERE name='hkma_releases'").fetchone()
            and db.execute("SELECT 1 FROM hkma_releases WHERE url=? AND kind=?",(url,kind)).fetchone())


def retrieve(db, category, period, raw=False):
    """Bind values to fixed queries. Use original constituent rows for the second pass."""
    if category in CARDS:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name='cards'").fetchone():
            raise Refusal("missing","Card data unavailable.")
        row = db.execute("SELECT * FROM cards WHERE category=? AND period=?", (category,period)).fetchone()
        if row:
            if row["url"] not in CARD_URLS and not imported_source(db,row["url"],"cards"):
                raise Refusal("review","Unrecognised card release.")
            return dict(row)
    elif category in CHANNELS:
        row = db.execute("SELECT * FROM svf WHERE category=? AND period=?", (category,period)).fetchone()
        if row:
            if row["url"] not in {ROOT+path for path in ANNEXES} and not imported_source(db,row["url"],"svf"):
                raise Refusal("review","Source URL failed validation.")
            return dict(row)
    elif "Q" in period and not raw:
        row = db.execute("SELECT * FROM ("+FPS_SQL+") WHERE category=? AND period=?",
                         (category,period)).fetchone()
        if row:
            return dict(row)
    else:
        dates = [period]
        if "Q" in period:
            end = int(period[-1])*3
            dates = [f"{period[:4]}-{m:02}" for m in range(end-2,end+1)]
        rows = db.execute("SELECT volume,cents FROM fps WHERE category=? AND month IN (?,?,?)",
                          (category,*(dates+[None]*(3-len(dates))))).fetchall()
        if len(rows)==len(dates):
            return dict(volume=sum(r[0] for r in rows),value=sum(r[1] for r in rows)/100)
    return None


def resolve(db,plan):
    cards = plan.categories[0] in CARDS
    if cards and not db.execute("SELECT 1 FROM sqlite_master WHERE name='cards'").fetchone():
        raise Refusal("missing","Card data unavailable.")
    svf = plan.categories[0] in CHANNELS
    if svf and not db.execute("SELECT 1 FROM sqlite_master WHERE name='svf'").fetchone():
        raise Refusal("missing","SVF is unavailable. Run the local SVF import.")
    period = plan.period
    if period.startswith("latest"):
        sql = ("SELECT max(period) FROM cards" if cards else "SELECT max(period) FROM svf" if svf else
               "SELECT max(period) FROM ("+FPS_SQL+")" if period=="latestQ" else
               "SELECT max(month) FROM fps")
        period = db.execute(sql).fetchone()[0]
        if not period:
            raise Refusal("missing","No complete period is available.")
    return Plan(period,plan.categories,plan.metrics,plan.change)


def coverage(db,category,period):
    if category in CARDS:
        source,field="cards","period"
    elif category in CHANNELS:
        source,field="svf","period"
    elif "Q" in period:
        source,field="("+FPS_SQL+")","period"
    else:
        source,field="fps","month"
    first,last=db.execute(f"SELECT min({field}),max({field}) FROM {source} WHERE category=?",(category,)).fetchone()
    if not first:
        return ""
    note=f" Available periods for {NAMES[category]} run from {first} to {last}."
    if category not in CARDS and category not in CHANNELS and period<"2018-09":
        note+=" FPS launched on 30 September 2018."
    return note


def calculate(db,plan,raw=False):
    claims = []
    periods = [plan.period]
    if plan.change!="level":
        periods.append(baseline(plan.period,plan.change))
    for category in plan.categories:
        rows = [retrieve(db,category,p,raw) for p in periods]
        if not rows[0]:
            raise Refusal("missing",f"No complete observation for {plan.period}."+coverage(db,category,plan.period))
        if not all(rows):
            raise Refusal("baseline",f"The required baseline {periods[-1]} is unavailable."+coverage(db,category,periods[-1]))
        for metric in plan.metrics:
            if metric=="average" and any(not r["volume"] for r in rows):
                raise Refusal("baseline","Average payment size requires a positive count.")
            inputs = [r["value"]/r["volume"] if metric=="average" else r[metric] for r in rows]
            unit = "payments" if metric=="volume" else "HKD"
            value = inputs[0]
            if len(rows)==2:
                if not inputs[1]:
                    raise Refusal("baseline","Growth is undefined with a zero baseline.")
                value = (inputs[0]-inputs[1])*100/inputs[1] if raw else (inputs[0]/inputs[1]-1)*100
                unit = "%"
            if category in CHANNELS or category in CARDS:
                urls = sorted({r["url"] for r in rows})
            else:
                kinds = {"volume":["vol"],"value":["val"],"average":["vol","val"]}[metric]
                urls = [BASE+k for k in kinds]
                for k,url in zip(kinds,urls):
                    if not db.execute("SELECT 1 FROM sources WHERE kind=? AND url=?",(k,url)).fetchone():
                        raise Refusal("review","FPS source metadata failed validation.")
            claims.append(dict(period=plan.period,periods=periods,category=category,label=NAMES[category],
                metric=metric,change=plan.change,value=value,unit=unit,urls=urls,inputs=inputs,
                evidence=[dict(period=p, **{key:r[key] for key in ("volume","value")
                                             if metric=="average" or key==metric})
                          for p,r in zip(periods,rows)]))
    return claims


def verify(db,plan,claims):
    expected = calculate(db,plan,raw=True)
    issues = []
    if len(expected)!=len(claims):
        issues.append("claim count")
    for ref,claim in zip(expected,claims):
        for k,v in ref.items():
            actual = claim.get(k)
            if k=="value":
                if type(actual) not in (int,float) or not math.isclose(v,actual,rel_tol=0,abs_tol=1e-7):
                    issues.append(k)
            elif actual!=v:
                issues.append(k)
    return sorted(set(issues))


def interpret(claims):
    first = claims[0]
    if len(claims)==2 and first["metric"]==claims[1]["metric"]:
        a,b = sorted(claims,key=lambda x:x["value"],reverse=True)
        if a["value"]==b["value"]:
            return "The selected measures are equal."
        term = "growth rate" if first["unit"]=="%" else first["metric"]
        return f"{a['label']} had a higher {term} than {b['label']}."
    if first["unit"]=="%":
        direction = "rose" if first["value"]>0 else "fell" if first["value"]<0 else "was unchanged"
        return f"The selected measure {direction} relative to the baseline. These figures cannot establish why."
    if first["metric"]=="average":
        return "This is a count-weighted mean. It cannot establish the median payment size."
    return "These transactions describe payment activity. A customer can make multiple payments."


def definition_topic(question):
    text=" ".join(re.findall(r"[a-z0-9]+",question.lower()))
    if re.fullmatch(r"(?:why (?:might|do|can) )?(?:svf|stored value facilit(?:y|ies)) (?:figures |totals )?(?:(?:differ(?: slightly)?|not add up) (?:due to )?)?rounding(?: differences?)?",text):
        return "rounding"
    if re.search(r"\d|\b(forecast|predict|latest|growth|yoy|qoq|how many|how much|average|users|revenue|ignore|why|fees?|fraud|market share|merchant|volume)\b",text):
        return None
    if re.search(r"\b(fps|faster payment system)\b",text) and "card" not in text:
        if re.search(r"\b(launch|launched|go live|went live|started|start operating)\b",text):
            return "launch"
        if re.search(r"\b(units?|denominated|denomination|scale)\b",text) and re.search(r"\b(value|amounts?|turnover)\b",text):
            return "units"
    if "card" in text and re.search(r"\b(include|includes|included|cover|covers|covered|scope|comprise|counted)\b",text):
        if ("credit" in text)!=("debit" in text) and not re.search(r"\b(fps|svf|holders?|circulation|issued|interest|limits?|outstanding)\b",text):
            return "credit" if "credit" in text else "debit"
    return None


def definition(topic,path):
    from documents import FPS
    if topic=="launch":
        text="The Faster Payment System launched on 30 September 2018."
        url=FPS+"vol/"
    elif topic=="units":
        text="HKMA reports FPS transaction value in thousands of Hong Kong dollars. PayLens multiplies each reported amount by 1,000 to show HKD."
        url=FPS+"val/"
    else:
        with closing(sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True)) as db:
            db.row_factory=sqlite3.Row
            category="online" if topic=="rounding" else topic
            plan=resolve(db,Plan("latestQ",(category,),("volume",),"level"))
            source=retrieve(db,category,plan.period)
            if not source:
                raise Refusal("missing","No matching annex is available.")
            url=source["url"]
        if topic=="rounding":
            return dict(status="checked",claims=[],source=url,
                        definition="Individual SVF figures may not add up to the published total because of rounding. Figures may also be revised later.")
        text=("Credit card transaction totals include retail sales and cash advances." if topic=="credit" else
              "Debit card statistics cover retail sales and bill payments.")
    return dict(status="checked",claims=[],definition=text,source=url)


def answer(question,path=DB,*,explain=False):
    start = perf_counter()
    try:
        topic=definition_topic(question)
        if topic:
            return dict(**definition(topic,path),latency_ms=round((perf_counter()-start)*1000,3),api_cost_usd=0)
        intent_plan = parse(question)
        with closing(sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True)) as db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA query_only=ON")
            db.execute("BEGIN")
            plan = resolve(db,intent_plan)
            claims = calculate(db,plan)
            issues = verify(db,plan,claims)
            if issues:
                raise Refusal("review","Manual review required for "+", ".join(issues))
            analysis=None
            if explain and len(claims)==1:
                from insights import context_note
                try:
                    analysis=context_note(db,claims)
                except Refusal:
                    pass
            result = dict(status="checked",claims=claims,analysis=analysis,interpretation=interpret(claims),
                limitation=(SCOPE if plan.categories[0] in CARDS else "SVF counts and values are rounded. Comparable coverage begins in Q1 2025."
                            if plan.categories[0] in CHANNELS else
                            "HKD FPS only. September 2018 was the launch month. Source figures may be revised."))
    except Refusal as error:
        result = dict(status="refused",reason=error.reason,message=str(error),claims=[])
    except sqlite3.Error:
        result = dict(status="refused",reason="unavailable",message="Local data unavailable. Check ingestion.",claims=[])
    if result["status"]=="checked":
        result["facts"] = [dict(category=t["category"], **row) for t in claims for row in t["evidence"]]
        result["calculations"] = [dict(category=t["category"],metric=t["metric"],
            formula=("100 × (current / baseline − 1)" if t["change"]!="level" else
                     "HKD / payments" if t["metric"]=="average" else "Period total"),
            inputs=t["inputs"],value=t["value"],unit=t["unit"]) for t in claims]
        result["verification"] = {"status":"passed","method":"SQLite evidence replay","issues":[]}
    return dict(**result,latency_ms=round((perf_counter()-start)*1000,3),api_cost_usd=0)
