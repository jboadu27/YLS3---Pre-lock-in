import { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup } from 'pdf-lib';
import {
  PlanAnswers,
  Reflection,
  FocusSuggestion,
  Analysis,
  AssumptionSuggestion,
  Roadmap,
  ParsedPdf,
  YearPlan,
  YearItem,
  Realness,
} from './types';
import {
  STAGE_OPTIONS,
  WIN_OPTIONS,
  STRUGGLE_OPTIONS,
  SURPRISE_OPTIONS,
  FUEL_OPTIONS,
  HOURS_OPTIONS,
  METRIC_MENU,
  LIST_OPTIONS,
  OWN_ITEM,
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
  return {
    headline: `${a.name || 'You'}, here's what we're hearing so far`,
    points: [
      `You're building: "${shorten(a.building, 16)}"`,
      `You're at the "${stage}" stage, in ${a.industry || 'your industry'}.`,
      "Before planning anything, let's look back honestly at your 2026.",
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

// ---------- READING BETWEEN THE LINES (analysis) ----------
// PROTOTYPE: rule-based stand-in for AI call 1. It connects answers across
// sections (win → strength → opportunity; struggle → what could hold you back),
// which is exactly what the live prompt (ANALYSIS_PROMPT) asks Gemini to do.

type Opp = Omit<FocusSuggestion, 'id' | 'basedOn'>;

const WIN_PHRASE: Record<string, string> = {
  shipped: 'getting something out into the world',
  customers: 'winning your first customers',
  audience: 'building an audience',
  network: 'the relationships you built',
  skill: 'a new skill you picked up',
  consistency: 'refusing to stop when it got hard',
};

const EDGE: Record<string, string> = {
  shipped: 'you finish and ship',
  customers: 'people say yes to you',
  audience: 'audience-led growth',
  network: 'opening doors through people',
  skill: 'you learn fast',
  consistency: 'staying power',
};

const STRUGGLE_PHRASE: Record<string, string> = {
  priorities: 'too many priorities at once',
  time: 'not enough time alongside everything else',
  momentum: 'momentum that came and went',
  focus: 'not knowing what to focus on',
  customers: 'getting the right people to notice',
  money: 'money',
  alone: 'doing it all on your own',
  energy: 'running low on energy',
};

const SURPRISE_CLAUSE: Record<string, string> = {
  'customers-wanted': 'customers wanted something different from what you planned',
  'took-longer': 'things took longer than you planned',
  'cost-more': 'it cost more than you expected',
  'less-capacity': 'you had less time and energy than you hoped',
  'better-than-expected': 'something worked better than you expected',
  people: 'other people shifted your plans',
};

const WIN_STRENGTH: Record<string, { title: string; evidence: string }> = {
  shipped: { title: 'You finish things', evidence: 'You shipped or launched something this year. Many founders never get that far.' },
  customers: { title: 'People already say yes to you', evidence: 'You won your first customers or users in 2026 — real proof, not a guess.' },
  audience: { title: 'You can get attention', evidence: 'You grew an audience this year, which most early founders struggle with.' },
  network: { title: 'You build relationships', evidence: 'You built a strong network in 2026 — a shortcut to customers, partners and advice.' },
  skill: { title: 'You learn fast', evidence: 'You picked up a skill that changed how you build.' },
  consistency: { title: 'Staying power', evidence: 'You kept going through a tough year. That matters more than any plan.' },
};

const FUEL_STRENGTH: Record<string, { title: string; evidence: string }> = {
  industry: { title: 'You know your space', evidence: 'Your industry experience means you can spot what others miss.' },
  skills: { title: 'You can build it yourself', evidence: 'Your hands-on skills mean you don’t have to wait on anyone to move.' },
  audience: { title: 'A ready audience', evidence: 'You have people already following what you do.' },
  customers: { title: 'Existing customers', evidence: 'You have people already buying or using it — your best source of insight.' },
  network: { title: 'People to call on', evidence: 'You have friends, mentors and peers who can open doors.' },
  team: { title: 'You’re not building alone', evidence: 'Having a collaborator makes hard quarters much easier.' },
  savings: { title: 'Some runway', evidence: 'Having a budget gives you room to test things properly.' },
};

const early = (stage: string) => stage === 'idea' || stage === 'testing' || !stage;

/** Opportunities that grow out of a strength, by stage. */
const STRENGTH_OPP: Record<string, { early: Opp; later: Opp; basedOn: string }> = {
  audience: {
    basedOn: 'your audience',
    early: { emoji: '📣', title: 'Use your audience to test demand', why: 'You’ve shown you can get attention. Pointing it at a simple waitlist or pre-order is the fastest proof people want this.', byMarch: 'A waitlist or first pre-orders from people who found you through your content.' },
    later: { emoji: '📈', title: 'Turn your audience into sales proof', why: 'Your content already sells. That proof can open doors to partners, stockists or bigger customers.', byMarch: 'Your sales story turned into a one-page pitch and used to land 2-3 new partners.' },
  },
  shipped: {
    basedOn: 'shipping in 2026',
    early: { emoji: '🧪', title: 'Ship a small paid test', why: 'You’ve proven you can launch. A small paid version tells you more than any amount of feedback.', byMarch: 'A paid pilot or pre-sale with at least 5 people.' },
    later: { emoji: '🛠️', title: 'Ship the one thing customers keep asking for', why: 'You know how to launch. Now let customer requests decide what goes out next.', byMarch: 'One improvement live that your customers asked for, and their reaction measured.' },
  },
  customers: {
    basedOn: 'your first customers',
    early: { emoji: '🗣️', title: 'Learn everything from your first users', why: 'Your first users are your best teachers. Their words will shape what you build and how you sell.', byMarch: '10 conversations with users and a clear list of what to change.' },
    later: { emoji: '🔁', title: 'Grow repeat customers', why: 'People already buy from you. Getting them to come back is your cheapest growth.', byMarch: 'A simple way to bring customers back, and your repeat rate going up.' },
  },
  network: {
    basedOn: 'your network',
    early: { emoji: '🤝', title: 'Open doors through people you know', why: 'Warm introductions beat cold outreach. Your network is a shortcut to your first customers.', byMarch: '5 warm introductions to potential customers, partners or mentors.' },
    later: { emoji: '🤝', title: 'Grow through partnerships', why: 'Your relationships can become distribution — people who already reach your customers.', byMarch: 'One partnership live that brings you new customers each month.' },
  },
  industry: {
    basedOn: 'your industry experience',
    early: { emoji: '🏢', title: 'Use your inside knowledge as your edge', why: 'You know how this space works. Lean on that to find the gap others can’t see.', byMarch: 'A clear positioning that explains why you, not a generic competitor.' },
    later: { emoji: '🏢', title: 'Become the go-to name in your niche', why: 'Your experience makes you credible. Sharing what you know builds trust that sells.', byMarch: 'A regular piece of expert content and inbound interest from it.' },
  },
  skills: {
    basedOn: 'your skills',
    early: { emoji: '⚡', title: 'Build the first version yourself, fast', why: 'You don’t need to wait on anyone. Use your skills to get something real in front of people quickly.', byMarch: 'A working first version tested with real people.' },
    later: { emoji: '⚙️', title: 'Systemise what’s working', why: 'You can build. Automating the repetitive parts frees you to focus on growth.', byMarch: 'Your weekly admin cut down, and that time moved to selling.' },
  },
  consistency: {
    basedOn: 'your staying power',
    early: { emoji: '📅', title: 'Turn persistence into a weekly rhythm', why: 'You don’t give up. A steady weekly rhythm turns that into visible progress.', byMarch: '12 weeks of protected build time, with a weekly check-in.' },
    later: { emoji: '📅', title: 'Build a rhythm that lasts all year', why: 'You’ve got staying power. A sustainable pace means you keep it without burning out.', byMarch: 'A weekly routine you’ve kept for 12 weeks.' },
  },
  skill: {
    basedOn: 'your new skill',
    early: { emoji: '🧠', title: 'Put your new skill to work', why: 'You picked up something that changed how you build. Q1 is the time to use it on the core of your idea.', byMarch: 'Your new skill applied to one key part of the product or business.' },
    later: { emoji: '🧠', title: 'Put your new skill to work', why: 'You picked up something that changed how you build. Use it where it moves revenue most.', byMarch: 'Your new skill applied to the part of the business that drives sales.' },
  },
};

const STAGE_OPP: Record<string, Opp[]> = {
  idea: [
    { emoji: '🗣️', title: 'Prove the problem is real', why: 'Before building more, make sure people feel the problem enough to act.', byMarch: '15 honest conversations with people who have the problem.' },
    { emoji: '🎯', title: 'Pick one customer group', why: 'Narrowing down who it’s for makes every other decision easier.', byMarch: 'One clear customer group and 3 places to reach them.' },
  ],
  testing: [
    { emoji: '🙋', title: 'Get it into 10 people’s hands', why: 'Real usage beats more opinions. Watch where people get stuck.', byMarch: '10 people using your test, and notes on where they got stuck.' },
    { emoji: '💷', title: 'Test if people will pay', why: 'A pre-order or paid pilot tells you more than any survey.', byMarch: 'At least 5 people who’ve paid or committed.' },
  ],
  built: [
    { emoji: '🧾', title: 'Land your first 10 paying customers', why: 'Turn usage into revenue with a small, clear offer.', byMarch: '10 paying customers.' },
    { emoji: '📣', title: 'Find one channel that works', why: 'Test a few ways to reach people, then double down on one.', byMarch: 'One channel bringing you customers every week.' },
  ],
  selling: [
    { emoji: '🔁', title: 'Grow repeat customers', why: 'Your existing customers are your cheapest growth.', byMarch: 'Your repeat rate measured and going up.' },
    { emoji: '⚙️', title: 'Systemise what’s working', why: 'Write down and automate the bits that eat your time each week.', byMarch: 'Your weekly admin cut down, and that time moved to growth.' },
  ],
};

const STRUGGLE_OPP: Record<string, Opp & { basedOn: string }> = {
  priorities: { basedOn: 'too many priorities', emoji: '🎯', title: 'Pick one priority and park the rest', why: 'Too many priorities held you back. One clear bet for Q1 fixes that.', byMarch: 'One focus delivered, and a written "not now" list you stuck to.' },
  time: { basedOn: 'limited time', emoji: '⏰', title: 'Build a weekly rhythm around work', why: 'Time was tight. A small, protected weekly slot beats big bursts.', byMarch: 'The same 2-3 slots every week, kept for 12 weeks.' },
  customers: { basedOn: 'getting noticed', emoji: '📣', title: 'Find one reliable way to reach customers', why: 'Getting attention was hard. One channel done well is enough for Q1.', byMarch: 'One channel that brings you new people every week.' },
  energy: { basedOn: 'low energy', emoji: '🧘', title: 'Make progress without burning out', why: 'Energy was a struggle. Q1 can be about pace as much as progress.', byMarch: 'Steady weekly progress with rest built in.' },
  focus: { basedOn: 'unclear focus', emoji: '🧭', title: 'Run 3 small experiments to find your focus', why: 'You weren’t sure what to focus on. Let small tests decide for you.', byMarch: '3 small experiments run and one direction chosen.' },
  alone: { basedOn: 'doing it alone', emoji: '👯', title: 'Find one person to build with', why: 'Doing it alone was hard. A collaborator or accountability partner changes everything.', byMarch: 'One person you check in with every week.' },
  momentum: { basedOn: 'stop-start momentum', emoji: '📅', title: 'Keep momentum with small weekly wins', why: 'Momentum came and went. Small weekly targets keep you moving.', byMarch: 'A small win logged every week for 12 weeks.' },
  money: { basedOn: 'money', emoji: '💷', title: 'Find the free version of your next step', why: 'Money was tight. Most Q1 progress can come from time and people, not spend.', byMarch: 'Your next milestone hit without new spending.' },
};

const HOLD_BACK: Record<string, (a: PlanAnswers) => string> = {
  priorities: () => 'Spreading yourself too thin. Too many priorities held you back this year, so saying no will matter as much as saying yes.',
  time: (a) =>
    `Time. Building alongside work means your plan has to fit ${a.hours ? labelOf(HOURS_OPTIONS, a.hours).toLowerCase() : 'the hours you really have'} a week, not the week you wish you had.`,
  momentum: () => 'Stop-start momentum. Small weekly habits will carry you further than big bursts.',
  focus: () => 'Uncertainty about direction. That’s normal at your stage — small experiments will settle it faster than more thinking.',
  customers: () => 'Reaching people. Your work can be ready before your audience is, and that needs its own plan.',
  money: () => 'Money. Plans that rely on spending will stall, so look for the self-funded version first.',
  alone: () => 'Doing it alone. Without someone to check in with, it’s easy to drift.',
  energy: () => 'Energy. If you keep running on empty, progress will stall, so build rest into the plan.',
};

// ---------- THE 2027 LIST: clarity and order ----------

const REAL_SCORE: Record<Realness, number> = { started: 3, wanted: 2, new: 1 };

interface ListEntry {
  key: string;
  label: string;
  real: Realness;
  weight: number;
  steady: boolean;
  focusTitle: string;
  byMarch: string;
  orderWhy: string;
  firstStep: string;
}

/** Their 2027 list as entries, most committed and most load-bearing first. */
export function listEntries(a: PlanAnswers): ListEntry[] {
  const entries: ListEntry[] = [];
  Object.entries(a.list || {}).forEach(([key, real]) => {
    const opt = LIST_OPTIONS.find((o) => o.value === key);
    if (opt) {
      entries.push({ key, label: opt.label, real, weight: opt.weight, steady: !!opt.steady, focusTitle: opt.focusTitle, byMarch: opt.byMarch, orderWhy: opt.orderWhy, firstStep: opt.firstStep });
    } else if (key === 'own1' || key === 'own2') {
      const name = (key === 'own1' ? a.listOwnName1 : a.listOwnName2).trim();
      if (!name) return;
      entries.push({
        key, label: name, real, weight: OWN_ITEM.weight, steady: false,
        focusTitle: `Make real progress on ${lowerFirst(name)}`,
        byMarch: `A clear, finished first step on ${lowerFirst(name)}.`,
        orderWhy: OWN_ITEM.orderWhy, firstStep: OWN_ITEM.firstStep,
      });
    }
  });
  const stageBoost = (e: ListEntry) => (e.key === 'revenue' && (a.stage === 'built' || a.stage === 'selling') ? 2 : 0) + (e.key === 'product' && (a.stage === 'idea' || a.stage === 'testing') ? 1 : 0);
  return entries.sort((x, y) => REAL_SCORE[y.real] * 10 + y.weight + stageBoost(y) - (REAL_SCORE[x.real] * 10 + x.weight + stageBoost(x)));
}

/** Clarity is read from the list instead of asked. */
export function deriveClarity(a: PlanAnswers): string {
  const entries = listEntries(a);
  if (a.listNotSure || entries.length === 0) return 'not-yet';
  const committed = entries.filter((e) => e.real !== 'new').length;
  return committed >= 2 ? 'clear' : 'rough';
}

/** "Your 2027 in pencil": grow one thing in Q1, keep the steady ones ticking over, order the rest. */
export function buildYearPlan(a: PlanAnswers): YearPlan | null {
  const entries = listEntries(a);
  if (entries.length === 0) return null;
  const item = (e: ListEntry, why?: string): YearItem => ({ key: e.key, label: e.label, why: why || e.orderWhy });
  const plan: YearPlan = { grow: null, keep: [], q2: null, q3: null, background: [], later: [] };
  const committed = entries.filter((e) => e.real !== 'new');
  const growEntry = (committed.find((e) => e.key !== 'team') || entries[0]);
  plan.grow = item(growEntry, `Grow this first. ${growEntry.orderWhy}`);
  const rest = entries.filter((e) => e !== growEntry);
  const lowHours = a.hours === 'under-5';
  rest.forEach((e) => {
    if (e.key === 'team') plan.background.push(item(e));
    else if (e.real === 'new') plan.later.push(item(e, 'A new idea: test it cheaply before it takes a whole quarter.'));
    else if (e.steady && e.real === 'started' && plan.keep.length < (lowHours ? 1 : 2)) plan.keep.push(item(e, 'Keep it ticking over at a lower effort while Q1 goes to your main focus.'));
    else if (!plan.q2) plan.q2 = item(e);
    else if (!plan.q3) plan.q3 = item(e);
    else plan.later.push(item(e));
  });
  return plan;
}

const shortLine = (text: string, words = 14) => (text.trim() ? shorten(text, words) : '');

const strengthKeys = (a: PlanAnswers) => {
  const keys = [...a.wins, ...a.fuel.filter((f) => !a.wins.includes(f))];
  return keys.filter((k) => WIN_STRENGTH[k] || FUEL_STRENGTH[k]);
};

export function buildAnalysis(a: PlanAnswers): Analysis {
  const wins = a.wins.map((w) => WIN_PHRASE[w]).filter(Boolean);
  const struggles = a.struggles.map((s) => STRUGGLE_PHRASE[s]).filter(Boolean);
  const join = (arr: string[]) => (arr.length > 1 ? `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}` : arr[0] || '');

  // 1 · What we noticed — connects answers across sections
  const sentences: string[] = [];
  if (wins.length) {
    sentences.push(
      `Your progress in 2026 came from ${join(wins)}${a.winsStory.trim() ? ` ("${shorten(a.winsStory, 10)}")` : ''}.`
    );
  }
  if (struggles.length || a.surprise) {
    const parts = [struggles.length ? join(struggles) : '', a.surprise ? SURPRISE_CLAUSE[a.surprise] : ''].filter(Boolean);
    sentences.push(`What held you back was ${parts.join(', and ')}.`);
  }
  const spread = a.struggles.includes('priorities') || a.struggles.includes('time') || a.struggles.includes('momentum');
  if (spread && wins.length) {
    sentences.push(
      `The pattern we see: you move fastest when your energy goes into one thing — ${wins[0]} — and stall when it’s spread across everything else.`
    );
  } else if (a.surprise === 'better-than-expected') {
    sentences.push('The thing that surprised you might be your biggest clue. That’s often where the real opportunity is hiding.');
  } else if (a.surprise === 'customers-wanted') {
    sentences.push('That gap between what you planned and what customers wanted is valuable — it’s a head start on what to build next.');
  } else if (a.struggles.includes('customers')) {
    sentences.push('You’ve built something real. The next unlock is a reliable way for the right people to find it.');
  } else {
    sentences.push('Q1 is a chance to do more of what worked, and protect yourself from what didn’t.');
  }
  const entries = listEntries(a);
  const started = entries.filter((e) => e.real === 'started');
  if (started.length >= 3) {
    sentences.push(`You've already started ${started.length} things on your 2027 list. You don't need more goals; you need an order.`);
  } else if (entries.length === 0 || a.listNotSure) {
    sentences.push("2027 isn't clear yet, and that's fine. Q1 can be about finding out what's worth going all-in on.");
  }

  // 2 · Strengths — each tied to evidence from their answers
  const keys = strengthKeys(a);
  const strengths = keys.slice(0, 3).map((k) => {
    const base = WIN_STRENGTH[k] || FUEL_STRENGTH[k];
    return { title: base.title, evidence: base.evidence };
  });

  // 3 · Opportunities — each grows out of a strength, then stage defaults
  const stageKey = early(a.stage) ? 'early' : 'later';
  const opportunities: FocusSuggestion[] = [];
  keys.forEach((k) => {
    const o = STRENGTH_OPP[k];
    if (o && opportunities.length < 3 && !opportunities.some((x) => x.title === o[stageKey].title)) {
      opportunities.push({ id: `opp-${k}`, basedOn: o.basedOn, ...o[stageKey] });
    }
  });
  (STAGE_OPP[a.stage] || STAGE_OPP.idea).forEach((o, i) => {
    if (opportunities.length < 3 && !opportunities.some((x) => x.title === o.title)) {
      opportunities.push({ id: `stage-${i}`, basedOn: 'your stage', ...o });
    }
  });

  // 4 · What could hold you back — from struggles and capacity
  const holdBack = a.struggles.map((s) => HOLD_BACK[s]?.(a)).filter(Boolean) as string[];
  if ((a.energy === '1' || a.energy === '2') && !a.struggles.includes('energy')) holdBack.push(HOLD_BACK.energy(a));
  if (started.length >= 4) {
    holdBack.unshift(`Spreading yourself across ${started.length} things at once. Pick one to grow and let the rest tick over.`);
  }
  if (holdBack.length === 0 && a.surprise === 'took-longer') {
    holdBack.push('Optimistic timelines. Things took longer than planned in 2026, so give every Q1 deadline a buffer.');
  }

  const worked = shortLine(a.winsStory) || (a.wins.length ? `You ${a.wins.map((w) => WIN_PHRASE[w]).filter(Boolean).join(' and ')}.` : '');
  const pushedBack = shortLine(a.strugglesStory) || (struggles.length ? `${join(struggles).replace(/^./, (c) => c.toUpperCase())}.` : '');
  const differently = shortLine(a.surpriseStory) || (a.surprise ? `${SURPRISE_CLAUSE[a.surprise].replace(/^./, (c) => c.toUpperCase())}.` : '');

  return {
    threeLines: { worked, pushedBack, differently },
    year: buildYearPlan(a),
    noticed: sentences.join(' '),
    edge: EDGE[a.wins[0]] || (keys[0] ? (FUEL_STRENGTH[keys[0]]?.title || '').toLowerCase() : '') || 'what you already have',
    strengths,
    opportunities,
    holdBack: holdBack.slice(0, 2),
    isFallback: true,
  };
}

/** Q1 focus pills: the analysis opportunities, plus one that tackles their biggest struggle. */
export function suggestFocusAreas(a: PlanAnswers, analysis: Analysis | null): FocusSuggestion[] {
  const pills: FocusSuggestion[] = [];
  // PDF users: their own written focus is the first option
  if (a.route === 'pdf' && a.focusRefined.trim()) {
    pills.push({ id: 'template', emoji: '📄', title: 'Your focus (from your template)', why: `"${shorten(a.focusRefined, 20)}"`, byMarch: 'Keep your own wording, or switch after seeing why the others fit.', basedOn: 'your template' });
  }
  // Clear or rough: pills come from their own 2027 list, most committed first
  const entries = listEntries(a).filter((e) => e.key !== 'team' || e.real !== 'new');
  if (entries.length && !a.listNotSure) {
    const realWord: Record<Realness, string> = { started: "You've already started this", wanted: "You've wanted this for a while", new: 'This is a new idea' };
    const strength = (analysis || buildAnalysis(a)).strengths[0]?.title.toLowerCase();
    entries.slice(0, 3).forEach((e) => {
      pills.push({
        id: `list-${e.key}`, emoji: LIST_OPTIONS.find((o) => o.value === e.key)?.emoji || OWN_ITEM.emoji,
        title: e.focusTitle,
        why: `${realWord[e.real]}${strength ? `, and "${strength}" gives you a head start` : ''}. ${e.orderWhy}`,
        byMarch: e.byMarch, basedOn: `your 2027 list (${e.real === 'started' ? 'already started' : e.real === 'wanted' ? 'wanted for a while' : 'new idea'})`,
      });
    });
    return pills.slice(0, 4);
  }
  // Not sure yet: experiments built from strengths and what worked
  const opps = (analysis || buildAnalysis(a)).opportunities.slice(0, 3);
  pills.push(...opps);
  return pills.slice(0, 4);
}

/** (Previous strengths-only version, kept for the not-sure route.) */
export function suggestFromStrengths(a: PlanAnswers, analysis: Analysis | null): FocusSuggestion[] {
  const opps = (analysis || buildAnalysis(a)).opportunities.slice(0, 3);
  const fix = a.struggles.map((s) => STRUGGLE_OPP[s]).find(Boolean);
  if (fix && !opps.some((o) => o.title === fix.title)) opps.push({ id: 'fix', ...fix });
  return opps;
}

/** Few-word paraphrase for context chips (live version: AI summary). */
export function shortFocus(text: string): string {
  const cleaned = text
    .trim()
    .replace(/^(by (the )?(end of )?march[, ]*)?(i will have|i'll have|i will|to)\s+/i, '')
    .replace(/\s+by (the )?end of march.*$/i, '')
    .replace(/[.!]+$/, '');
  return shorten(cleaned.charAt(0).toUpperCase() + cleaned.slice(1), 7);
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

/** A quick way to check their own assumption early (live version: written by the AI from their words). */
export function checkItEarly(assumption: string, fallback: string): string {
  const t = assumption.toLowerCase();
  if (/come back|return|retain|keep using|repeat/.test(t)) return 'Get 10 people using it in January and note who comes back a second time without a reminder.';
  if (/pay|price|buy|spend|afford/.test(t)) return 'Share your price with 5 people who fit your audience and see who commits, not just who says yes.';
  if (/reach|find|attention|notice|audience|followers/.test(t)) return 'Pick one channel and try to get 10 of the right people to respond within two weeks.';
  if (/time|hours|capacity|energy|evenings|weekend/.test(t)) return 'Block your planned hours for the first two weeks of January and see if they actually hold.';
  if (/partner|stockist|brand|retailer|collab/.test(t)) return 'Approach 5 potential partners with your proof and note what each one asks for.';
  if (/want|need|problem|care|interest/.test(t)) return 'Ask 5 people to commit to something small (a sign-up, a pre-order, a call), not just say yes.';
  return fallback || 'Talk to 5 people this depends on and ask them directly whether it holds.';
}

/** First step for the week, matched to the focus they picked. */
export function firstStepFor(a: PlanAnswers): string {
  const key = a.focusChoice.startsWith('list-') ? a.focusChoice.slice(5) : '';
  const entry = key ? listEntries(a).find((e) => e.key === key) : undefined;
  if (entry) return entry.firstStep;
  return a.stage === 'idea' || a.stage === 'testing'
    ? 'List 10 people who have the problem and message 3 of them before Sunday.'
    : 'Message 5 customers or users and ask one question: what nearly stopped you?';
}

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
    testThisJanuary: checkItEarly(a.assumptionText, assumptionTest),
    metric,
    watchOuts: pitfallChecks(a),
    firstStep: {
      action: firstStepFor(a),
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
  surprise: 'surprise',
  listOwnName1: 'listOwnName1',
  listOwnName2: 'listOwnName2',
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

    const list: Record<string, Realness> = {};
    for (const field of fields) {
      const name = field.getName();
      // 2027 list rows are radio groups named "list.<item>" with started / wanted / new
      if (name.startsWith('list.') && field instanceof PDFRadioGroup) {
        const v = field.getSelected();
        if (v === 'started' || v === 'wanted' || v === 'new') list[name.slice(5)] = v;
        continue;
      }
      if (name === 'listNotSure' && field instanceof PDFCheckBox) {
        if (field.isChecked()) answers.listNotSure = true;
        continue;
      }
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
    if (checked.outside) answers.outside = checked.outside;
    if (Object.keys(list).length) answers.list = list;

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
    wins: ['shipped', 'audience'],
    winsStory: 'Launched the first batch in June and it sold out in 3 weeks, mostly through TikTok',
    struggles: ['time', 'priorities'],
    strugglesStory: 'Working full time meant I kept jumping between content, packaging and stockists',
    surprise: 'took-longer',
    surpriseStory: '',
    energy: '3',
    hours: '5-10',
    list: { product: 'started', content: 'started', partnerships: 'wanted', website: 'new' },
    listOwnName1: '',
    outside: ['family'],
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
  winsStory: 'What worked in 2026',
  strugglesStory: 'Where you struggled',
  surpriseStory: 'What turned out differently',
  energy: 'Energy (1-5)',
  hours: 'Hours a week for Q1',
  focusRefined: 'Your Q1 focus',
  assumptionText: 'What your focus depends on',
};

export const displayValue = (key: keyof PlanAnswers, value: unknown): string => {
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value !== 'string') return '';
  if (key === 'stage') return labelOf(STAGE_OPTIONS, value);
  if (key === 'hours') return labelOf(HOURS_OPTIONS, value);
  return value;
};

export { labelOf, FUEL_OPTIONS };
