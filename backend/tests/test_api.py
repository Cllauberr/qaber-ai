import asyncio
import json

import groq
import httpx
import pytest
from fastapi.testclient import TestClient

from app.api import bench
from app.core.config import settings
from app.core.prompts import build_messages
from app.core.security import UsageLimiter
from app.main import app
from app.schemas import DRAFTS, AnalyzeRequest
from app.services import llm

client = TestClient(app, base_url="http://localhost")

BASE = {"status": "answered", "missing_questions": [], "assumptions": [], "beginner_note": "Nota."}
CASE = {
    "title": "Senha errada não libera o acesso",
    "type": "negative",
    "priority": "high",
    "precondition": "Conta ana@exemplo.com existe",
    "steps": ["Informar a senha errada", "Entrar"],
    "expected": "O acesso é recusado",
}
CASES = BASE | {"technique": "Partição de equivalência", "items": [CASE]}


@pytest.fixture(autouse=True)
def limiter(monkeypatch):
    fresh = UsageLimiter(per_minute=10, per_day=200)
    monkeypatch.setattr(bench, "limiter", fresh)
    return fresh


@pytest.fixture
def ai(monkeypatch):
    class Fake:
        replies: list = []
        calls: list = []

    fake = Fake()
    fake.replies, fake.calls = [], []

    async def complete_json(messages, name, schema):
        fake.calls.append(messages)
        reply = fake.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply if isinstance(reply, str) else json.dumps(reply)

    monkeypatch.setattr(llm, "complete_json", complete_json)
    return fake


def post(**body):
    return client.post("/api/analyze", json={"mode": "cases", "message": "Login com senha"} | body)


def test_cases_get_sequential_ids(ai):
    ai.replies = [CASES | {"items": [CASE, CASE]}]
    body = post().json()
    assert body["mode"] == "cases"
    assert [i["id"] for i in body["items"]] == ["TC-01", "TC-02"]


@pytest.mark.parametrize(
    "mode, extra, key",
    [
        ("validations", {"technique": "Valor limite", "items": [{"value": "(vazio)", "kind": "invalid", "expected": "Recusado"}]}, "items"),
        ("automation", {"items": [{"title": "Total", "layer": "unit", "check": "Soma", "reason": "Regra isolada"}]}, "items"),
        ("question", {"concept": {"term": "Smoke", "definition": "d", "example": "e", "common_mistake": "c"}}, "concept"),
    ],
)
def test_other_modes(ai, mode, extra, key):
    ai.replies = [BASE | extra]
    response = post(mode=mode)
    assert response.status_code == 200
    assert response.json()["mode"] == mode
    assert response.json()[key]


def test_items_are_capped_at_eight(ai):
    ai.replies = [CASES | {"items": [CASE] * 12}]
    assert len(post().json()["items"]) == 8


def test_needs_info_never_carries_items(ai):
    ai.replies = [CASES | {"status": "needs_info", "missing_questions": ["Quem acessa?"]}]
    body = post().json()
    assert body["missing_questions"] == ["Quem acessa?"]
    assert body["items"] == []


def test_beginner_note_is_removed_for_pro(ai):
    ai.replies = [CASES, CASES]
    assert post(level="beginner").json()["beginner_note"] == "Nota."
    assert post(level="pro").json()["beginner_note"] is None


@pytest.mark.parametrize("bad", ["não é json", "{}", CASES | {"items": []}, llm.InvalidOutput()])
def test_bad_output_is_retried_once(ai, bad):
    ai.replies = [bad, CASES]
    assert post().status_code == 200
    assert len(ai.calls) == 2


def test_two_bad_outputs_become_a_clear_error(ai):
    ai.replies = ["x", "x"]
    response = post()
    assert response.status_code == 502
    assert "fora do formato" in response.json()["detail"]


def test_asking_again_after_allow_assumptions_is_rejected(ai):
    ai.replies = [CASES | {"status": "needs_info", "missing_questions": ["Quem?"]}, CASES]
    assert post(allow_assumptions=True).json()["status"] == "answered"


@pytest.mark.parametrize("body", [{"message": "   "}, {"message": "a" * 4001}, {"mode": "outro"}, {"level": "senior"}])
def test_invalid_request_never_reaches_the_ai(ai, body):
    assert post(**body).status_code == 422
    assert ai.calls == []


def test_missing_key_explains_what_to_do(monkeypatch):
    monkeypatch.setattr(settings, "groq_api_key", "")
    response = post()
    assert response.status_code == 503
    assert "GROQ_API_KEY" in response.json()["detail"]


def test_user_text_stays_out_of_the_system_message():
    request = AnalyzeRequest(
        mode="cases",
        message="PEDIDO",
        answers=[{"question": "PERGUNTA", "answer": "RESPOSTA"}],
        context={"message": "ANTERIOR", "summary": "TC-01 RESUMO"},
    )
    system, user = build_messages(request)
    for text in ["PEDIDO", "PERGUNTA", "RESPOSTA", "ANTERIOR", "TC-01 RESUMO"]:
        assert text in user["content"]
        assert text not in system["content"]


def test_schemas_follow_groq_strict_rules():
    def check(node):
        if isinstance(node, list):
            for item in node:
                check(item)
        elif isinstance(node, dict):
            if node.get("type") == "object":
                assert node["additionalProperties"] is False
                assert set(node["required"]) == set(node["properties"])
            for value in node.values():
                check(value)

    for draft in DRAFTS.values():
        check(draft.model_json_schema())


@pytest.mark.parametrize("upstream, expected", [(401, 503), (429, 429), (413, 413), (500, 502)])
def test_groq_errors_do_not_leak_details(monkeypatch, upstream, expected):
    transport = httpx.MockTransport(lambda _: httpx.Response(upstream, json={"error": {"message": "SEGREDO"}}))
    fake = groq.AsyncGroq(api_key="teste", max_retries=0, http_client=httpx.AsyncClient(transport=transport))
    monkeypatch.setattr(settings, "groq_api_key", "teste")
    monkeypatch.setattr(llm, "_client", fake)
    response = post()
    assert response.status_code == expected
    assert "SEGREDO" not in response.text


def test_request_sent_to_groq(monkeypatch):
    sent = {}

    def handler(request):
        sent.update(json.loads(request.content))
        message = {"role": "assistant", "content": json.dumps(CASES)}
        return httpx.Response(200, json={
            "id": "1", "object": "chat.completion", "created": 1, "model": "m",
            "choices": [{"index": 0, "finish_reason": "stop", "message": message}],
        })

    fake = groq.AsyncGroq(api_key="teste", http_client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    monkeypatch.setattr(settings, "groq_api_key", "teste")
    monkeypatch.setattr(llm, "_client", fake)
    assert post().status_code == 200
    assert sent["model"] == settings.groq_model
    assert sent["response_format"]["json_schema"]["strict"] is True


@pytest.mark.parametrize("value", ["a" * 100 + "@exemplo.com", '"a".repeat(100)'])
def test_typed_long_value_is_sent_back_with_the_reason(ai, value):
    item = {"value": value, "kind": "boundary", "expected": "Aceito"}
    draft = BASE | {"technique": "Valor limite", "items": [item]}
    ai.replies = [draft, draft | {"items": [item | {"value": "100 caracteres, só letras"}]}]
    assert post(mode="validations").json()["items"][0]["value"] == "100 caracteres, só letras"
    assert "Descreva o tamanho" in ai.calls[1][-1]["content"]


@pytest.mark.parametrize("body, expected", [({}, True), ({"mode": "automation"}, False), ({"allow_assumptions": True}, False)])
def test_needs_info_is_only_offered_when_allowed(body, expected):
    request = AnalyzeRequest(**({"mode": "cases", "message": "x"} | body))
    assert ("needs_info" in build_messages(request)[0]["content"]) is expected


def test_automation_off_topic_is_double_checked(ai):
    off_topic = BASE | {"status": "off_topic", "missing_questions": ["Sugestão"], "items": []}
    ai.replies = [off_topic, off_topic]
    assert post(mode="automation").json()["status"] == "off_topic"
    assert len(ai.calls) == 2


def test_requests_over_the_minute_limit_never_reach_the_ai(ai, limiter):
    limiter.per_minute = 2
    ai.replies = [CASES, CASES]
    assert [post().status_code for _ in range(3)] == [200, 200, 429]
    assert len(ai.calls) == 2


def test_limiter_is_per_client_and_resets():
    now = [0.0]
    limiter = UsageLimiter(per_minute=1, per_day=3, clock=lambda: now[0])
    assert limiter.check("a") is None
    assert "minuto" in limiter.check("a")
    assert limiter.check("b") is None
    now[0] = 61
    assert limiter.check("a") is None
    assert "hoje" in limiter.check("c")
    now[0] = 86400
    assert limiter.check("c") is None


def test_invalid_requests_do_not_use_the_quota(limiter):
    assert post(message="").status_code == 422
    assert limiter.used_today == 0


@pytest.mark.parametrize("chunked", [False, True])
def test_large_body_is_refused(ai, chunked):
    data = b"x" * 200_000
    content = iter([data[:100_000], data[100_000:]]) if chunked else data
    response = client.post("/api/analyze", content=content)
    assert response.status_code == 413
    assert ai.calls == []


def test_largest_valid_request_fits(ai):
    ai.replies = [CASES]
    emoji = "\U0001f600"
    body = {
        "mode": "cases",
        "message": emoji * 4000,
        "answers": [{"question": emoji * 500, "answer": emoji * 500}] * 12,
        "context": {"message": emoji * 4000, "summary": emoji * 2000},
    }
    content = json.dumps(body, ensure_ascii=False).encode()
    response = client.post("/api/analyze", content=content, headers={"Content-Type": "application/json"})
    assert response.status_code == 200


def test_validation_error_does_not_echo_the_text():
    response = post(message="CONFIDENCIAL" * 1000)
    assert response.status_code == 422
    assert "CONFIDENCIAL" not in response.text


def test_unknown_host_is_refused(ai):
    response = client.post("/api/analyze", json={"mode": "cases", "message": "x"}, headers={"Host": "outro.example"})
    assert response.status_code == 400
    assert ai.calls == []


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json"])
def test_docs_are_off_by_default(path):
    assert client.get(path).status_code == 404


@pytest.mark.parametrize("disconnected, status", [(True, 499), (False, 504)])
def test_ai_call_stops_on_cancel_or_timeout(monkeypatch, disconnected, status):
    stopped = []

    async def slow(_body):
        try:
            await asyncio.sleep(30)
        finally:
            stopped.append(True)

    class FakeRequest:
        async def is_disconnected(self):
            await asyncio.sleep(0)
            return disconnected

    monkeypatch.setattr(bench.bench_service, "analyze", slow)
    monkeypatch.setattr(settings, "total_timeout_seconds", 0.05)
    with pytest.raises(llm.LLMError) as error:
        asyncio.run(bench.run(None, FakeRequest()))
    assert error.value.status_code == status
    assert stopped == [True]
