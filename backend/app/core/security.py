import time
from collections import deque

from starlette.responses import JSONResponse


class BodyLimitMiddleware:
    def __init__(self, app, max_bytes: int):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        # lê o corpo aqui porque o content-length pode faltar ou mentir
        messages, size = [], 0
        while True:
            message = await receive()
            messages.append(message)
            size += len(message.get("body", b""))
            if size > self.max_bytes:
                response = JSONResponse({"detail": "O pedido é grande demais."}, status_code=413)
                return await response(scope, receive, send)
            if not message.get("more_body"):
                break

        async def replay():
            return messages.pop(0) if messages else await receive()

        await self.app(scope, replay, send)


class UsageLimiter:
    """Limite por IP e teto diário. Fica em memória, então vale para um único processo."""

    def __init__(self, per_minute: int, per_day: int, clock=time.time):
        self.per_minute = per_minute
        self.per_day = per_day
        self.clock = clock
        self.recent: dict[str, deque[float]] = {}
        self.day = 0
        self.used_today = 0

    def check(self, client: str) -> str | None:
        now = self.clock()
        day = int(now // 86400)
        if day != self.day:
            self.day, self.used_today = day, 0

        for key in list(self.recent):
            hits = self.recent[key]
            while hits and hits[0] <= now - 60:
                hits.popleft()
            if not hits:
                del self.recent[key]

        if self.used_today >= self.per_day:
            return "O limite de fichas de hoje foi atingido. Tente de novo amanhã."
        if len(self.recent.get(client, ())) >= self.per_minute:
            return "Muitos pedidos seguidos. Espere um minuto e tente de novo."

        self.recent.setdefault(client, deque()).append(now)
        self.used_today += 1
        return None
