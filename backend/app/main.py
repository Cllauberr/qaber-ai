from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse

from app.api.bench import router as bench_router
from app.core.config import settings
from app.core.security import BodyLimitMiddleware

app = FastAPI(
    title="QAber.ai API",
    version="0.1.0",
    openapi_url="/openapi.json" if settings.enable_docs else None,
)

app.add_middleware(BodyLimitMiddleware, max_bytes=settings.max_body_bytes)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts_list)

app.include_router(bench_router, prefix="/api")


@app.exception_handler(RequestValidationError)
async def invalid_request(_request, _exc):
    # a resposta padrão do FastAPI devolve o texto enviado
    return JSONResponse({"detail": "O pedido tem algum campo vazio, inválido ou longo demais."}, status_code=422)


@app.get("/health")
async def health():
    return {"status": "ok"}
