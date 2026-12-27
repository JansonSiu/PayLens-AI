"""Validate both simulated FPS series together or leave the last good snapshot intact."""
import sqlite3
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

BASE = "/demo-data/fps-"
DB = Path(__file__).resolve().parent / "data/synthetic.sqlite"
FIELDS = ("total", "rtctp", "rtddp", "bat_payment")


def validate(payload, kind):
    result = payload["result"]
    records = result["records"]
    if not payload["header"]["success"] or len(records) != result["datasize"] or not records:
        raise ValueError("Incomplete response")
    rows = {}
    for record in records:
        month = record["end_of_month"]
        if datetime.strptime(month, "%Y-%m").strftime("%Y-%m") != month or month in rows:
            raise ValueError(f"Invalid or duplicate month {month}")
        values = [Decimal(str(record[k])) for k in FIELDS]
        if any(not v.is_finite() or v < 0 or (kind == "vol" and v % 1) for v in values):
            raise ValueError(f"Invalid {kind} units in {month}")
        if abs(values[0] - sum(values[1:])) > (0 if kind == "vol" else Decimal("0.001")):
            raise ValueError(f"Components disagree in {month}")
        rows[month] = values
    return rows


def ingest(db, volume, value, retrieved):
    counts, amounts = validate(volume, "vol"), validate(value, "val")
    if counts.keys() != amounts.keys():
        raise ValueError("Mismatched months")
    months = sorted(counts)
    for i, month in enumerate(months, 2024 * 12):
        if month != f"{i//12}-{i%12+1:02}":
            raise ValueError("Missing month")
    with db:
        db.execute("""CREATE TABLE IF NOT EXISTS fps(
            month TEXT, category TEXT, volume INTEGER NOT NULL, cents INTEGER NOT NULL,
            PRIMARY KEY(month, category))""")
        db.execute("CREATE TABLE IF NOT EXISTS sources(kind TEXT PRIMARY KEY,url TEXT,retrieved TEXT,published TEXT)")
        if (db.execute("SELECT max(month) FROM fps").fetchone()[0] or "") > months[-1]:
            raise ValueError("Feed regressed")
        for kind in ("vol", "val"):
            db.execute("INSERT OR REPLACE INTO sources VALUES(?,?,?,NULL)",
                       (kind, BASE + kind + "", retrieved))
        for month in months:
            for key, count, amount in zip(FIELDS, counts[month], amounts[month]):
                db.execute("""INSERT INTO fps VALUES(?,?,?,?)
                    ON CONFLICT(month,category) DO UPDATE SET volume=excluded.volume,cents=excluded.cents
                    WHERE volume!=excluded.volume OR cents!=excluded.cents""",
                    (month, key, int(count), round(amount * 100000)))
    print(len(months), months[0], months[-1])
