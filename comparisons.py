"""Verified comparisons of disjoint, equal-length calendar windows."""
import calendar
import re
import sqlite3
from contextlib import closing
from math import fsum
from time import perf_counter

from insights import business_action, effects
from research import Plan, Refusal, NAMES, CHANNELS, CARDS, calculate, verify, resolve, parse, MONTHS

PERIOD=r"[12]\d{3}-(?:Q[1-4]|0[1-9]|1[0-2])"
METRICS=("volume","value","average")


def shift(period,delta):
    if not re.fullmatch(PERIOD,period):
        raise Refusal("ambiguous","Use a calendar month or quarter.")
    year,part=period.split("-")
    size=4 if part.startswith("Q") else 12
    year,index=divmod(int(year)*size+int(part.strip("Q"))-1+delta,size)
    return f"{year}-Q{index+1}" if size==4 else f"{year}-{index+1:02}"


def compare(path,category,end,length=1,prior=None):
    if category not in NAMES or not 1<=length<=12:
        raise Refusal("unsupported","Choose one category and one to twelve periods.")
    if category in (*CHANNELS,*CARDS) and "Q" not in end:
        raise Refusal("unsupported","Cards and SVF require calendar quarters.")
    prior=prior or shift(end,-length)
    if ("Q" in prior)!=("Q" in end) or prior>shift(end,-length):
        raise Refusal("ambiguous","Select two non-overlapping ranges of the same frequency.")
    urls=set()
    def window(db,last):
        points=[]
        for offset in range(1-length,1):
            period=shift(last,offset)
            plan=resolve(db,Plan(period,(category,),METRICS,"level"))
            claims=calculate(db,plan)
            if verify(db,plan,claims):
                raise Refusal("review","A source check failed. Try a different period.")
            urls.update(claims[-1]["urls"])
            points.append(dict(period=period,**{r["metric"]:r["value"] for r in claims}))
        count=sum(p["volume"] for p in points)
        value=round(fsum(p["value"] for p in points),2)
        days=0
        for point in points:
            y,m=point["period"].split("-")
            months=[int(m)] if "Q" not in m else range(int(m[1])*3-2,int(m[1])*3+1)
            days+=sum(calendar.monthrange(int(y),month)[1] for month in months)
        return dict(start=points[0]["period"],end=last,volume=count,value=value,average=value/count,days=days,points=points)
    with closing(sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True)) as db:
        db.row_factory=sqlite3.Row
        db.execute("BEGIN")
        earlier=window(db,prior)
        current=window(db,end)
    if not earlier["value"]:
        raise Refusal("baseline","A zero comparison value makes percentage growth undefined.")
    rates={k:100*(current[k]/earlier[k]-1) for k in METRICS}
    bridge=effects(earlier,current)
    count_led=abs(bridge["count_effect"])>=abs(bridge["size_effect"])
    daily=100*(current["volume"]*earlier["days"]/(earlier["volume"]*current["days"])-1)
    direction=rates["value"]
    same=sum((a["value"]-b["value"])*direction>0 for a,b in zip(current["points"],earlier["points"]))
    evidence=[]
    if length>1 and direction:
        evidence.append(f"Turnover moved in the same direction as the total in {same} of {length} matched periods.")
        peak,base=max(zip(current["points"],earlier["points"]),key=lambda pair:abs(pair[0]["value"]-pair[1]["value"]))
        amount=peak["value"]-base["value"]
        sign="+" if amount>0 else "−"
        scale,suffix=next((s,u) for s,u in ((1e12,"T"),(1e9,"B"),(1e6,"M"),(1e3,"K"),(1,"")) if abs(amount)>=s or s==1)
        evidence.append(f"The largest absolute change was {sign}HK${abs(amount)/scale:,.2f}{suffix} in {peak['period']} versus {base['period']}.")
    if earlier["start"]=="2018-09":
        evidence.append("September 2018 includes only the FPS launch day. This comparison has a partial baseline.")
    elif earlier["days"]!=current["days"]:
        evidence.append(f"Across {current['days']} versus {earlier['days']} days, transactions per calendar day changed by {daily:+.1f}%.")
    if category in CHANNELS or category in CARDS:
        evidence.append("HKMA rounds the underlying totals. Small changes are estimates.")
    return dict(category=category,label=NAMES[category],length=length,earlier=earlier,current=current,
                rates=rates,urls=sorted(urls),evidence=evidence,action=business_action(category,rates,count_led),
                **bridge)


DATE=re.compile(r"\b(?:[12]\d{3}[- ](?:Q[1-4]|0[1-9]|1[0-2])|Q[1-4] [12]\d{3}|(?:"+"|".join(MONTHS)+r") [12]\d{3})\b",re.I)


def canonical(text):
    a,b=text.lower().replace("-"," ").split()
    if a.isdigit():
        return a+"-"+b.upper()
    return b+"-"+(a.upper() if a.startswith("q") else f"{MONTHS[a]:02}")


def question_compare(q,ctx,path):
    """Support two endpoints, two explicit ranges, or a recent block vs the previous one."""
    short=r"Q[1-4]|"+"|".join(MONTHS)
    q=re.sub(r"\b("+short+r") +(vs\.?|versus|and|to) +("+short+r") +([12]\d{3})\b",
             r"\1 \4 \2 \3 \4",q,flags=re.I)
    q=re.sub(r"\b(one|two|three|four|six|twelve) (?=months?\b|quarters?\b)",
             lambda m:{"one":"1","two":"2","three":"3","four":"4","six":"6","twelve":"12"}[m[1].lower()]+" ",q,flags=re.I)
    dates=[canonical(m[0]) for m in DATE.finditer(q)]
    recent=re.search(r"\b(?:last|past|latest|recent) (\d{1,2}) (months?|quarters?)\b",q,re.I)
    if not recent and (len(dates)<2 or not re.search(r"\b(compare|vs|versus|against|compared|between|from)\b",q,re.I)):
        return None
    started=perf_counter()
    try:
        tail=DATE.sub(" ",q)
        year_basis=r"\b(?:last year|previous year|yoy|year[ -](?:over|on)[ -]year)\b"
        annual=bool(re.search(year_basis,tail,re.I))
        if annual:
            if not recent:
                raise Refusal("ambiguous","Use two explicit periods or a recent range with a year-on-year comparison.")
            tail=re.sub(year_basis," ",tail,flags=re.I)
        if recent:
            tail=tail.replace(recent[0]," ",1)
            prior_match=re.search(r"\b(?:previous|prior|preceding) (\d{1,2})(?: (months?|quarters?))?\b",tail,re.I)
            if prior_match and annual:
                raise Refusal("ambiguous","Choose the previous range or the same period last year.")
            if prior_match and prior_match[1]==recent[1] and (not prior_match[2] or prior_match[2].lower()==recent[2].lower()):
                tail=tail.replace(prior_match[0]," ",1)
            if dates or re.search(r"\b\d+\b",tail):
                raise Refusal("ambiguous","Use one recent window or two explicit ranges.")

        if re.search(r"\b(yoy|qoq|annualized|forecast|predict|month over month|quarter over quarter|year over year)\b",tail,re.I):
            raise Refusal("ambiguous","Specify the two periods without another growth basis.")
        tail=re.sub(r"\b(compare|compared|between|against|versus|vs|from|change|growth|changed|previous|prior|last year)\b"," ",tail,flags=re.I)
        if ctx and not re.search(r"\b(fps|online|p2p|pos|point of sale|cards?|credit|debit|batch|transfer|svf)\b",tail,re.I):
            tail+=" "+" and ".join(NAMES[k] for k in ctx.categories)
        if recent:
            length=int(recent[1])
            unit="quarter" if recent[2].lower().startswith("quarter") else "month"
            if unit=="month" and re.search(r"\b(cards?|online|p2p|pos|svf|point.of.sale)\b",tail,re.I):
                raise Refusal("unsupported","Cards and SVF require quarters.")
            plan=parse(tail+" summary latest "+unit)
            with closing(sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True)) as db:
                end=resolve(db,plan).period
            prior=shift(end,-(4 if unit=="quarter" else 12)) if annual else None
        else:
            if len(dates) not in (2,4) or len({"Q" in p for p in dates})!=1:
                raise Refusal("ambiguous","Choose two months, two quarters or two equal calendar ranges.")
            if len(dates)==2:
                prior,end=sorted(dates)
                length=1
            else:
                (start,prior),(second,end)=sorted((dates[:2],dates[2:]))
                length=next((n for n in range(1,13) if shift(start,n-1)==prior and shift(second,n-1)==end),0)
                if not length:
                    raise Refusal("ambiguous","Choose two forward ranges of equal length, up to twelve periods each.")
            plan=parse(tail+" summary "+end)
        if len(plan.categories)!=1:
            raise Refusal("ambiguous","Compare one payment category at a time.")
        result=compare(path,plan.categories[0],end,length,prior)
        return dict(status="checked",comparison=result,claims=[],api_cost_usd=0,
                    latency_ms=round((perf_counter()-started)*1000,2))
    except Refusal as exc:
        return dict(status="refused",reason=exc.reason,message=str(exc),claims=[])
    except sqlite3.Error:
        return dict(status="refused",reason="unavailable",message="The comparison snapshot is unavailable.",claims=[])
