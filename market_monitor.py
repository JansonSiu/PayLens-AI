"""Screen consecutive observations. All thresholds are descriptive review rules."""
from collections import defaultdict
from contextlib import closing
from hashlib import sha256
from math import isfinite
from statistics import median
import json
import os
import sqlite3
import subprocess
import sys
from quarters import FPS_SQL
from comparisons import shift

METRICS=('volume','value','average')
RULES=dict(large=10,extreme=20,floor=5,minimum=6,multiple=3.5)


def detect(series,metric):
    """Yield every assessed period. The current move never enters its own reference."""
    history=[]
    previous=None
    for point in series:
        p=point['period']
        x=point[metric]
        if not previous or p!=shift(previous['period'],1) or previous['period']=='2018-09' or not previous[metric] or x is None:
            history.clear()
        else:
            base=previous[metric]
            rate=100*(x-base)/base
            if not isfinite(rate):
                history.clear()
                previous=point
                continue
            ordinary=median(history) if len(history)>=RULES['minimum'] else None
            band=None
            if ordinary is not None:
                mad=median(abs(h-ordinary) for h in history)
                band=max(RULES['floor'],RULES['multiple']*1.4826*mad)
            unusual=band is not None and abs(rate)>=RULES['floor'] and abs(rate-ordinary)>=band
            reason='large' if abs(rate)>=RULES['large'] else 'unusual' if unusual else None
            yield dict(period=p,prior=previous['period'],metric=metric,base=base,current=x,rate=rate,
                       history=len(history),median=ordinary,band=band,reason=reason,
                       priority=abs(rate)>=RULES['extreme'])
            history=(history+[rate])[-12:]
        previous=point


def scan(db):
    tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    queries={'rows':'SELECT month,category,volume,cents/100.0 FROM fps ORDER BY month','quarters':FPS_SQL}
    for table in ('cards','svf'):
        if table in tables:
            queries[table]=f'SELECT period,category,volume,value FROM {table} ORDER BY period'
    latest={}
    active=[]
    recent=[]
    assessed=total=0
    for mode,sql in queries.items():
        groups=defaultdict(list)
        for period,c,n,v in db.execute(sql):
            groups[c].append(dict(period=period,volume=n,value=v,average=v/n if n else None))
        if not groups:
            continue
        last=latest[mode]=max(s[-1]['period'] for s in groups.values())
        for c,series in groups.items():
            for k in METRICS:
                total+=1
                for row in detect(series,k):
                    live=row['period']==last
                    assessed+=live
                    if not row['reason'] or row['period']<shift(last,-(11 if mode=='rows' else 3)):
                        continue
                    row.update(mode=mode,category=c)
                    # A correction to either input is distinct from a repeated check.
                    key=[mode,c,k,row['period'],row['base'],row['current'],row['reason']]
                    row['id']=sha256(json.dumps(key).encode()).hexdigest()[:20]
                    (active if live else recent).append(row)
    active.sort(key=lambda r:-abs(r['rate']))
    recent.sort(key=lambda r:(r['period'][:4],int(r['period'][-1])*3 if 'Q' in r['period'] else int(r['period'][5:]),abs(r['rate'])),reverse=True)
    return dict(latest=latest,active=active,recent=recent,assessed=assessed,total=total,rules=RULES)


def notify(count):
    """Only the count leaves the app, via a local macOS notification."""
    if sys.platform!='darwin':
        return 'in-app'
    text=f'PayLens · {count} new movements to review / {count} 項新變動。Open Market Briefing.'
    try:
        subprocess.run(['/usr/bin/osascript','-e',f'display notification "{text}" with title "PayLens AI"'],
                       check=True,timeout=8,capture_output=True)
        return 'requested'
    except (OSError,subprocess.SubprocessError):
        return 'in-app'


def record(root,db_path,stamp,rollback=False):
    folder=root/'.updates'
    path=folder/'market.json'
    try:
        old=json.loads(path.read_text())
        if not isinstance(old,dict) or not isinstance(old.get('seen'),list):
            old={}
    except (FileNotFoundError,ValueError):
        old={}
    with closing(sqlite3.connect(db_path.resolve().as_uri()+'?mode=ro',uri=True)) as db:
        db.execute('BEGIN')
        report=scan(db)
    seen=set(old.get('seen',[]))
    new=[row for row in report['active'] if row['id'] not in seen]
    # Initial installation establishes the baseline. A rollback never sends a notification.
    announce=new if old and not rollback else []
    seen.update(r['id'] for r in report['active'])
    report.update(checked=stamp,seen=sorted(seen),new=[r['id'] for r in announce])
    temp=path.with_suffix('.tmp')
    temp.write_text(json.dumps(report))
    os.replace(temp,path)
    channel='in-app'
    if announce and not (folder/'mute-market').exists():
        channel=notify(len(announce))
    return dict(assessed=report['assessed'],active=len(report['active']),new=len(announce),notification=channel)
