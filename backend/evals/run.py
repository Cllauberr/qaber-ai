# python -m evals.run [nome da história]
import asyncio
import json
import sys
from pathlib import Path

from app.schemas import AnalyzeRequest
from app.services.bench_service import analyze
from app.services.llm import LLMError

STORIES = Path(__file__).with_name("stories.json")
PARALLEL = 3
RATE_LIMIT_PAUSE = 20
RATE_LIMIT_RETRIES = 4


async def analyze_with_patience(request: AnalyzeRequest):
    for attempt in range(RATE_LIMIT_RETRIES + 1):
        try:
            return await analyze(request)
        except LLMError as exc:
            if exc.status_code != 429 or attempt == RATE_LIMIT_RETRIES:
                raise
            await asyncio.sleep(RATE_LIMIT_PAUSE)


async def evaluate(story: dict, slots: asyncio.Semaphore) -> tuple[bool, str]:
    async with slots:
        try:
            result = await analyze_with_patience(AnalyzeRequest(mode=story["mode"], message=story["message"]))
        except LLMError as exc:
            return False, f"ERRO   {story['name']}: {exc.message}"
    text = result.model_dump_json(indent=2, exclude={"mode"}, ensure_ascii=False)
    problems = []
    if result.status != story["status"]:
        problems.append(f"esperado {story['status']}, veio {result.status}")
    problems += [f"não menciona {term}" for term in story.get("contains", []) if term not in text]
    head = f"FALHOU {story['name']}: {'; '.join(problems)}" if problems else f"OK     {story['name']}"
    return not problems, f"{head}\n{text}"


async def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    stories = json.loads(STORIES.read_text(encoding="utf-8"))
    if names := sys.argv[1:]:
        stories = [s for s in stories if any(name in s["name"] for name in names)]
    slots = asyncio.Semaphore(PARALLEL)
    reports = await asyncio.gather(*(evaluate(story, slots) for story in stories))
    for _, report in reports:
        print(f"\n{report}")
    passed = sum(ok for ok, _ in reports)
    print(f"\n{passed} de {len(stories)} passaram. A qualidade do texto ainda pede leitura humana.")
    return int(passed < len(stories))


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
