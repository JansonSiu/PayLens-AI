"""BM25 retrieval for a separately provisioned local index."""
import hashlib
import html
import re
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

import httpx
from pypdf import PdfReader
from svf import ANNEXES, ROOT, annex_url
from cards import RELEASES, parse as parse_cards

HOME = Path(__file__).resolve().parent / ".local-ai"
INDEX = HOME / "passages.sqlite"
FPS = ("https://apidocs.hkma.gov.hk/documentation/market-data-and-statistics/"
       "monthly-statistical-bulletin/banking/ch-statistics-turnover-fps-hkd-payment-")
FILES = {**{k+".html":FPS+k+"/" for k in ("vol","val")},
         **{path:ROOT+path for path in (*ANNEXES,*RELEASES)}}


def search(rail, terms, urls=(), index=INDEX, limit=4):
    words = list(dict.fromkeys(re.findall(r"[a-z0-9]+",terms.lower())))[:20]
    if not words:
        return []
    query = 'rail:"'+rail+'" AND body:('+" OR ".join('"'+w+'"' for w in words)+')'
    with closing(sqlite3.connect(index.as_uri()+"?mode=ro",uri=True)) as db:
        db.row_factory = sqlite3.Row
        rows = db.execute("""SELECT rowid AS id,body,location,url,digest,retrieved
            FROM passages WHERE passages MATCH ? ORDER BY bm25(passages),url DESC""",(query,))
        hits = [dict(r) for r in rows if (r["url"] in FILES.values() or (r["url"] in urls and annex_url(r["url"]))) and (not urls or r["url"] in urls)]
    return hits[:limit]
