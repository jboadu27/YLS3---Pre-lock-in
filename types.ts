// ==========================================
// YLS3 "PRE-LOCK IN" — DATA MODEL
// One answer record is shared by the in-app route (Route A) and the
// PDF upload route (Route B). Every question has a stable ID so the
// fillable PDF template can use the same names for its form fields.
// ==========================================

export enum Screen {
  Welcome = 0,
  Name = 1,
  Route = 2,
  // Route B (PDF)
  PdfUpload = 3,
  PdfConfirm = 4,
  // Route A — 1 · About you
  Building = 5,
  Industry = 6,
  Clarity = 7,
  Reflect1 = 8,
  // 2 · Look back on 2026
  Wins = 9,
  Struggles = 10,
  Surprise = 11,
  Reflect2 = 12,
  // 3 · Your fuel
  Fuel = 13,
  Capacity = 14,
  // 4 · Look ahead to Q1
  Focus = 15,
  Assumption = 16,
  // Wrap-up
  Review = 17,
  Roadmap = 18,
  Email = 19,
}

export type RouteChoice = 'app' | 'pdf';

export interface Option {
  value: string;
  label: string;
  description?: string;
  emoji?: string;
  insight?: string;
}

/** The single answer record. Field names = PDF form-field names. */
export interface PlanAnswers {
  route: RouteChoice | null;
  name: string;

  // 1 · About you
  building: string; // typed #1
  stage: string;
  industry: string;
  clarity: string;

  // 2 · Look back on 2026
  wins: string[];
  winsStory: string; // typed #2
  struggles: string[];
  strugglesStory: string; // typed #3
  surprise: string;
  surpriseStory: string; // typed #4
  followUpAnswer: string; // optional answer to the one follow-up question

  // 3 · Your fuel
  fuel: string[];
  energy: string;
  hours: string;

  // 4 · Look ahead to Q1
  focusChoice: string; // id of a suggested focus, or 'own'
  focusRefined: string; // typed #5
  assumptionChoice: string; // id of a suggested assumption, or 'own'
  assumptionText: string; // typed #6

  // Wrap-up
  checkIn: boolean;
  email: string;
}

export const EMPTY_ANSWERS: PlanAnswers = {
  route: null,
  name: '',
  building: '',
  stage: '',
  industry: '',
  clarity: '',
  wins: [],
  winsStory: '',
  struggles: [],
  strugglesStory: '',
  surprise: '',
  surpriseStory: '',
  followUpAnswer: '',
  fuel: [],
  energy: '',
  hours: '',
  focusChoice: '',
  focusRefined: '',
  assumptionChoice: '',
  assumptionText: '',
  checkIn: true,
  email: '',
};

/** A suggested Q1 focus area (suggest → choose → refine). */
export interface FocusSuggestion {
  id: string;
  emoji: string;
  title: string;
  why: string;
}

/** A suggested assumption the Q1 focus depends on. */
export interface AssumptionSuggestion {
  id: string;
  text: string;
  testIdea: string;
}

/** "Here's what we're hearing" card content. */
export interface Reflection {
  headline: string;
  points: string[];
  followUpQuestion?: string;
}

export interface MetricPair {
  metric: string;
  counter: string;
  why: string;
}

/** The Q1 roadmap output. The live version is returned by one AI call as JSON in this shape. */
export interface Roadmap {
  heard: string[];
  focus: string;
  assumption: string;
  testThisJanuary: string;
  metric: MetricPair;
  watchOuts: string[];
  firstStep: { action: string; timeEstimate: string };
  ifThen: string;
  checkInDate?: string;
  isFallback: boolean;
}

/** Result of parsing an uploaded PDF. */
export interface ParsedPdf {
  answers: Partial<PlanAnswers>;
  /** Field IDs we found an answer for. */
  found: (keyof PlanAnswers)[];
  /** Field IDs that were empty or couldn't be placed. */
  missing: (keyof PlanAnswers)[];
  method: 'form-fields' | 'text-match' | 'sample';
}
