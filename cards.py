"""Reviewed releases only. Preserve HKMA reporting units until all checks pass."""
import hashlib
import re
import sqlite3
from datetime import datetime, timezone
from io import BytesIO

import httpx
from pypdf import PdfReader
from pipeline import DB
from svf import ROOT

RELEASES = {}
CARD_URLS = {ROOT+"cards"}
CARDS = {"credit":"Credit cards", "debit":"Debit cards"}
SCOPE = ("Hong Kong-issued cards. Credit includes retail sales and cash advances. "
         "Debit covers retail sales and bill payments. Do not add the series because they may overlap.")
CACHE = DB.parent.parent/".local-ai"/"docs"


def parse(text, expected):
    txt = " ".join(text.split())
    periods = [f"20{y}-Q{q}" for q,y in re.findall(r"Q([1-4]) (\d\d)\b",txt)]
    ids = [int(p[:4])*4+int(p[-1]) for p in periods]
    if (len(ids)!=3 or periods[-1]!=expected or ids!=[ids[-1]-4,ids[-1]-1,ids[-1]] or
            "Payment Cards Issued in Hong Kong" not in txt):
        raise ValueError("Unexpected reporting periods")

    def cells(label, section=txt):
        pattern = re.escape(label)+r"(?:\(2\))? ([\d,]+) ([\d,]+) ([\d,]+) ([-+]?\d+\.\d+)% ([-+]?\d+\.\d+)%"
        matches = re.findall(pattern,section)
        if len(matches)!=1:
            raise ValueError("Missing or repeated card field: "+label)
        a,b,c,q,y = matches[0]
        numbers = [int(x.replace(",","")) for x in (a,b,c)]
        if min(numbers)<=0:
            raise ValueError("Nonpositive card observation")
        for prior,rate in zip(numbers[:2],(y,q)):
            if abs(100*(numbers[2]/prior-1)-float(rate))>.16:
                raise ValueError("Published change inconsistent with "+label)
        return numbers

    stock = cells("Total number of credit cards in circulation ('000)")
    credit = "credit card transactions"
    debit = "debit card transactions for retail sales/bill payments"
    for name,kind in (("credit",credit),("debit",debit)):
        counts = cells("Total number of "+kind+" ('000)")
        amounts = cells("Total value of "+kind+" ($HK Mn)")
        if name=="credit":
            for block,totals in zip(txt.split("Total value of credit card transactions"),(counts,amounts),strict=True):
                retail = cells("Retail sales",block)
                cash = cells("Cash advances",block)
                local = cells("Hong Kong spending",block)
                abroad = cells("Overseas spending",block)
                for i in range(3):
                    if abs(retail[i]+cash[i]-totals[i])>1 or abs(local[i]+abroad[i]-retail[i])>1:
                        raise ValueError("Credit breakdown does not reconcile")
        for i,p in enumerate(periods):
            yield p,name,counts[i]*1000,amounts[i]*1000000,stock[i]*1000 if name=="credit" else None
