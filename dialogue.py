"""Resolve short follow-ups using only explicit, validated financial scope."""
import re
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field
from research import PATTERNS, MONTHS, NAMES, baseline, parse, Refusal, definition_topic


class Context(BaseModel):
    model_config = ConfigDict(extra="forbid")
    period: str = Field(pattern=r"^[12]\d{3}-(Q[1-4]|0[1-9]|1[0-2])$")
    categories: list[Literal["credit","debit","total","online","pos","p2p","rtctp","rtddp","bat_payment"]] = Field(min_length=1,max_length=3)
    metrics: list[Literal["volume","value","average"]] = Field(min_length=1,max_length=3)
    change: Literal["level","qoq","yoy"]


def expand(q, ctx):
    if ctx is None or definition_topic(q):
        return q
    text = " ".join(re.findall(r"[a-z0-9]+",q.lower()))
    has = lambda pattern: re.search(r"\b(?:"+pattern+r")\b",text)
    if has("forecast|predict|why|users|accounts|revenue|profit|median|fees|definition|classified|units|launch|methodology|withdrawal|rounding|ignore|what is fps|what is svf"):
        return q
    try:
        parse(q)
        return q
    except Refusal as exc:
        if exc.reason!="ambiguous":
            return q
    # Only resolve a constrained fragment. Keep unsupported qualifiers in the original.
    channel = has("fps|faster payment system|"+"|".join(PATTERNS.values()))
    measure = has("summary|summarise|summarize|value|average|avg|mean|volume|amount|count|number|many|much|size|turnover|worth")
    date = has("latest|most recent|[12]\\d{3}|"+"|".join(MONTHS))
    growth = has("qoq|yoy|year on year|year over year|quarter on quarter|quarter over quarter")
    relative = has("(previous|last|prior) (quarter|month|year)")
    quarter = has("q[1-4]")
    if not any((channel,measure,date,growth,relative,quarter)):
        return q
    if relative and not date and not quarter:
        unit = relative[0].split()[-1]
        if unit=="month" and "Q" in ctx.period or unit=="quarter" and "Q" not in ctx.period:
            return q
        if has("compare|change|growth|versus|vs"):
            if unit=="month":
                return q
            q = " ".join(w for w in text.replace(relative[0],"").split() if w not in ("compare","versus","vs"))
            q += " "+("QoQ" if unit=="quarter" else "YoY")
            growth=True
        else:
            if unit=="month":
                y,m=map(int,ctx.period.split("-"))
                period = f"{y if m>1 else y-1}-{m-1 if m>1 else 12:02}"
            else:
                period = baseline(ctx.period,"yoy" if unit=="year" else "qoq")
            q = text.replace(relative[0],period)
            date=True
    if channel and has("compare|vs|versus") and len(ctx.categories)==1:
        mentioned = [c for c,pattern in PATTERNS.items() if has(pattern)]
        if len(mentioned)==1 and ctx.categories[0]!=mentioned[0]:
            q += " and "+NAMES[ctx.categories[0]]
    if date and not relative and not has("latest|most recent|[12]\\d{3}"):
        q += " "+ctx.period[:4]
    if not date:
        q += " "+(ctx.period[:4] if quarter else ctx.period)
    if not channel:
        q += " "+" and ".join(NAMES[c] for c in ctx.categories)
    if not measure:
        q += " "+(" and ".join(ctx.metrics) if len(ctx.metrics)<3 else "summary")
    if not growth and not measure and ctx.change!="level" and not has("level|actual|total"):
        q += " "+ctx.change
    return q.strip()


def respond(question,ctx,engine,path):
    from chinese import normalize, explain
    # A request to explain an existing comparison may omit both dates.
    # Only inherit an unambiguous series. Never infer a real-world cause.
    explain_value = re.fullmatch(
        r"(?:please )?(?:explain (?:the )?(?:change in (?:transaction value|turnover)|(?:transaction value|turnover) change)|what drove the change in (?:transaction value|turnover)|why did (?:transaction value|turnover) change)[?.!]*",
        question.strip(), re.I)
    if explain_value and ctx and len(ctx.categories)==1:
        change=ctx.change if ctx.change!="level" else ""
        normalized=f"{NAMES[ctx.categories[0]]} value {change} {ctx.period}".strip()
    else:
        normalized=normalize(question,ctx)
    if not normalized:
        return dict(status='refused',reason='ambiguous',message='未能確認問題的範圍。請列明支付類別、統計期及指標，例如「2026年第2季信用卡交易總額」。',claims=[])
    result=_respond(normalized,ctx,engine,path)
    if normalized!=question:
        result['query']=normalized
        if ctx and result.get('context') and (explain_value or '解釋' in question or '變動原因' in question):
            result['resolved']=normalized
    if result.get('status')=='checked':
        note=explain(result)
        if note:
            result['interpretation_zh']=note
    return result


def _respond(question,ctx,engine,path):
    from comparisons import question_compare
    comparison=question_compare(question,ctx,path)
    if comparison is not None:
        return comparison
    expanded = expand(question,ctx)
    result = engine(expanded,path)
    if expanded!=question:
        result["resolved"] = expanded
    if result.get("claims"):
        rows = result["claims"]
        result["context"] = dict(period=rows[0]["period"],change=rows[0]["change"],
            categories=list(dict.fromkeys(r["category"] for r in rows)),
            metrics=list(dict.fromkeys(r["metric"] for r in rows)))
    return result
