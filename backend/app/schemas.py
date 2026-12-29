from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Mode = Literal["cases", "validations", "automation", "question"]
Level = Literal["beginner", "pro"]
Status = Literal["answered", "needs_info", "off_topic"]


def _text(limit: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=limit)]


class Answer(BaseModel):
    question: _text(500)
    answer: _text(500)


class SheetContext(BaseModel):
    message: _text(4000)
    summary: _text(2000)


class AnalyzeRequest(BaseModel):
    mode: Mode
    level: Level = "beginner"
    message: _text(4000)
    answers: list[Answer] = Field(default_factory=list, max_length=12)
    context: SheetContext | None = None
    allow_assumptions: bool = False


# O modo estrito do Groq não aceita campo opcional, por isso os drafts não têm valor padrão.
class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DraftBase(Strict):
    status: Status
    missing_questions: list[str]
    assumptions: list[str]
    beginner_note: str | None


class CaseDraft(Strict):
    title: str
    type: Literal["positive", "negative", "edge"]
    priority: Literal["high", "medium", "low"]
    precondition: str
    steps: list[str]
    expected: str


class CasesDraft(DraftBase):
    technique: str
    items: list[CaseDraft]


class ValidationDraft(Strict):
    value: str
    kind: Literal["valid", "invalid", "boundary"]
    expected: str


class ValidationsDraft(DraftBase):
    technique: str
    items: list[ValidationDraft]


class AutomationDraft(Strict):
    title: str
    layer: Literal["unit", "api", "ui", "manual"]
    check: str
    reason: str


class AutomationsDraft(DraftBase):
    # sem needs_info neste modo
    status: Literal["answered", "off_topic"]
    items: list[AutomationDraft]


class ConceptDraft(Strict):
    term: str
    definition: str
    example: str
    common_mistake: str


class QuestionDraft(DraftBase):
    concept: ConceptDraft | None


DRAFTS: dict[str, type[DraftBase]] = {
    "cases": CasesDraft,
    "validations": ValidationsDraft,
    "automation": AutomationsDraft,
    "question": QuestionDraft,
}


class Case(CaseDraft):
    id: str


class Validation(ValidationDraft):
    id: str


class Automation(AutomationDraft):
    id: str


class CasesResult(CasesDraft):
    mode: Literal["cases"] = "cases"
    items: list[Case]


class ValidationsResult(ValidationsDraft):
    mode: Literal["validations"] = "validations"
    items: list[Validation]


class AutomationResult(AutomationsDraft):
    mode: Literal["automation"] = "automation"
    items: list[Automation]


class QuestionResult(QuestionDraft):
    mode: Literal["question"] = "question"


AnalyzeResult = Annotated[
    CasesResult | ValidationsResult | AutomationResult | QuestionResult,
    Field(discriminator="mode"),
]
