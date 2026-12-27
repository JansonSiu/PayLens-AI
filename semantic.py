"""Optional local sentence embeddings and reciprocal rank fusion over HKMA passages."""
import logging
import re
import json
import sqlite3
from contextlib import closing
from functools import lru_cache

from svf import annex_url
from documents import HOME, FILES, INDEX, search as lexical

VECTORS = HOME/"minilm.npz"
log = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def encoder():
    import onnxruntime as ort
    from tokenizers import Tokenizer
    ort.disable_telemetry_events()
    config = json.loads((HOME/"tokenizer.json").read_text())
    config["truncation"]["max_length"] = 256
    config["padding"]["strategy"] = "BatchLongest"
    tok = Tokenizer.from_str(json.dumps(config)).compile()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    return tok,ort.InferenceSession(str(HOME/"onnx/model.onnx"),opts,providers=["CPUExecutionProvider"])


def embed(texts):
    import numpy as np
    tok,session = encoder()
    encoded = tok.encode_batch(texts)
    fields = {"input_ids":"ids","attention_mask":"attention_mask","token_type_ids":"type_ids"}
    inputs = {v.name:np.array([getattr(e,fields[v.name]) for e in encoded],dtype=np.int64)
              for v in session.get_inputs()}
    hidden = session.run(None,inputs)[0]
    mask = inputs["attention_mask"][:,:,None]
    pooled = (hidden*mask).sum(axis=1)/mask.sum(axis=1).clip(min=1)
    return (pooled/np.linalg.norm(pooled,axis=1,keepdims=True).clip(min=1e-9)).astype("float32")


def stamp():
    return (INDEX.stat().st_mtime_ns,INDEX.stat().st_size)


def build():
    import numpy as np
    source = stamp()
    with closing(sqlite3.connect(INDEX.as_uri()+"?mode=ro",uri=True)) as db:
        texts = [f"{rail} · {body}" for rail,body in db.execute("SELECT rail,body FROM passages ORDER BY rowid")]
    vectors = np.vstack([embed(texts[i:i+8]) for i in range(0,len(texts),8)])
    tmp = HOME/"minilm.tmp.npz"
    np.savez(tmp,matrix=vectors,source=source)
    tmp.replace(VECTORS)
    print("Indexed",vectors.shape)


@lru_cache(maxsize=1)
def corpus(version, updated):
    import numpy as np
    with np.load(VECTORS,allow_pickle=False) as saved:
        if tuple(saved["source"])!=version:
            raise ValueError("Rebuild passage embeddings")
        matrix = saved["matrix"]
    with closing(sqlite3.connect(INDEX.as_uri()+"?mode=ro",uri=True)) as db:
        db.row_factory = sqlite3.Row
        rows = [dict(r) for r in db.execute("SELECT rowid AS id,* FROM passages ORDER BY rowid")]
    if len(rows)!=len(matrix) or stamp()!=version:
        raise ValueError("Document index changed")
    return rows,matrix


def fuse(first,second):
    scores = {}
    for ranked in (first,second):
        for rank,key in enumerate(ranked,1):
            scores[key] = scores.get(key,0)+1/(20+rank)
    return sorted(scores,key=scores.get,reverse=True)


def search(rail,terms,urls=(),*,query=None):
    exact = lexical(rail,terms,urls,limit=12)
    if VECTORS.exists():
        try:
            rows,matrix = corpus(stamp(),VECTORS.stat().st_mtime_ns)
            similarity = matrix @ embed([query or terms])[0]
            candidates = {r["id"]: (r,float(s)) for r,s in zip(rows,similarity)
                          if r["rail"]==rail and (r["url"] in FILES.values() or (r["url"] in urls and annex_url(r["url"]))) and (not urls or r["url"] in urls)}
            vector = sorted(candidates,key=lambda k:candidates[k][1],reverse=True)[:12]
            ranked = fuse([r["id"] for r in exact],vector)
            return [dict(candidates[k][0],retrieval="BM25 + MiniLM",
                         cosine=round(candidates[k][1],4)) for k in ranked[:12]]
        except Exception as exc:
            log.warning("Using lexical search (%s)",type(exc).__name__)
    return [dict(r,retrieval="BM25") for r in exact]


if __name__=="__main__":
    build()


EXAMPLES = {
    "launch":"When did the Hong Kong Faster Payment System FPS first become available to the public?",
    "units":"In which currency and measurement scale does FPS report transaction amounts?",
    "components":"Which types of transactions make up the Faster Payment System FPS total?",
    "rounding":"Why might the total and sum of SVF figures be slightly different?",
    "withdrawals":"Which activities count as removing money from a stored value facility SVF?",
    "adding value":"How did reporting of adding money to stored value accounts change in 2022?"
}


@lru_cache(maxsize=1)
def examples():
    return embed(list(EXAMPLES.values()))


def semantic_topic(question):
    if not VECTORS.exists() or re.search(r'\d{4}|\bq[1-4]\b|\b(?:latest|yoy|qoq|average|growth|value in)\b',question,re.I):
        return None
    rail = re.search(r"\b(fps|faster payment system|svf|stored value)\b",question.lower())
    if not rail:
        return None
    try:
        scores = examples() @ embed([question])[0]
        winner = int(scores.argmax())
        if scores[winner]>=.62 and (winner<3)==rail[0].startswith("f"):
            return list(EXAMPLES)[winner]
    except Exception as exc:
        log.warning("Topic matching disabled (%s)",type(exc).__name__)
    return None
