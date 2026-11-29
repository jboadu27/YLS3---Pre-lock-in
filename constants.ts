import { Option, MetricPair } from './types';

// ==========================================
// YLS3 "PRE-LOCK IN" — QUESTION CONTENT
// Wording and options live here so they can be edited without
// touching screen code. Keep option labels free of commas
// (matches the Ticketshack constraint and keeps PDF parsing simple).
// ==========================================

// Route choice (repurposed from the KCL Builder/Explorer fork)
export const ROUTE_OPTIONS = [
  {
    value: 'app',
    label: 'Plan it here',
    subtitle: 'Answer a few quick questions and get your Q1 roadmap',
    emoji: '📱',
  },
  {
    value: 'pdf',
    label: 'Upload my template',
    subtitle: 'Already filled in the typed YLS3 PDF? Upload it here',
    emoji: '📄',
  },
];

// ---------- 1 · ABOUT YOU ----------

export const STAGE_OPTIONS: Option[] = [
  {
    value: 'idea',
    label: 'Shaping the idea',
    emoji: '💭',
    description: "I know the problem I want to solve but haven't built much yet",
    insight: 'The best plans at this stage are about learning fast, not building big. Conversations beat code for now.',
  },
  {
    value: 'testing',
    label: 'Testing with people',
    emoji: '📣',
    description: "I'm talking to potential customers or running small tests",
    insight: "You're in the feedback loop. Watch what people do, not just what they say, and you'll know what to build next.",
  },
  {
    value: 'built',
    label: 'First version out',
    emoji: '🛠️',
    description: 'People can use or buy an early version of what I make',
    insight: 'Having something real changes everything. Now the question is who keeps coming back, and why.',
  },
  {
    value: 'selling',
    label: 'Launched and selling',
    emoji: '🌱',
    description: 'I have customers and I want to grow steadily',
    insight: "You've proven people want it. Q1 is about doubling down on what's working without burning yourself out.",
  },
];

// Matches the YLS3 table split (industry, not stage). Align labels with Ticketshack.
export const INDUSTRY_OPTIONS = [
  { label: 'Tech and Software', emoji: '💻' },
  { label: 'Creative and Media', emoji: '🎬' },
  { label: 'Fashion and Beauty', emoji: '👗' },
  { label: 'Food and Drink', emoji: '🍜' },
  { label: 'Health and Wellness', emoji: '🧘' },
  { label: 'Education', emoji: '📚' },
  { label: 'Finance and Fintech', emoji: '💷' },
  { label: 'Social Impact', emoji: '🤝' },
  { label: 'E-commerce and Retail', emoji: '🛍️' },
];

export const CLARITY_OPTIONS: Option[] = [
  {
    value: 'clear',
    label: 'I have a clear plan',
    emoji: '🎯',
    insight: "Great — we'll help you stress-test it so it survives contact with real life in January.",
  },
  {
    value: 'rough',
    label: 'I have a rough idea',
    emoji: '🌤️',
    insight: "That's where most founders are. We'll help you turn it into one clear bet for Q1.",
  },
  {
    value: 'not-yet',
    label: 'Not yet — help me figure it out',
    emoji: '🌱',
    insight: "No pressure. We'll explore it together and suggest a few directions you can pick from.",
  },
];

// ---------- 2 · LOOK BACK ON 2026 ----------

export const WIN_OPTIONS: Option[] = [
  { value: 'shipped', label: 'I shipped or launched something', emoji: '🚀' },
  { value: 'customers', label: 'I got my first customers or users', emoji: '🙌' },
  { value: 'audience', label: 'I grew an audience or content', emoji: '📈' },
  { value: 'network', label: 'I built a strong network', emoji: '🤝' },
  { value: 'skill', label: 'I learned a skill that changed things', emoji: '🧠' },
  { value: 'consistency', label: 'I kept going through a tough year', emoji: '💪' },
];

export const STRUGGLE_OPTIONS: Option[] = [
  { value: 'priorities', label: 'Too many priorities at once', emoji: '🌀' },
  { value: 'time', label: 'Not enough time alongside work or study', emoji: '⏰' },
  { value: 'momentum', label: 'Momentum came and went', emoji: '📉' },
  { value: 'focus', label: "Not knowing what to focus on", emoji: '🧭' },
  { value: 'customers', label: 'Getting customers or attention', emoji: '📣' },
  { value: 'money', label: 'Money or funding', emoji: '💷' },
  { value: 'alone', label: 'Doing it all on my own', emoji: '🧍' },
  { value: 'energy', label: 'Energy and burnout', emoji: '🪫' },
];

// "What turned out differently?" — surfaces failed assumptions without calling them failures.
export const SURPRISE_OPTIONS: Option[] = [
  {
    value: 'customers-wanted',
    label: 'Customers wanted something different',
    emoji: '🔄',
    insight: 'That is one of the most valuable things a founder can learn. The plan was wrong, but now you know more than most.',
  },
  {
    value: 'took-longer',
    label: 'It took longer than I planned',
    emoji: '🐢',
    insight: "Almost everyone underestimates time — it's called the planning fallacy. We'll build that into your Q1 plan.",
  },
  {
    value: 'cost-more',
    label: 'It cost more than I expected',
    emoji: '💸',
    insight: 'Knowing your real costs now is a head start. Q1 plans work best when they start from what you actually have.',
  },
  {
    value: 'less-capacity',
    label: 'I had less time or energy than I thought',
    emoji: '🔋',
    insight: "That's honest, and it matters. A plan that fits your real capacity beats an ambitious one you can't sustain.",
  },
  {
    value: 'better-than-expected',
    label: 'Something worked better than expected',
    emoji: '✨',
    insight: "Unexpected wins are clues. They often point to where your real opportunity is hiding.",
  },
  {
    value: 'people',
    label: 'Plans changed because of other people',
    emoji: '👥',
    insight: 'Partners, teams and collaborators shift plans more than we expect. Worth planning for in Q1.',
  },
];

// ---------- 3 · YOUR FUEL ----------

// Effectuation: start from your means ("bird in hand").
export const FUEL_OPTIONS: Option[] = [
  { value: 'skills', label: 'Skills I can use right now', emoji: '🛠️', description: 'Design, sales, coding, cooking, writing...' },
  { value: 'network', label: 'People I can call on', emoji: '📇', description: 'Friends, mentors, peers, past colleagues' },
  { value: 'audience', label: 'An audience or following', emoji: '📱', description: 'Social, newsletter, community' },
  { value: 'customers', label: 'Existing customers or users', emoji: '🧾', description: 'People already buying or using it' },
  { value: 'savings', label: 'Some budget or savings', emoji: '💷', description: 'Money I can put in' },
  { value: 'industry', label: 'Experience in my industry', emoji: '🏢', description: 'I know how this space works' },
  { value: 'team', label: 'A team or collaborator', emoji: '👯', description: 'Someone building with me' },
];

export const ENERGY_OPTIONS: Option[] = [
  { value: '1', label: 'Running on empty', emoji: '🪫' },
  { value: '2', label: 'Tired', emoji: '😮‍💨' },
  { value: '3', label: 'Okay', emoji: '🙂' },
  { value: '4', label: 'Good', emoji: '💪' },
  { value: '5', label: 'Fired up', emoji: '⚡' },
];

export const HOURS_OPTIONS: Option[] = [
  { value: 'under-5', label: 'Under 5 hours', emoji: '🕐' },
  { value: '5-10', label: '5 to 10 hours', emoji: '🕑' },
  { value: '10-20', label: '10 to 20 hours', emoji: '🕓' },
  { value: '20-plus', label: '20+ hours', emoji: '🕖' },
];

// ---------- 4 · LOOK AHEAD: THE 2027 LIST ----------
// Replaces the clarity question. Each item they add gets "How real is this?".
// weight = how much other goals lean on it (used to put the list in order).
// steady = can keep ticking over at low effort while something else grows.

export interface ListOption {
  value: string;
  label: string;
  emoji: string;
  weight: number;
  steady?: boolean;
  /** Q1 focus pill wording when this item is chosen to grow. */
  focusTitle: string;
  byMarch: string;
  /** Why it sits where it does in the year. */
  orderWhy: string;
  firstStep: string;
}

export const LIST_OPTIONS: ListOption[] = [
  {
    value: 'product', label: 'Product or app', emoji: '🛠️', weight: 6,
    focusTitle: 'Get your product into real hands and improve it from feedback',
    byMarch: 'Real people using it, and 3 improvements shipped from what they told you.',
    orderWhy: 'Most of your other goals lean on it: feedback sharpens your message, and a product people use is your proof.',
    firstStep: 'Message 10 people who fit your audience and book 3 of them in to try it this week.',
  },
  {
    value: 'revenue', label: 'Revenue or sales', emoji: '💷', weight: 6,
    focusTitle: 'Grow revenue from the customers who already get it',
    byMarch: 'A clear offer and a steady number of paying customers each month.',
    orderWhy: 'Money buys time for everything else, and paying customers are the strongest proof there is.',
    firstStep: 'Message 5 past or current customers and ask what would make them buy again.',
  },
  {
    value: 'events', label: 'Events', emoji: '🎤', weight: 5, steady: true,
    focusTitle: 'Run events that double as your feedback engine',
    byMarch: 'One or two events that brought in feedback, content and new people.',
    orderWhy: 'Events feed several goals at once: feedback, content and proof for partners.',
    firstStep: 'Pick a date and a venue for your next event and tell 5 people about it.',
  },
  {
    value: 'community', label: 'Community', emoji: '🤝', weight: 5, steady: true,
    focusTitle: 'Grow an engaged community around what you do',
    byMarch: 'A group of people who show up and talk to each other without you pushing.',
    orderWhy: 'A community gives you feedback, word of mouth and a ready audience for everything else.',
    firstStep: 'Message 10 people who already follow your work and invite them into one shared space.',
  },
  {
    value: 'partnerships', label: 'Partnerships', emoji: '🔗', weight: 3,
    focusTitle: 'Land your first brand or community partnerships',
    byMarch: '2-3 partners who reach the people you want to reach.',
    orderWhy: 'Partners say yes to proof, so this goes better once you have results to show.',
    firstStep: 'List 10 brands or communities that reach your audience and message the 3 warmest.',
  },
  {
    value: 'content', label: 'Content', emoji: '📱', weight: 3, steady: true,
    focusTitle: 'Build a content rhythm you can keep up',
    byMarch: 'A posting rhythm you have kept for 12 weeks.',
    orderWhy: 'Document what you are building and it becomes your content, so it can run alongside everything else.',
    firstStep: 'Block two 30-minute slots a week and post what you are working on.',
  },
  {
    value: 'website', label: 'Website', emoji: '🌐', weight: 2,
    focusTitle: 'Rebuild your website around a sharper message',
    byMarch: 'A simple site that says clearly who it is for and what to do next.',
    orderWhy: 'It goes better once feedback has sharpened what you say. Rebuild it now and you may rebuild it twice.',
    firstStep: 'Write the one sentence your homepage should say, and test it on 5 people.',
  },
  {
    value: 'team', label: 'Team or co-founder', emoji: '👯', weight: 2,
    focusTitle: 'Find the right person to build with',
    byMarch: 'Real conversations with 5 potential co-founders or collaborators.',
    orderWhy: 'Traction makes you easier to join, so keep conversations going all year rather than forcing it.',
    firstStep: 'Write down what you need in a co-founder and share it with 3 people who could introduce you.',
  },
];

export const OWN_ITEM = {
  emoji: '✏️', weight: 3,
  orderWhy: 'You named this yourself, so it matters to you.',
  firstStep: 'Write down the smallest version of this you could finish in a week, and do it.',
};

export const REAL_OPTIONS: { value: 'started' | 'wanted' | 'new'; label: string; short: string }[] = [
  { value: 'started', label: 'Already started', short: 'Started' },
  { value: 'wanted', label: 'Wanted it for a while', short: 'Wanted a while' },
  { value: 'new', label: 'New idea', short: 'New idea' },
];

export const OUTSIDE_OPTIONS: Option[] = [
  { value: 'health', label: 'Health', emoji: '🧘' },
  { value: 'faith', label: 'Faith', emoji: '🙏' },
  { value: 'family', label: 'Family', emoji: '🏡' },
  { value: 'job', label: 'Job or career', emoji: '💼' },
  { value: 'study', label: 'Study', emoji: '📚' },
  { value: 'home', label: 'Moving home', emoji: '📦' },
];

// ---------- STAGE → METRIC MENU (option B) ----------
// DRAFT wording — finalise once stage labels are confirmed.
export const METRIC_MENU: Record<string, MetricPair> = {
  idea: {
    metric: 'Problem conversations with people who have the problem',
    counter: 'How many say they would pay or sign up — not just "nice idea"',
    why: 'At the idea stage, the only number that matters is real evidence the problem is worth solving.',
  },
  testing: {
    metric: 'People actively trying your test or early version',
    counter: 'How many come back a second time without you chasing them',
    why: 'Sign-ups are easy. People who return are the signal you are onto something.',
  },
  built: {
    metric: 'Weekly active users or repeat buyers',
    counter: 'How many drop off after their first try',
    why: 'Now that people can use it, keeping them matters more than finding more of them.',
  },
  selling: {
    metric: 'Revenue from repeat customers each month',
    counter: 'Hours you work each week — growth that costs your health is not growth',
    why: "You've proven demand. Q1 is about growing what works at a pace you can keep up.",
  },
};

// ---------- AI PROMPT (for the live build — not used in prototype mode) ----------
// The live roadmap call returns JSON matching the Roadmap type in types.ts.
export const ROADMAP_PROMPT_TEMPLATE = `
You are Yenko, a warm, practical co-planner for early-stage founders aged 21-34.
Tone: supportive, jargon-free, honest but never harsh, subtly reassuring, not over-motivational.
Quote the founder's own words where you can. Never diagnose or psychoanalyse.
If clarity is "not-yet", frame the focus as something to explore or find out, not a fixed goal.

Founder answers (JSON):
{ANSWERS_JSON}

Pitfall flags from rule checks:
{PITFALL_FLAGS}

Metric menu for their stage (pick or lightly adapt one):
{METRIC_MENU}

Return ONLY valid JSON with these keys:
heard (3 short strings), focus, assumption, testThisJanuary,
metric {metric, counter, why}, watchOuts (max 2), firstStep {action, timeEstimate}, ifThen.
`;

// ---------- AI PROMPT: "Reading between the lines" (AI call 1, live build) ----------
// Returns JSON matching the Analysis type in types.ts. The rule-based buildAnalysis()
// in engine.ts is the fallback if the call fails or times out.
export const ANALYSIS_PROMPT_TEMPLATE = `
You are Yenko, a warm, perceptive co-planner for early-stage founders aged 21-34.
Read the founder's answers and tell them something useful they may not have noticed.

Rules:
- Connect at least two answers from different sections (e.g. what worked + what held them back).
- Quote their own words where it helps. Never invent facts they didn't give you.
- If answers are thin, say less rather than guess.
- Supportive and honest, never harsh. No diagnosing or psychoanalysing. Plain, jargon-free UK English.
- Opportunities must each grow out of a named strength and fit their stage, hours and energy.
- Put their 2027 list in order: one item to grow in Q1 (most committed and most load-bearing), steady items to keep
  ticking over, then Q2 and Q3, a co-founder search in the background, new ideas tested cheaply later. Explain each
  position by what it unlocks or depends on (e.g. a website rebuild goes better after feedback sharpens the message).
- If they're not sure yet, frame Q1 as experiments to find what's worth going all-in on.

Founder answers (JSON):
{ANSWERS_JSON}

Return ONLY valid JSON:
{
  "threeLines": {"worked": "...", "pushedBack": "...", "differently": "..."},   // each a short paraphrase of their own answer
  "noticed": "2-3 sentences on the pattern across their year",
  "edge": "a 2-5 word summary of their edge",
  "strengths": [{"title": "...", "evidence": "one sentence tied to their answers"}],   // 2-3
  "opportunities": [{"id": "...", "emoji": "...", "title": "...", "why": "why this fits them", "byMarch": "what it could look like by 31 March", "basedOn": "the strength it builds on"}],   // 3
  "holdBack": ["one or two honest, kind sentences on what could hold them back"],
  "year": {"grow": {"key","label","why"}, "keep": [...], "q2": {...}, "q3": {...}, "background": [...], "later": [...]}
}
`;
