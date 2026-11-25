import { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup } from 'pdf-lib';
import {
  PlanAnswers,
  Reflection,
  FocusSuggestion,
  AssumptionSuggestion,
  Roadmap,
  ParsedPdf,
} from './types';
import {
  STAGE_OPTIONS,
  WIN_OPTIONS,
  STRUGGLE_OPTIONS,
  SURPRISE_OPTIONS,
  FUEL_OPTIONS,
  HOURS_OPTIONS,
  METRIC_MENU,
} from './constants';

// ==========================================
// YLS3 ENGINE
// Everything here is plain rules (no AI), so it is instant and never fails.
// Functions marked PROTOTYPE stand in for the live Gemini calls.
// ==========================================

const labelOf = (options: { value: string; label: string }[], value: string) =>
  options.find((o) => o.value === value)?.label || value;

const lowerFirst = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const shorten = (text: string, maxWords = 14) => {
  const words = text.trim().replace(/\s+/g, ' ').split(' ');
  if (words.length <= maxWords) return text.trim().replace(/[.!?]+$/, '');
  return words.slice(0, maxWords).join(' ').replace(/[,.;:!?]+$/, '') + '…';
};

// ---------- COMPLETENESS CHECK (the gentle nudge) ----------

const VAGUE_PATTERNS = [
  /^(idk|i don'?t know|not sure|n\/?a|none|nothing|stuff|things|everything|grow|growth|more)$/i,
  /\b(stuff|things|etc|everything)\b/i,
];

export type NudgeResult = { needsNudge: boolean; hint: string };

/**
 * Flags answers that are empty, very short or vague. Never blocks —
 * the screen shows one gentle nudge with a "Continue anyway" option.
 */
export function checkCompleteness(text: string, hint: string, minWords = 6): NudgeResult {
  const trimmed = text.trim();
  if (!trimmed) return { needsNudge: true, hint };
  const words = trimmed.split(/\s+/).length;
  const vague = VAGUE_PATTERNS.some((p) => p.test(trimmed));
  if (words < minWords || vague) return { needsNudge: true, hint };
  return { needsNudge: false, hint: '' };
}

// ---------- RESPONSIVE COPY (rule-based "level A") ----------

export function strugglesSubtitle(a: PlanAnswers): string {
  if (a.wins.length > 0) {
    const win = lowerFirst(labelOf(WIN_OPTIONS, a.wins[0])).replace(/^i /, 'you ');
    return `Love that ${win}. Now the honest part — where did 2026 push back?`;
  }
  return 'Every year has friction. Naming it is how we plan around it.';
}

export function surpriseSubtitle(a: PlanAnswers): string {
  const time = a.struggles.includes('time');
  const energy = a.struggles.includes('energy');
  if (time || energy) {
    const what = time && energy ? 'time and energy were' : time ? 'time was' : 'energy was';
    return `You mentioned ${what} tight. Plans rarely survive contact with real life — what shifted for you?`;
  }
  return 'Plans rarely survive contact with real life. What shifted for you this year?';
}

export function fuelSubtitle(a: PlanAnswers): string {
  return `Great founders start from what they already have, not what they're missing. What do you have going for you${
    a.industry ? ` in ${a.industry.toLowerCase()}` : ''
  }?`;
}

// ---------- "HERE'S WHAT WE'RE HEARING" ----------

/** PROTOTYPE — section 1 reflection (template-built; the live version can be AI-polished). */
export function reflectAboutYou(a: PlanAnswers): Reflection {
  const stage = labelOf(STAGE_OPTIONS, a.stage).toLowerCase();
  const clarityLine =
    a.clarity === 'clear'
      ? "You've got a plan — we'll help you pressure-test it."
      : a.clarity === 'rough'
      ? "You've got a rough direction — we'll help you sharpen it into one clear bet."
      : "You're still figuring out 2027 — so we'll explore options together rather than assume a plan.";
  return {
    headline: `${a.name || 'You'}, here's what we're hearing so far`,
    points: [
      `You're building: "${shorten(a.building, 16)}"`,
      `You're at the "${stage}" stage, in ${a.industry || 'your industry'}.`,
      clarityLine,
    ],
  };
}

/**
 * PROTOTYPE — section 2 reflection + one personalised follow-up question.
 * Live version: one short AI call (5s timeout) with this function as the fallback.
 */
export function reflectOnYear(a: PlanAnswers): Reflection {
  const wins = a.wins.map((w) => lowerFirst(labelOf(WIN_OPTIONS, w)).replace(/^i /, ''));
  const struggles = a.struggles.map((s) => lowerFirst(labelOf(STRUGGLE_OPTIONS, s)));
  const surprise = lowerFirst(labelOf(SURPRISE_OPTIONS, a.surprise));

  const points: string[] = [];
  if (wins.length) points.push(`What worked: you ${wins.join(' and ')}.`);
  if (a.winsStory.trim()) points.push(`In your words: "${shorten(a.winsStory)}"`);
  if (struggles.length) points.push(`What pushed back: ${struggles.join(' and ')}.`);
  if (a.surprise) points.push(`What turned out differently: ${surprise}.`);

  // One follow-up, aimed at the thinnest or most telling answer.
  let followUpQuestion: string | undefined;
  if (checkCompleteness(a.strugglesStory, '').needsNudge && struggles.length) {
    followUpQuestion = `You picked "${struggles[0]}". If you could change one thing about how that played out, what would it be?`;
  } else if (a.surprise === 'better-than-expected') {
    followUpQuestion = 'Something worked better than expected — what do you think made the difference?';
  } else if (a.surprise === 'customers-wanted') {
    followUpQuestion = 'What did customers actually want instead? That might be your Q1 clue.';
  } else if (a.struggles.includes('priorities')) {
    followUpQuestion = 'If you could only have kept one of those priorities, which would it have been?';
  } else {
    followUpQuestion = 'Looking back, what would you tell yourself on 1st January 2026?';
  }

  return {
    headline: 'Your 2026, played back',
    points,
    followUpQuestion,
  };
}

// ---------- SUGGEST → CHOOSE → REFINE ----------

const FOCUS_LIBRARY: Record<string, FocusSuggestion[]> = {
  idea: [
    { id: 'validate', emoji: '🗣️', title: 'Prove the problem is real', why: 'Have 15 honest conversations with people who have the problem before building more.' },
    { id: 'tiny-version', emoji: '🧪', title: 'Build the smallest test', why: 'Put a one-page or no-code version in front of people and see who bites.' },
    { id: 'one-customer', emoji: '🎯', title: 'Pick one customer group', why: 'Narrow down who it is for so every decision gets easier.' },
  ],
  testing: [
    { id: 'ten-users', emoji: '🙋', title: 'Get it into 10 people’s hands', why: 'Real usage beats more opinions. Watch where people get stuck.' },
    { id: 'one-feature', emoji: '✂️', title: 'Cut it to one core thing', why: 'Find the one part people actually value and drop the rest for now.' },
    { id: 'pay-test', emoji: '💷', title: 'Test if people will pay', why: 'A pre-order, deposit or paid pilot tells you more than any survey.' },
  ],
  built: [
    { id: 'retention', emoji: '🔁', title: 'Learn why people stay or leave', why: 'Talk to your most active and least active users this quarter.' },
    { id: 'first-paying', emoji: '🧾', title: 'Land your first 10 paying customers', why: 'Turn usage into revenue with a small, clear offer.' },
    { id: 'one-channel', emoji: '📣', title: 'Find one channel that works', why: 'Test a few ways to reach people, then double down on one.' },
  ],
  selling: [
    { id: 'repeat', emoji: '🔁', title: 'Grow repeat customers', why: 'Your existing customers are your cheapest growth.' },
    { id: 'systemise', emoji: '⚙️', title: 'Systemise what’s working', why: 'Write down and automate the bits that eat your time each week.' },
    { id: 'capacity', emoji: '🧘', title: 'Grow without burning out', why: 'Set a pace and boundaries you can keep all year.' },
  ],
};

const STRUGGLE_FOCUS: Record<string, FocusSuggestion> = {
  priorities: { id: 'one-priority', emoji: '🎯', title: 'Pick one priority and park the rest', why: 'You said too many priorities held you back. One clear bet for Q1 fixes that.' },
  time: { id: 'rhythm', emoji: '📅', title: 'Build a weekly rhythm that fits around work', why: 'You said time was tight. A small, protected weekly slot beats big bursts.' },
  customers: { id: 'reach', emoji: '📣', title: 'Find one reliable way to reach customers', why: 'You said getting attention was hard. One channel done well is enough for Q1.' },
  energy: { id: 'sustainable', emoji: '🧘', title: 'Make progress without burning out', why: 'You said energy was a struggle. Q1 can be about pace as much as progress.' },
  focus: { id: 'explore', emoji: '🧭', title: 'Run 3 small experiments to find your focus', why: 'You weren’t sure what to focus on. Let small tests decide for you.' },
  alone: { id: 'support', emoji: '🤝', title: 'Find one person to build with', why: 'You said you were doing it alone. A collaborator or accountability partner changes everything.' },
};

/** PROTOTYPE — rule-based suggestions. Live version: generated by AI from their answers. */
export function suggestFocusAreas(a: PlanAnswers): FocusSuggestion[] {
  const base = FOCUS_LIBRARY[a.stage] || FOCUS_LIBRARY.idea;
  const fromStruggle = a.struggles.map((s) => STRUGGLE_FOCUS[s]).filter(Boolean);
  const merged = [...fromStruggle.slice(0, 1), ...base];
  const unique = merged.filter((f, i) => merged.findIndex((x) => x.id === f.id) === i);
  return unique.slice(0, 3);
}

/** PROTOTYPE — assumptions the chosen focus depends on. */
export function suggestAssumptions(a: PlanAnswers, focusTitle: string): AssumptionSuggestion[] {
  const hours = labelOf(HOURS_OPTIONS, a.hours).toLowerCase();
  const list: AssumptionSuggestion[] = [
    {
      id: 'want',
      text: 'The people I’m building for actually want this enough to act',
      testIdea: 'Ask 5 people to commit to something small (a pre-order, a sign-up, a call) — not just say yes.',
    },
    {
      id: 'reach',
      text: 'I can reach the right people without paying a lot',
      testIdea: 'Pick one channel and try to get 10 people to respond in two weeks.',
    },
    {
      id: 'capacity',
      text: `I can really give this ${hours || 'the hours I said'} each week`,
      testIdea: 'Block the time in your calendar for the first two weeks of January and see if it holds.',
    },
  ];
  if (a.stage === 'selling' || a.stage === 'built') {
    list[0] = {
      id: 'repeat',
      text: 'My current customers will come back or refer others',
      testIdea: 'Message 5 recent customers and ask what would make them buy again.',
    };
  }
  if (/pay|paying|revenue|price/i.test(focusTitle)) {
    list[1] = {
      id: 'price',
      text: 'People will pay the price I have in mind',
      testIdea: 'Share your price with 5 potential customers and note who hesitates.',
    };
  }
  return list;
}

// ---------- PITFALL CHECKS (rules, no AI) ----------

export function pitfallChecks(a: PlanAnswers): string[] {
  const flags: string[] = [];
  const ambitious = /\d{2,}|launch|scale|grow|revenue|customers/i.test(a.focusRefined);
  if (a.hours === 'under-5' && ambitious) {
    flags.push(
      "Your hours and your ambition don't match yet. With under 5 hours a week, a smaller first milestone will keep you moving."
    );
  }
  if (a.energy === '1' || a.energy === '2') {
    flags.push(
      'You’re heading into Q1 with low energy. Build in rest on purpose — a plan you can sustain beats one you abandon in February.'
    );
  }
  if (a.struggles.includes('priorities')) {
    flags.push('Too many priorities held you back this year. Guard your one Q1 focus — write down what you are saying no to.');
  }
  if (checkCompleteness(a.focusRefined, '', 6).needsNudge) {
    flags.push('Your Q1 focus could be sharper. Try finishing the sentence "By 31st March, I will have…"');
  }
  if (a.surprise === 'took-longer') {
    flags.push('Things took longer than planned in 2026. Add a buffer of about a third to every Q1 deadline.');
  }
  return flags.slice(0, 2);
}

// ---------- ROADMAP (PROTOTYPE stand-in for the one AI call) ----------

const IF_THEN: Record<string, string> = {
  time: 'If a work week eats my planned session, then I’ll do 20 minutes the next morning instead of skipping the week.',
  priorities: 'If a shiny new idea shows up, then I’ll write it on a "later" list and get back to my Q1 focus.',
  momentum: 'If I go a week without progress, then I’ll message my accountability partner and book one small task.',
  energy: 'If I’m running low, then I’ll do the smallest possible version of the task and call it a win.',
  customers: 'If I don’t hear back from people, then I’ll follow up once and try a different message.',
  alone: 'If I feel stuck on my own, then I’ll share where I’m at with one person from the YLS3 room.',
  money: 'If money gets tight, then I’ll pause spending and focus on the free version of my next step.',
  focus: 'If I’m unsure what to do next, then I’ll go back to my one Q1 metric and pick the task that moves it.',
};

export function buildRoadmap(a: PlanAnswers, focusTitle: string, assumptionTest: string): Roadmap {
  const reflection = reflectOnYear(a);
  const metric = METRIC_MENU[a.stage] || METRIC_MENU.idea;
  const topStruggle = a.struggles[0];
  const focus =
    a.focusRefined.trim() ||
    (a.clarity === 'not-yet' ? `Explore: ${focusTitle.toLowerCase()}` : focusTitle);

  const yearPoints = reflection.points.filter((p) => !p.startsWith('In your words'));
  return {
    heard: [
      `At the "${labelOf(STAGE_OPTIONS, a.stage).toLowerCase()}" stage: ${shorten(a.building, 18)}.`,
      ...yearPoints.slice(0, 3),
    ],
    focus,
    assumption: a.assumptionText.trim() || 'The people I’m building for want this enough to act',
    testThisJanuary: assumptionTest,
    metric,
    watchOuts: pitfallChecks(a),
    firstStep: {
      action:
        a.stage === 'idea' || a.stage === 'testing'
          ? 'List 10 people who have the problem and message 3 of them before Sunday.'
          : 'Message 5 customers or users and ask one question: what nearly stopped you?',
      timeEstimate: '~30 mins',
    },
    ifThen: IF_THEN[topStruggle] || IF_THEN.momentum,
    checkInDate: a.checkIn ? 'Monday 4th January 2027' : undefined,
    isFallback: true,
  };
}

// ---------- PDF ROUTE ----------

/** Form-field names in the fillable template. They match PlanAnswers keys. */
export const PDF_FIELD_MAP: Record<string, keyof PlanAnswers> = {
  name: 'name',
  building: 'building',
  stage: 'stage',
  industry: 'industry',
  clarity: 'clarity',
  winsStory: 'winsStory',
  strugglesStory: 'strugglesStory',
  surpriseStory: 'surpriseStory',
  energy: 'energy',
  hours: 'hours',
  focusRefined: 'focusRefined',
  assumptionText: 'assumptionText',
};

/** Fields the roadmap needs. Anything missing goes to the confirm screen to fill in. */
export const PDF_REQUIRED_FIELDS: (keyof PlanAnswers)[] = [
  'name',
  'building',
  'stage',
  'industry',
  'winsStory',
  'strugglesStory',
  'surpriseStory',
  'focusRefined',
  'assumptionText',
];

/**
 * Reads named form fields from a fillable PDF. This is exact — no AI needed.
 * If the PDF has no matching fields (e.g. exported from Word), the live version
 * falls back to AI text-matching; the prototype shows sample answers instead.
 */
export async function parsePdf(file: File): Promise<ParsedPdf> {
  try {
    const bytes = await file.arrayBuffer();
    const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const fields = pdf.getForm().getFields();
    const answers: Partial<PlanAnswers> = {};
    const checked: Record<string, string[]> = {};

    for (const field of fields) {
      const name = field.getName();
      // Checkbox groups are named like "wins.shipped" or "struggles.time"
      if (field instanceof PDFCheckBox) {
        const [group, value] = name.split('.');
        if (value && field.isChecked()) (checked[group] ||= []).push(value);
        continue;
      }
      const key = PDF_FIELD_MAP[name];
      if (!key) continue;
      let value = '';
      if (field instanceof PDFTextField) value = field.getText() || '';
      else if (field instanceof PDFDropdown) value = field.getSelected()[0] || '';
      else if (field instanceof PDFRadioGroup) value = field.getSelected() || '';
      if (value.trim()) (answers as Record<string, unknown>)[key] = value.trim();
    }
    if (checked.wins) answers.wins = checked.wins;
    if (checked.struggles) answers.struggles = checked.struggles;
    if (checked.fuel) answers.fuel = checked.fuel;

    const found = Object.keys(answers) as (keyof PlanAnswers)[];
    if (found.length === 0) return sampleParsedPdf();
    return {
      answers,
      found,
      missing: PDF_REQUIRED_FIELDS.filter((f) => !found.includes(f)),
      method: 'form-fields',
    };
  } catch {
    return sampleParsedPdf();
  }
}

/** PROTOTYPE — sample answers so the confirm screen can be seen without a filled template. */
export function sampleParsedPdf(): ParsedPdf {
  const answers: Partial<PlanAnswers> = {
    name: 'Ama',
    building: 'A skincare brand for people with eczema-prone skin, starting with a gentle body balm',
    stage: 'built',
    industry: 'Health and Wellness',
    clarity: 'rough',
    wins: ['shipped', 'audience'],
    winsStory: 'Launched the first batch in June and it sold out in 3 weeks, mostly through TikTok',
    struggles: ['time', 'priorities'],
    strugglesStory: 'Working full time meant I kept jumping between content, packaging and stockists',
    surprise: 'took-longer',
    surpriseStory: '',
    energy: '3',
    hours: '5-10',
    focusRefined: 'Get into 3 independent stockists in London by end of March',
    assumptionText: '',
  };
  const found = Object.keys(answers).filter((k) => {
    const v = (answers as Record<string, unknown>)[k];
    return Array.isArray(v) ? v.length > 0 : Boolean(v);
  }) as (keyof PlanAnswers)[];
  return {
    answers,
    found,
    missing: PDF_REQUIRED_FIELDS.filter((f) => !found.includes(f)),
    method: 'sample',
  };
}

export const FIELD_LABELS: Partial<Record<keyof PlanAnswers, string>> = {
  name: 'Your name',
  building: "What you're building",
  stage: 'Stage',
  industry: 'Industry',
  clarity: 'How clear 2027 feels',
  winsStory: 'What worked in 2026',
  strugglesStory: 'Where you struggled',
  surpriseStory: 'What turned out differently',
  energy: 'Energy (1-5)',
  hours: 'Hours a week for Q1',
  focusRefined: 'Your Q1 focus',
  assumptionText: 'What has to be true for it to work',
};

export const displayValue = (key: keyof PlanAnswers, value: unknown): string => {
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value !== 'string') return '';
  if (key === 'stage') return labelOf(STAGE_OPTIONS, value);
  if (key === 'hours') return labelOf(HOURS_OPTIONS, value);
  return value;
};

export { labelOf, FUEL_OPTIONS };
