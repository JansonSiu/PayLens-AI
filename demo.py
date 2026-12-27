"""Generate a reproducible, deliberately fictional payments economy without a network."""
from contextlib import closing
from datetime import datetime, timezone
from decimal import Decimal
from math import sin
import os
import random
import sqlite3
import tempfile

from pipeline import DB, FIELDS, ingest


def generate(db):
    rng = random.Random(410)
    stamp = datetime.now(timezone.utc).isoformat()
    counts, amounts = [], []
    for n in range(36):
        month = f"{2024+n//12}-{1+n%12:02}"
        volume = dict(end_of_month=month)
        value = dict(end_of_month=month)
        for category, start, ticket in zip(FIELDS[1:], (12_000_000, 3_000_000, 950_000), (720, 390, 2750)):
            season = 1 + .08*sin(n*.52) + rng.uniform(-.05, .05)
            count = round(start * (1 + .017*n) * season)
            size = round(ticket * (1 + .03*sin(n) + rng.uniform(-.02, .02)))
            volume[category] = count
            value[category] = Decimal(count * size) / 1000
        for row in (volume,value):
            row['total'] = sum(row[k] for k in FIELDS[1:])
        counts.append(volume)
        amounts.append(value)

    def payload(rows):
        return dict(header=dict(success=True), result=dict(datasize=len(rows),records=rows))

    ingest(db, payload(counts), payload(amounts), stamp)
    for table, series in {
        'svf': [('online', 7200, 265), ('pos', 24000, 42), ('p2p', 5300, 512)],
        'cards': [('credit', 42000, 640), ('debit', 21000, 215)]
    }.items():
        db.execute(f"""CREATE TABLE {table}(
          period TEXT, category TEXT, volume INTEGER, value INTEGER,
          circulation INTEGER, url TEXT, published TEXT, retrieved TEXT,
          PRIMARY KEY(period,category))""")
        for i in range(8):
            year, q = 2025+i//4, i%4+1
            for name, base, ticket in series:
                count = round(base * (1 + i*.033 + rng.uniform(-.045,.045))) * 1000
                average = ticket * (1 + rng.uniform(-.06,.06))
                # Make the final online observation useful for an attribution exercise.
                if name=='online' and i==7:
                    count = 12_000_000
                    average = 218
                value = round(count*average / 1_000_000) * 1_000_000
                stock = 2_500_000+i*15000 if name=='credit' else None
                db.execute(f'INSERT INTO {table} VALUES(?,?,?,?,?,?,?,?)',
                           (f'{year}-Q{q}',name,count,value,stock,'/demo-data/'+table,
                            f'{year}-{3*q:02}-28',stamp))
    db.execute('PRAGMA user_version=1')
    db.commit()


def ensure_demo():
    DB.parent.mkdir(exist_ok=True)
    if DB.exists():
        with closing(sqlite3.connect(DB.as_uri()+'?mode=ro',uri=True)) as db:
            if db.execute('PRAGMA user_version').fetchone()[0] != 1:
                raise RuntimeError('Unexpected file at the demo path')
        return
    with tempfile.TemporaryDirectory(dir=DB.parent) as work:
        temp=os.path.join(work,'fixture.sqlite')
        with closing(sqlite3.connect(temp)) as db:
            generate(db)
        os.replace(temp,DB)


if __name__=='__main__':
    ensure_demo()
