"""Financial relationships that need no model-estimated numbers."""
from research import baseline, calculate, Plan, verify, Refusal, NAMES


def change_text(rate):
    if abs(rate)<.000001:
        return "was unchanged"
    size = f"{abs(rate):.1f}%" if abs(rate)>=.05 else "less than 0.1%"
    return ("rose " if rate>0 else "fell ")+size


def decompose(db,period,category,change):
    if change=="level":
        change = "qoq" if "Q" in period else "yoy"
    plan = Plan(period,(category,),("volume","value","average"),change)
    try:
        claims = calculate(db,plan)
    except Refusal as e:
        if e.reason in ("baseline","missing"):
            return None
        raise
    if verify(db,plan,claims):
        raise Refusal("review","Inconsistent trend data")
    rates = {r["metric"]:r["value"] for r in claims}
    count,amount,average = rates["volume"],rates["value"],rates["average"]
    if count>0 and amount<0:
        signal = "More payments, less turnover"
    elif count<0 and amount>0:
        signal = "Fewer payments, higher turnover"
    elif abs(average)<.05:
        signal = "Average payment size held steady"
    elif average>0:
        signal = "Average payment size increased"
    else:
        signal = "Average payment size decreased"
    old = baseline(period,change)
    text = (f"Compared with {old}, payment count {change_text(count)} and total value "
            f"{change_text(amount)}. Average payment size {change_text(average)}.")
    # Sequential decomposition. Assign the interaction to the size component.
    latest,previous = claims[2]["evidence"]
    parts=effects(previous,latest)
    action=business_action(category,rates,abs(parts["count_effect"])>=abs(parts["size_effect"]))
    return dict(signal=signal,text=text,**parts,action=action,rates=rates,change=change,prior=old,
                urls=sorted({url for c in claims for url in c["urls"]}))


def context_note(db,claims):
    c = claims[0]
    if len(claims)==2 and claims[1]["category"]!=c["category"]:
        other = claims[1]
        diff = abs(c["value"]-other["value"])
        if c["unit"]=="%":
            return dict(signal="Growth comparison",text=f"The gap between growth rates was {diff:.2f} percentage points.",urls=[])
        return None
    return decompose(db,c["period"],c["category"],c["change"])


def effects(previous,latest):
    count_effect = (latest["volume"]-previous["volume"])*previous["value"]/previous["volume"]
    delta = latest["value"]-previous["value"]
    size_effect = delta-count_effect
    def money(value):
        units = [(1e12,"trillion"),(1e9,"billion"),(1e6,"million"),(1,"")]
        scale,label = next((s,u) for s,u in units if abs(value)>=s or s==1)
        return f"{'+' if value>=0 else '−'}HK${abs(value)/scale:,.2f} {label}".strip()
    bridge = (f"At the earlier average size, the change in count accounts for {money(count_effect)}. "
              f"The change in average size at the current count accounts for {money(size_effect)}. "
              f"Together they explain a net change of {money(delta)} in turnover.")
    return dict(bridge=bridge,count_effect=count_effect,size_effect=size_effect,net=delta)


def business_action(category,rates,count_led):
    segment={"total":"payment mode","rtctp":"transfer size band","rtddp":"billing cycle",
             "bat_payment":"submission day","credit":"retail sales versus cash advances",
             "debit":"retail purchases versus bill payments","p2p":"transfer size band",
             "pos":"merchant sector","online":"basket size band"}[category]
    if rates["volume"]>0 and rates["average"]<0:
        action="Check processing cost per transaction before expanding capacity for smaller payments."
    elif rates["volume"]<0 and rates["average"]>0:
        action="Check whether a few large payments are masking a decline in transaction frequency."
    elif abs(rates["value"])<.05:
        action="Check whether changes in payment count and size are offsetting each other."
    elif count_led:
        action="Review peak processing loads against capacity." if rates["volume"]>0 else "Check where activity fell before changing capacity plans."
    else:
        action="Compare median payment size with the mean to test whether large transactions skewed the result."
    if category=="total":
        return action+" Compare credit transfers, direct debits and batch payments to identify which contributed most."
    return action+f" Request a breakdown by {segment} to test this."
