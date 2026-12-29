import logging

import groq

from app.core.config import settings

logger = logging.getLogger(__name__)


class LLMError(Exception):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class InvalidOutput(Exception):
    def __init__(self, hint: str = "A resposta anterior não era um JSON válido no formato pedido."):
        super().__init__(hint)
        self.hint = hint


_client: groq.AsyncGroq | None = None


def _get_client() -> groq.AsyncGroq:
    global _client
    if not settings.groq_api_key:
        raise LLMError("Falta configurar a chave da IA: preencha GROQ_API_KEY em backend/.env e reinicie o servidor.", 503)
    if _client is None:
        _client = groq.AsyncGroq(
            api_key=settings.groq_api_key,
            timeout=settings.request_timeout_seconds,
            max_retries=1,
        )
    return _client


async def complete_json(messages: list[dict[str, str]], name: str, schema: dict) -> str:
    client = _get_client()
    options = {}
    if settings.groq_reasoning_effort:
        options["reasoning_effort"] = settings.groq_reasoning_effort

    try:
        response = await client.chat.completions.create(
            model=settings.groq_model,
            messages=messages,
            temperature=0.3,
            max_completion_tokens=settings.max_completion_tokens,
            response_format={
                "type": "json_schema",
                "json_schema": {"name": name, "strict": True, "schema": schema},
            },
            **options,
        )
    except groq.APITimeoutError as exc:
        raise LLMError("A IA demorou demais para responder. Tente de novo.", 504) from exc
    except groq.APIConnectionError as exc:
        raise LLMError("Não foi possível falar com a IA. Verifique a conexão do servidor.") from exc
    except groq.RateLimitError as exc:
        raise LLMError("O limite de uso da IA foi atingido. Espere um minuto e tente de novo.", 429) from exc
    except (groq.AuthenticationError, groq.PermissionDeniedError) as exc:
        raise LLMError("A chave da IA foi recusada. Confira GROQ_API_KEY em backend/.env.", 503) from exc
    except groq.APIStatusError as exc:
        if "json_validate_failed" in str(exc.body):
            raise InvalidOutput from exc
        logger.error("Groq respondeu %s: %s", exc.status_code, exc.message)
        if exc.status_code == 413:
            raise LLMError("O texto é grande demais para o limite da IA. Divida em partes menores.", 413) from exc
        raise LLMError("A IA recusou o pedido. Veja o log do servidor para o motivo.") from exc

    content = response.choices[0].message.content if response.choices else None
    if not content:
        raise InvalidOutput
    return content
