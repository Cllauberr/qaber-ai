export type Mode = 'cases' | 'validations' | 'automation' | 'question';
export type Level = 'beginner' | 'pro';

export interface TestCase {
  id: string;
  title: string;
  type: 'positive' | 'negative' | 'edge';
  priority: 'high' | 'medium' | 'low';
  precondition: string;
  steps: string[];
  expected: string;
}

export interface Validation {
  id: string;
  value: string;
  kind: 'valid' | 'invalid' | 'boundary';
  expected: string;
}

export interface Automation {
  id: string;
  title: string;
  layer: 'unit' | 'api' | 'ui' | 'manual';
  check: string;
  reason: string;
}

export interface Concept {
  term: string;
  definition: string;
  example: string;
  common_mistake: string;
}

interface ResultBase {
  status: 'answered' | 'needs_info' | 'off_topic';
  missing_questions: string[];
  assumptions: string[];
  beginner_note: string | null;
}

export type Result = ResultBase &
  (
    | { mode: 'cases'; technique: string; items: TestCase[] }
    | { mode: 'validations'; technique: string; items: Validation[] }
    | { mode: 'automation'; items: Automation[] }
    | { mode: 'question'; concept: Concept | null }
  );

export interface Answer {
  question: string;
  answer: string;
}

export interface AnalyzeRequest {
  mode: Mode;
  level: Level;
  message: string;
  answers: Answer[];
  context: { message: string; summary: string } | null;
  allow_assumptions: boolean;
}

export interface Sheet {
  id: string;
  createdAt: string;
  request: AnalyzeRequest;
  result: Result;
}
