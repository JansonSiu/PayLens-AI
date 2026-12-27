"""Separate observation vintage, update health and logged revisions."""
import json
import math
import re
from datetime import datetime, timezone, timedelta

from research import NAMES, CHANNELS, CARDS
from svf import annex_url


def timestamp(raw):
    try:
        value=datetime.fromisoformat(raw)
        return value.astimezone(timezone.utc) if value.tzinfo else None
    except (TypeError,ValueError,OverflowError):
        return None


def records(path):
    if path.is_file():
        with path.open() as f:
            for line in f:
                try:
                    event=json.loads(line)
                    if isinstance(event,dict) and timestamp(event.get("checked")):
                        yield event
                except ValueError:
                    continue


def describe(db,root,public=False,now=None):
    now=now or datetime.now(timezone.utc)
    state=root/".updates"
    retrieved=timestamp(db.execute("SELECT max(retrieved) FROM sources").fetchone()[0])
    last=attempt=None
    status="snapshot" if public else "unknown"
    changes={}
    if not public:
        for file in ("import-history.jsonl","history.jsonl"):
            for e in records(state/file):
                if not e.get("ok") or e.get("rollback"):
                    continue
                when=timestamp(e["checked"])
                if file=="history.jsonl":
                    last=max(last or when,when)
                releases=e.get("releases",[])+[dict(revisions=e.get("fps_revisions",[]))]
                for release in releases:
                    url=release.get("url")
                    if url and not annex_url(url):
                        continue
                    for item in release.get("revisions",[]):
                        if not isinstance(item,list) or len(item) not in (6,8):
                            continue
                        p,c,*values=item
                        if c not in NAMES or not re.fullmatch(r"[12]\d{3}-(?:0[1-9]|1[0-2]|Q[1-4])",p):
                            continue
                        if not all(v is None or (type(v) in (float,int) and math.isfinite(v)) for v in values):
                            continue
                        for measure,i,j in (("volume",0,2),("value",1,3),("circulation",4,5)):
                            if j>=len(values) or values[i]==values[j]:
                                continue
                            key=(p,c,measure)
                            if key not in changes or when>changes[key][0]:
                                changes[key]=(when,values[i],values[j],url)
        try:
            info=json.loads((state/"status.json").read_text())
            attempt=timestamp(info.get("checked"))
            if info.get("rollback"):
                status="restored"
            elif info.get("ok") is False:
                status="failed"
            elif info.get("ok") and attempt:
                last=attempt
                status="overdue" if now-last>timedelta(hours=48) else "checked"
        except (OSError,ValueError,AttributeError):
            pass
    revisions=[]
    tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    for (period,c,k),(when,before,after,url) in changes.items():
        table="cards" if c in CARDS else "svf" if c in CHANNELS else "fps"
        if table not in tables or (k=="circulation" and table!="cards"):
            continue
        field="cents/100.0" if table=="fps" and k=="value" else k
        date="month" if table=="fps" else "period"
        match=db.execute(f"SELECT {field} FROM {table} WHERE category=? AND {date}=?",(c,period)).fetchone()
        if match and match[0]==after:
            revisions.append(dict(period=period,category=c,label=NAMES[c],metric=k,old=before,new=after,
                                  checked=when.isoformat(),url=url))
    return dict(status=status,last_success=last.isoformat() if last else None,
                attempted=attempt.isoformat() if attempt else None,
                retrieved=retrieved.isoformat() if retrieved else None,
                revisions=sorted(revisions,key=lambda r:r["checked"],reverse=True))
