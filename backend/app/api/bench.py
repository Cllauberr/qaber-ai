from fastapi import APIRouter, HTTPException, Request

from app.core.config import settings
from app.core.security import UsageLimiter
from app.schemas import AnalyzeRequest, AnalyzeResult
from app.services import bench_service
from app.services.llm import LLMError

router = APIRouter()
limiter = UsageLimiter(settings.requests_per_minute, settings.requests_per_day)


@router.post("/analyze", response_model=AnalyzeResult)
async def analyze(body: AnalyzeRequest, request: Request):
    blocked = limiter.check(request.client.host if request.client else "")
    if blocked:
        raise HTTPException(status_code=429, detail=blocked)
    try:
        return await bench_service.analyze(body)
    except LLMError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
