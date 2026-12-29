import asyncio

from fastapi import APIRouter, HTTPException, Request

from app.core.config import settings
from app.core.security import UsageLimiter
from app.schemas import AnalyzeRequest, AnalyzeResult
from app.services import bench_service
from app.services.llm import LLMError

router = APIRouter()
limiter = UsageLimiter(settings.requests_per_minute, settings.requests_per_day)


async def wait_disconnect(request: Request):
    while not await request.is_disconnected():
        await asyncio.sleep(0.5)


async def run(body: AnalyzeRequest, request: Request) -> AnalyzeResult:
    """Para a chamada à IA se a pessoa cancelar ou o prazo total acabar."""
    work = asyncio.create_task(bench_service.analyze(body))
    gone = asyncio.create_task(wait_disconnect(request))
    try:
        done, _ = await asyncio.wait(
            {work, gone}, timeout=settings.total_timeout_seconds, return_when=asyncio.FIRST_COMPLETED
        )
        if work in done:
            return work.result()
        if gone in done:
            raise LLMError("Pedido cancelado.", 499)
        raise LLMError("A IA demorou demais para responder. Tente de novo.", 504)
    finally:
        work.cancel()
        gone.cancel()
        await asyncio.gather(work, gone, return_exceptions=True)


@router.post("/analyze", response_model=AnalyzeResult)
async def analyze(body: AnalyzeRequest, request: Request):
    blocked = limiter.check(request.client.host if request.client else "")
    if blocked:
        raise HTTPException(status_code=429, detail=blocked)
    try:
        return await run(body, request)
    except LLMError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
