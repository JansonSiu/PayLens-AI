"""Bound JSON parsing and per-client work before FastAPI validates a request."""
from collections import OrderedDict, deque
from time import monotonic

from starlette.responses import JSONResponse


class RequestLimits:
    def __init__(self,app,public=False,max_bytes=16384,per_minute=60):
        self.app=app
        self.public=public
        self.max_bytes=max_bytes
        self.per_minute=per_minute
        self.clients=OrderedDict()

    def limited(self,client):
        now=monotonic()
        entries=self.clients.setdefault(client,deque())
        self.clients.move_to_end(client)
        if len(self.clients)>4096:
            self.clients.popitem(last=False)
        while entries and entries[0]<=now-60:
            entries.popleft()
        if len(entries)>=self.per_minute:
            return True
        entries.append(now)
        return False

    async def __call__(self,scope,receive,send):
        if scope["type"]!="http" or not scope["path"].startswith("/api/"):
            return await self.app(scope,receive,send)

        async def reject(status,detail):
            headers={"Retry-After":"60"} if status==429 else {}
            await JSONResponse({"detail":detail},status_code=status,headers=headers)(scope,receive,send)

        if self.public and self.limited((scope.get("client") or ("unknown",))[0]):
            return await reject(429,"Too many requests")
        if scope["method"]!="POST":
            return await self.app(scope,receive,send)
        headers=dict(scope["headers"])
        size=headers.get(b"content-length",b"0")
        limit=2_000_000 if not self.public and scope["path"]=="/api/research-pdf" else self.max_bytes
        if not size.isdigit() or len(size)>12 or int(size)>limit:
            return await reject(413,"Request too large")
        if headers.get(b"content-type",b"").split(b";")[0].strip().lower()!=b"application/json":
            return await reject(415,"Expected JSON")
        body=bytearray()
        while True:
            event=await receive()
            if event["type"]=="http.disconnect":
                return
            part=event.get("body",b"")
            if len(body)+len(part)>limit:
                return await reject(413,"Request too large")
            body.extend(part)
            if not event.get("more_body"):
                break
        sent=False

        async def replay():
            nonlocal sent
            if sent:
                return await receive()
            sent=True
            return {"type":"http.request","body":bytes(body),"more_body":False}

        await self.app(scope,replay,send)
