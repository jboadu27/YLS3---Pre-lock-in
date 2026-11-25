import { DegreeOption, Option, TradeoffScenario } from './types';

export const FORK_OPTIONS = [
  {
    value: 'builder',
    label: 'The Builder',
    emoji: '🚀',
    pathCode: 'Path A',
    subtitle: '"I already have an idea and want to build on it"',
    description: 'Validate, test, and launch your concept',
  },
  {
    value: 'explorer',
    label: 'The Explorer',
    emoji: '🗺️',
    pathCode: 'Path B',
    subtitle: '"I am exploring potential ideas"',
    description: 'Match your skills with promising problem spaces',
  },
];

export const DEGREE_OPTIONS: DegreeOption[] = [
  {
    value: 'Computer Science, AI & Software Engineering',
    label: 'Computer Science, AI and Software Engineering',
    emoji: '💻',
    subtext: 'Software, algorithms, machine learning, systems architecture',
  },
  {
    value: 'Business, Finance, Economics & Management',
    label: 'Business, Finance, and Economics',
    emoji: '💼',
    subtext: 'Markets, corporate finance, venture models, operations',
  },
  {
    value: 'STEM, Natural Sciences & Medicine',
    label: 'STEM, Natural Sciences and Medicine',
    emoji: '🔬',
    subtext: 'Engineering, biomedical, chemistry, physics, clinical sciences',
  },
  {
    value: 'Law, Politics & Social Sciences',
    label: 'Law, Politics and Social Sciences',
    emoji: '⚖️',
    subtext: 'Jurisprudence, governance, international relations, psychology',
  },
  {
    value: 'Creative Arts, Humanities, Media & Design',
    label: 'Creative Arts, Humanities, Media and Design',
    emoji: '🎨',
    subtext: 'Visual design, film, literature, journalism, architecture',
  },
  {
    value: 'Other',
    label: 'Other (Specify)',
    emoji: '✍️',
    subtext: 'Combined honours or specialist subjects',
  },
];

// Builder Context Check (Screen 4)
export const BUILDER_STAGE_OPTIONS: Option[] = [
  {
    value: 'Just thoughts',
    label: 'Early Thoughts',
    emoji: '💭',
    description: "Just an idea in my head — haven't started building yet",
    insight: "Starting is the hardest part! Right now, focus on chatting with people to see if this problem really matters to them.",
  },
  {
    value: 'Getting feedback',
    label: 'Getting Feedback',
    emoji: '📣',
    description: 'Talking to potential users or friends to see what they think',
    insight: "Great spot to be in! Listen to how people actually deal with the problem today, rather than trying to sell them on your idea.",
  },
  {
    value: 'Have something usable',
    label: 'Working Prototype',
    emoji: '🚀',
    description: 'Built a basic version that people can actually try',
    insight: "Huge milestone! Having a working product lets you watch how real people use it and see where they get stuck.",
  },
  {
    value: 'In business',
    label: 'In Business',
    emoji: '🌱',
    description: 'Launched and working on getting more users or sales',
    insight: "Congrats on launching! Your main goal now is finding out who loves your product most and keeping them coming back.",
  },
];

// Explorer Context Check (Screen 4)
export const EXPLORER_DOMAIN_OPTIONS: Option[] = [
  {
    value: 'Tech & Software Tools',
    label: 'Apps and Digital Tools',
    emoji: '💻',
    description: 'Websites, mobile apps, AI tools, and helpful software',
    insight: "Great space to explore! Look for annoying, everyday tasks that take too long and see if a simple tool can speed them up.",
  },
  {
    value: 'Content & Creator Economy',
    label: 'Media and Creative Projects',
    emoji: '✍️',
    description: 'Videos, writing, podcasts, communities, and storytelling',
    insight: "An exciting area! Building trust with an audience comes first — test out different topics and see what people love sharing.",
  },
  {
    value: 'Services & Consulting',
    label: 'Services and Advice',
    emoji: '🤝',
    description: 'Using your skills to help, teach, or do work for others',
    insight: "The fastest way to start earning! Helping people one-on-one lets you learn what they really need before building anything complicated.",
  },
  {
    value: 'Consumer & Physical Goods',
    label: 'Physical Products and Brands',
    emoji: '🛍️',
    description: 'Everyday items, clothing, food, or things you can hold',
    insight: "Super rewarding! A great story behind your brand and a small group of early fans will be your biggest superpower.",
  },
];

// Past Experience (Screen 5)
export const PAST_EXPERIENCE_OPTIONS: Option[] = [
  {
    value: 'First attempt',
    label: 'This is my first real attempt',
    emoji: '🌱',
    description: '',
    insight: 'Starting your first project is a huge milestone. Having a beginner’s mind lets you question assumptions others take for granted.',
  },
  {
    value: 'Started but didn\'t finish',
    label: "I've started a few things but didn't finish them",
    emoji: '🔄',
    description: '',
    insight: 'Starting multiple projects proves your creative drive. The key now is keeping the scope small enough to cross the finish line.',
  },
  {
    value: 'Always building',
    label: "I'm always building little projects and experiments",
    emoji: '🧪',
    description: '',
    insight: 'A natural builder instinct! Consistent tinkering and running quick experiments is the best teacher in early-stage ventures.',
  },
  {
    value: 'Launched something',
    label: "I've actually launched something before",
    emoji: '🚀',
    description: '',
    insight: 'Real launch experience gives you invaluable scar tissue. You already know what it takes to put work in front of real people.',
  },
];

// Question 5: Blocker Diagnostic ("What's In Your Way")
export const BLOCKER_OPTIONS = [
  {
    id: 'start',
    value: 'Knowing where to start',
    label: 'Knowing where to start',
    subtext: "I'm not sure what the first step should be.",
    emoji: '🧭',
    insight: "Starting is often the hardest part, and you're not alone in that. We'll help you turn it into one small, clear first step.",
    firstStepAction: 'Write your idea in one sentence and share it with one coursemate for instant reaction.',
    firstStepTime: '~15 mins',
  },
  {
    id: 'idea',
    value: 'Knowing if it\'s a good idea',
    label: 'Knowing if it\'s a good idea',
    subtext: "I don't know if anyone would actually want it.",
    emoji: '🔍',
    insight: "Wondering if anyone wants it is a smart question to ask early. We can help you test it with real people before investing too much.",
    firstStepAction: 'Ask three people about the problem they face, without pitching your solution yet.',
    firstStepTime: '~30 mins',
  },
  {
    id: 'skills',
    value: 'Missing skills or know-how',
    label: 'Missing skills or know-how',
    subtext: "I don't have all the skills this needs yet.",
    emoji: '🛠️',
    insight: "Most founders begin with gaps in their skillset. We can help you find what to learn, or who to team up with.",
    firstStepAction: 'Pick the single most critical gap and spend 30 minutes on a free practical beginner guide.',
    firstStepTime: '~30 mins',
  },
  {
    id: 'time',
    value: 'Finding time and energy',
    label: 'Finding time and energy',
    subtext: "Studies and life take up most of my time.",
    emoji: '⏳',
    insight: "Juggling studies and a project is tough. We'll help you find small, realistic steps that fit around your week.",
    firstStepAction: 'Calendar block two dedicated 30-minute deep-focus slots this week just for this.',
    firstStepTime: '~30 mins',
  },
  {
    id: 'people',
    value: 'Finding the right people',
    label: 'Finding the right people',
    subtext: "I'd love teammates, mentors, or people to learn from.",
    emoji: '🤝',
    insight: "Great ideas rarely grow alone. We can help you find people to learn with and build alongside.",
    firstStepAction: 'Message one peer or founder doing something adjacent, or join a student founder circle.',
    firstStepTime: '~20 mins',
  },
  {
    id: 'doubt',
    value: 'Doubting myself',
    label: 'Doubting myself',
    subtext: "I worry it won't be good enough, or about what others will think.",
    emoji: '🪞',
    insight: "That feeling is more common than people admit. We'll focus on small steps that build your confidence as you go.",
    firstStepAction: 'Share a raw, imperfect draft or rough sketch with one trusted friend.',
    firstStepTime: '~15 mins',
  },
];

// Question 8: What Would Help Most Next
export const NEXT_HELP_OPTIONS = [
  { id: 'roadmap', label: 'A step-by-step roadmap', emoji: '🗺️' },
  { id: 'idea', label: 'Help finding or shaping an idea', emoji: '💡' },
  { id: 'cofounders', label: 'Finding people to build with', emoji: '🤝' },
  { id: 'resources', label: 'Learning resources and guides', emoji: '📚' },
  { id: 'mentors', label: 'Talking to mentors or founders', emoji: '🎤' },
  { id: 'funding', label: 'Grants and funding opportunities', emoji: '💷' },
];

// Skillsets (Screen 6)
export const SKILLSET_OPTIONS: Option[] = [
  {
    value: 'Content Creation',
    label: 'Content Creation',
    emoji: '✍️',
    description: 'You enjoy making videos, graphics, writing, or media.',
  },
  {
    value: 'Domain Expert',
    label: 'Subject Knowledge',
    emoji: '💎',
    description: 'You know a lot about a specific topic or field.',
  },
  {
    value: 'Audience Connection',
    label: 'Connecting with People',
    emoji: '👥',
    description: "You're good at bringing people together and chatting with users.",
  },
  {
    value: 'Idea to Action',
    label: 'Idea to Action',
    emoji: '⚡',
    description: 'You like taking an idea and turning it into something real quickly.',
  },
  {
    value: 'Strategic Thinking',
    label: 'Big-Picture Planning',
    emoji: '🧐',
    description: 'You are good at spotting patterns and planning ahead.',
  },
];

// 5 Psychological Trade-offs (Screen 7)
export const TRADEOFF_SCENARIOS: TradeoffScenario[] = [
  {
    id: 'focusAndFuel',
    title: 'The Fulfilment Drive',
    prompt: 'As a long-term goal, which of these feels more desirable to you?',
    optionA: {
      label: 'Creative Mission',
      description: 'Building something meaningful that helps people, even if earning revenue takes longer.',
      emoji: '✨',
      vision: 3,
      execution: 0,
    },
    optionB: {
      label: 'Steady Income',
      description: 'Making sure the project generates income quickly, even if it is not my dream idea.',
      emoji: '📈',
      vision: 0,
      execution: 3,
    },
  },
  {
    id: 'deeperRisk',
    title: 'The Deeper Risk',
    prompt: 'Which of these would leave you feeling worse?',
    optionA: {
      label: 'Wasting Time',
      description: 'Spending months working hard on something, only to find out nobody actually wanted it.',
      emoji: '⏳',
      vision: 0,
      execution: 3,
    },
    optionB: {
      label: 'Holding Back',
      description: 'Letting self-doubt or worry about what others think stop me from sharing my idea.',
      emoji: '🪞',
      vision: 3,
      execution: 0,
    },
  },
  {
    id: 'shippingStyle',
    title: 'The Sharing Instinct',
    prompt: "When you're doing something new, what is your natural instinct?",
    optionA: {
      label: 'Launch & Learn',
      description: 'Put out a rough, simple version quickly to see if real people actually care.',
      emoji: '⚡',
      vision: 0,
      execution: 3,
    },
    optionB: {
      label: 'Perfect & Publish',
      description: 'Work on it privately until it looks and feels great before showing anyone.',
      emoji: '💎',
      vision: 3,
      execution: 0,
    },
  },
  {
    id: 'pivotTest',
    title: 'The Direction Change',
    prompt: "You’ve spent 6 months pursuing an idea you love, but haven't got much traction. Suddenly, someone offers to pay for a simpler service you won't enjoy as much. What do you do?",
    optionA: {
      label: 'Follow the Demand',
      description: 'Switch to the paying service straight away. If people are offering real money, start there.',
      emoji: '💰',
      vision: 0,
      execution: 3,
    },
    optionB: {
      label: 'Stick to the Vision',
      description: 'Keep going with my main idea, refine how I explain it, and find people who truly value it.',
      emoji: '🎯',
      vision: 3,
      execution: 0,
    },
  },
  {
    id: 'partnerStyle',
    title: 'Working With Others',
    prompt: "You meet someone super talented who can help you launch twice as fast, but they want an equal say and disagree with some of your ideas. What do you do?",
    optionA: {
      label: 'Work Solo',
      description: 'Build it on my own. I would rather keep full creative control and move at my own pace.',
      emoji: '👑',
      vision: 3,
      execution: 0,
    },
    optionB: {
      label: 'Team Up',
      description: 'Bring them on board. Moving twice as fast with a great partner is worth sharing decisions.',
      emoji: '🤝',
      vision: 0,
      execution: 3,
    },
  },
];

// Skillset dynamic insights in plain, friendly English
export const SKILLSET_BASE_INSIGHTS: Record<string, string> = {
  'Idea to Action': "You're great at getting things moving. Use that energy to run quick, simple tests with real people.",
  'Strategic Thinking': "You're great at seeing the bigger picture and spotting problems before they happen.",
  'Domain Expert': "Knowing your subject deeply gives you a head start — you'll spot real problems that outsiders miss.",
  'Audience Connection': "Being good with people makes it much easier to find your first supporters and understand what they need.",
  'Content Creation': "Being able to make great content helps you get attention and share your story without spending money on ads.",
};

export const SKILLSET_HIERARCHY = [
  'Idea to Action',
  'Strategic Thinking',
  'Domain Expert',
  'Audience Connection',
  'Content Creation',
];

export const SKILLSET_SYNERGY_INSIGHTS = [
  {
    combination: ['Content Creation', 'Audience Connection'],
    insight: "Community Builder: You know how to tell good stories and bring people together around an idea.",
  },
  {
    combination: ['Domain Expert', 'Idea to Action'],
    insight: "Hands-On Problem Solver: You don't just understand the topic — you know how to build practical solutions for it.",
  },
  {
    combination: ['Strategic Thinking', 'Idea to Action'],
    insight: "Balanced Builder: You pair clear long-term planning with the drive to get things done day to day.",
  },
  {
    combination: ['Domain Expert', 'Strategic Thinking'],
    insight: "Deep Thinker: You combine strong subject knowledge with the ability to plan smart ways forward.",
  },
  {
    combination: ['Content Creation', 'Domain Expert'],
    insight: "Trusted Voice: Because you really know your topic, the content you make naturally teaches and wins people's trust.",
  },
  {
    combination: ['Content Creation', 'Strategic Thinking'],
    insight: "Focused Creator: You don't just make content for the sake of it — you use it with a clear plan in mind.",
  },
  {
    combination: ['Domain Expert', 'Audience Connection'],
    insight: "Helpful Guide: You're great at taking complicated topics and explaining them in a way people really connect with.",
  },
  {
    combination: ['Audience Connection', 'Idea to Action'],
    insight: "Fast Tester: You enjoy talking to people and quickly building things based on what they tell you.",
  },
  {
    combination: ['Audience Connection', 'Strategic Thinking'],
    insight: "People-First Planner: You plan ahead while keeping real people's needs right at the centre.",
  },
  {
    combination: ['Content Creation', 'Idea to Action'],
    insight: "Quick Creator: You're great at turning rough thoughts into real projects and content people can see and react to.",
  },
];

// Calibrated Scoring Thresholds
export const SCORING_THRESHOLDS = {
  VISION: 9,
  EXECUTION: 11,
};

export const SCORING_CONFIG = {
  // Screen 4: Builder Stage
  ideaStage: {
    'Just thoughts': { vision: 2, execution: 0 },
    'Getting feedback': { vision: 1, execution: 2 },
    'Have something usable': { vision: 1, execution: 4 },
    'In business': { vision: 1, execution: 6 },
  } as Record<string, { vision: number; execution: number }>,

  // Screen 4: Explorer Domain
  domainCuriosity: {
    'Tech & Software Tools': { vision: 1, execution: 4 },
    'Content & Creator Economy': { vision: 2, execution: 2 },
    'Services & Consulting': { vision: 1, execution: 3 },
    'Consumer & Physical Goods': { vision: 1, execution: 3 },
  } as Record<string, { vision: number; execution: number }>,

  // Screen 5: Past Experience
  pastExperience: {
    'First attempt': { vision: 1, execution: 0 },
    'Started but didn\'t finish': { vision: 0, execution: 1 },
    'Always building': { vision: 0, execution: 3 },
    'Launched something': { vision: 0, execution: 5 },
  } as Record<string, { vision: number; execution: number }>,

  // Screen 6: Skillsets
  skillset: {
    'Content Creation': { vision: 0, execution: 2 },
    'Domain Expert': { vision: 3, execution: 0 },
    'Audience Connection': { vision: 1, execution: 1 },
    'Idea to Action': { vision: 0, execution: 3 },
    'Strategic Thinking': { vision: 3, execution: 0 },
  } as Record<string, { vision: number; execution: number }>,
};

export const SUMMARY_PROMPT_TEMPLATE = `
You are a friendly, down-to-earth startup mentor helping a student understand their founder style.
IMPORTANT RULES FOR TONE AND LANGUAGE:
1. Strictly use British English spelling (e.g. 'realise', 'colour', 'programme', 'prioritise', 'behaviour', 'focussed').
2. Write at a clear, simple 14-year-old reading level. Use everyday, conversational words.
3. NEVER use the words "diagnostic", "synergy", "leverage", "moat", "artifact", "bespoke", or stiff corporate jargon.
4. Avoid unnecessary ampersands ('&') — use 'and' instead.
5. NO CONTRADICTIONS: Strengths, summary, and unlocks must agree with each other. For example, never claim they "struggle to prioritise" if their profile or strengths say they are strategic or methodical.
6. REPLACE DEFICIT WORDING: Never say "Needs help with...", "weakness", or "blind spot". Instead use constructive, growth-oriented language.
7. SUMMARISE THEIR IDEA NATURALLY: NEVER repeat the user's raw project notes word-for-word in quotes, and NEVER output awkward verb chains like "build increase dieting app idea". Rephrase what they shared into a clean, natural 2-to-4 word noun phrase (e.g. "founder energy and nutrition app" or "student textbook marketplace").
8. KEEP STAGE 3 CONVERSATIONAL: For Stage 3 ("How you work best"), speak naturally about their background in {DEGREE_AREA} (e.g. "Drawing on your background in {DEGREE_AREA}...") and their declared superpower. Save deep course-specific methodologies and models for Stage 5 Opportunities.
9. DO NOT START WITH THE USER'S NAME: Jump straight into the analytical insight about their working style.
10. Keep tone warm, specific, and subtly reassuring, not hype-driven or overly motivational.

Here is what the student shared:
- Name: "{USER_NAME}"
- Study Area: "{DEGREE_AREA}"
- Subject School of Thinking & Methods: "{ACADEMIC_METHODOLOGY}"
- Subject Approach to Testing & Quality: "{ACADEMIC_TESTING_LENS}"
- Path: {PATHWAY_TYPE} ({PATHWAY_DESCRIPTION})
- Their Project / Idea Notes: "{QUALITATIVE_ANCHOR}"
- Declared Superpower / Skills: "{SUPERPOWER}"
- Biggest Obstacle in Their Way: "{BLOCKER}"
- Desired Next Support: "{NEXT_HELP}"
- Matched Founder Style: "{PROFILE_NAME}" {PROFILE_EMOJI}
- Core Style Summary: "{LOGIC_SUMMARY}"
- Scores: Vision = {VISION_SCORE}, Execution = {EXECUTION_SCORE}
- Full Answers Context:
{ANSWERS_JSON}

Generate their Founder Summary strictly following the stages below. Do not wrap in markdown code blocks. Output each exact stage marker:

[STAGE 0: CONCEPT_HANDLE]
Distil their project description from "{QUALITATIVE_ANCHOR}" into a clean, natural 2-to-4 word lowercase noun phrase in British English (e.g. "student accommodation platform", "freelance contract tool", "campus vintage marketplace", "founder nutrition app", "creative portfolio community").
CRITICAL: Must be grammatically fluent English. Never include awkward verb chains like "build find student", never join random words with ampersands, and never add trailing meta-words like "idea" or "project concept".

[STAGE 1: GREETING]
Hey {USER_NAME}, here is your Founder Profile! 🚀
Connecting your studies in {DEGREE_AREA} with your [insert the clean 2-4 word concept handle from Stage 0]

[STAGE 2: ARCHETYPE]
You match the '{PROFILE_NAME}' style {PROFILE_EMOJI}

[STAGE 3: NARRATIVE]
Write a warm, simple, down-to-earth 45-65 word paragraph in British English.
- DO NOT start with "{USER_NAME}, ...". Jump straight into the analysis.
- DO NOT overload this section with heavy academic jargon. Speak naturally about their background in {DEGREE_AREA} (e.g. "Drawing on your background in {DEGREE_AREA}..."), their founder style ({PROFILE_NAME}), and how their strength in "{SUPERPOWER}" gives them an edge in shaping their [concept handle from Stage 0, e.g. "student accommodation platform"].
- Always ensure natural, grammatically sound phrasing when mentioning their project (e.g. "shaping your student accommodation platform" or "your creative portfolio tool"). Never output broken grammar or awkward fragments.
- Save deep course-specific methodologies and models for Stage 5 Opportunities.

[STAGE 4: STRENGTHS]
Write 3 clear, simple bullet points on their natural strengths and how they help with their idea or interest area:
* [Strength 1 in plain, everyday British English]
* [Strength 2 in plain, everyday British English]
* [Strength 3 in plain, everyday British English]

[STAGE 5: OPPORTUNITIES]
Write 3 hyper-personalised, completely bespoke opportunities tailored directly to this student.
STRICT BAN ON TEMPLATES: Do NOT use generic phrases like "bring methodologies from your studies", "look through the lens of your studies", or "chat with people". Every single bullet must be concrete:
* [Opportunity 1: Name a specific concept or methodology from {DEGREE_AREA} (such as {ACADEMIC_METHODOLOGY}) and explain how to incorporate it directly into their specific idea to make a higher-quality product or sharper user test]
* [Opportunity 2: A practical, zero-cost way to overcome their biggest obstacle ("{BLOCKER}") using their strength in "{SUPERPOWER}" for this specific idea]
* [Opportunity 3: A concrete 48-hour micro-step directly advancing their wish for "{NEXT_HELP}" tailored to their project]

[STAGE 6: KEY FOCUS AREAS]
Write 2 constructive, high-leverage focus areas (phrased positively and directly, DO NOT start with "Your next unlock:" or use "weakness"):
* [Direct, practical guidance on what action or habit will elevate their work]
* [A balanced operational habit that keeps their momentum going]

[STAGE 7: ESSENTIALS]
Provide 2 practical, linear core learning areas matching their project and degree.
Format EACH of the 2 items strictly with this pipe format:
* [Short Idea Title] | Key Area of Research: [Briefly explain what this research area is about (1-2 clear sentences), and how it fits their project and background so the student understands how it connects with the surrounding information] | Resource: [Specific Book title by Author or framework] | First step: [1 practical immediate action with industry insight]

[STAGE 8: EXPAND & EXPLORE]
Provide 2 creative, non-linear, divergent learning areas matching their project and degree.
Format EACH of the 2 items strictly with this pipe format:
* [Short Idea Title] | Key Area of Research: [Briefly explain what this research area is about (1-2 clear sentences), and how it gives them an unconventional angle on their project so the student understands how it connects with the surrounding information] | Resource: [Specific Book title by Author or framework] | First step: [1 creative immediate exploration with industry insight]

[STAGE 9: FIRST STEP THIS WEEK]
Provide 1 clear, low-pressure action step they can do this week with a time estimate:
* [Clear action step, e.g. Sketch a 1-page paper prototype and ask 3 coursemates what they find hardest about this problem] | ~30 mins
`;


