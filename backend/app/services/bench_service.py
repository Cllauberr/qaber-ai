import logging
import re

from pydantic import ValidationError

from app.core.prompts import build_messages
from app.schemas import (
    DRAFTS,
    AnalyzeRequest,
    AnalyzeResult,
    AutomationResult,
    CasesResult,
    DraftBase,
    QuestionResult,
    ValidationsResult,
)
from app.services import llm

logger = logging.getLogger(__name__)

MAX_ITEMS = 8
MAX_QUESTIONS = 4
ATTEMPTS = 2

# o modelo erra a contagem quando digita textos longos
_TYPED_LENGTH = re.compile(r"(.)\1{14,}|repeat\(")

_LIST_RESULTS = {
    "cases": (CasesResult, "TC"),
    "validations": (ValidationsResult, "VL"),
    "automation": (AutomationResult, "AT"),
}


def _clean(texts: list[str], limit: int) -> list[str]:
    return [t.strip() for t in texts if t.strip()][:limit]


def finalize(request: AnalyzeRequest, draft: DraftBase) -> AnalyzeResult:
    answered = draft.status == "answered"
    questions = [] if answered else _clean(draft.missing_questions, MAX_QUESTIONS)

    if draft.status == "needs_info" and (not questions or request.allow_assumptions):
        raise llm.InvalidOutput

    note = (draft.beginner_note or "").strip()
    data = draft.model_dump() | {
        "missing_questions": questions,
        "assumptions": _clean(draft.assumptions, MAX_ITEMS) if answered else [],
        "beginner_note": note if note and request.level == "beginner" else None,
    }

    if request.mode == "question":
        if answered and data["concept"] is None:
            raise llm.InvalidOutput
        if not answered:
            data["concept"] = None
        return QuestionResult(**data)

    result_type, prefix = _LIST_RESULTS[request.mode]
    items = data["items"][:MAX_ITEMS] if answered else []
    if answered and not items:
        raise llm.InvalidOutput
    if any(_TYPED_LENGTH.search(item.get("value", "")) for item in items):
        raise llm.InvalidOutput(
            'Um value trazia um texto longo digitado. Descreva o tamanho, como em "100 caracteres, só letras".'
        )
    data["items"] = [item | {"id": f"{prefix}-{n:02d}"} for n, item in enumerate(items, 1)]
    return result_type(**data)


async def analyze(request: AnalyzeRequest) -> AnalyzeResult:
    draft_type = DRAFTS[request.mode]
    messages = build_messages(request)
    schema = draft_type.model_json_schema()

    for attempt in range(1, ATTEMPTS + 1):
        try:
            content = await llm.complete_json(messages, request.mode, schema)
            draft = draft_type.model_validate_json(content)
            if request.mode == "automation" and draft.status == "off_topic" and attempt == 1:
                # às vezes o modelo usa off_topic para fazer perguntas
                raise llm.InvalidOutput(
                    'Se o pedido cita qualquer funcionalidade de software, o status é "answered". '
                    'Só mantenha "off_topic" se ele não tiver relação com software.'
                )
            return finalize(request, draft)
        except (llm.InvalidOutput, ValidationError) as exc:
            logger.warning("Resposta fora do formato no modo %s (tentativa %s)", request.mode, attempt)
            hint = exc.hint if isinstance(exc, llm.InvalidOutput) else llm.InvalidOutput().hint
            messages = [*messages, {"role": "user", "content": f"Refaça a resposta. {hint}"}]

    raise llm.LLMError("A IA respondeu fora do formato duas vezes. Tente de novo ou reescreva o pedido.")
