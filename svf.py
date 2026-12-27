"""Private research import of reviewed HKMA annex layouts, separate from FPS."""
import re
import sqlite3
from datetime import datetime, timezone
from io import BytesIO

import httpx
from pypdf import PdfReader
from pipeline import DB

ROOT = "/demo-data/"
ANNEXES = ("svf",)
LABELS = {"pos": "Point-of-sale", "online": "Online", "p2p": "P2P Funds? Transfer",
          "spending": "Spending Payment"}


def annex_url(url):
    return bool(re.fullmatch(re.escape(ROOT)+r"(20[0-9]{2})/\1[0-9]{4}e[0-9]{1,3}a1[.]pdf",url))


def parse(text):
    text = " ".join(text.split())
    periods = [f"{year}-Q{q}" for q, year in re.findall(r"Q([1-4]) (20\d\d)", text)[:3]]
    ids = [int(p[:4])*4+int(p[-1]) for p in periods]
    if len(ids) != 3 or ids != [ids[-1]-4, ids[-1]-1, ids[-1]]:
        raise ValueError("Unexpected SVF comparison periods")
    counts, amounts = text.split("Total value of transactions (HK$ Mn)")
    if "Total number of transactions ('000)" not in counts:
        raise ValueError("Check SVF count unit")

    def extract(block):
        output = {}
        for key, label in LABELS.items():
            matches = re.findall(label + r" ([\d,]+) ([\d,]+) ([\d,]+) ", block)
            if len(matches) != 1:
                raise ValueError(f"Check SVF row {key}")
            output[key] = [int(v.replace(",", "")) for v in matches[0]]
        for i in range(3):
            if abs(output["pos"][i]+output["online"][i]-output["spending"][i]) > 1:
                raise ValueError("Spending does not reconcile")
        return output

    vol, val = extract(counts), extract(amounts)
    for i, period in enumerate(periods):
        if period >= "2025-Q1":
            for key in ("online", "pos", "p2p"):
                yield period, key, vol[key][i]*1000, val[key][i]*1000000
