import React, { useState, useMemo, useEffect, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Screen, Pathway, FounderSummary, PathwayRecommendation } from './types';
import {
  FORK_OPTIONS,
  DEGREE_OPTIONS,
  BUILDER_STAGE_OPTIONS,
  EXPLORER_DOMAIN_OPTIONS,
  BLOCKER_OPTIONS,
  PAST_EXPERIENCE_OPTIONS,
  SKILLSET_OPTIONS,
  TRADEOFF_SCENARIOS,
  NEXT_HELP_OPTIONS,
  SKILLSET_BASE_INSIGHTS,
  SKILLSET_HIERARCHY,
  SKILLSET_SYNERGY_INSIGHTS,
  SCORING_CONFIG,
  SCORING_THRESHOLDS,
  SUMMARY_PROMPT_TEMPLATE,
} from './constants';
import { FOUNDER_PROFILES } from './founderProfiles';
import { SearchIcon, CheckIcon, ArrowRightIcon, ArrowLeftIcon } from './icons';
import { generateFounderPDF } from './pdfExport';

// ==========================================
// STEP METADATA MAP (FOR PROGRESS BAR)
// ==========================================

const STEP_META: Record<number, { step: number }> = {
  [Screen.Fork]: { step: 1 },
  [Screen.DegreeArea]: { step: 2 },
  [Screen.ContextCheck]: { step: 3 },
  [Screen.Blocker]: { step: 4 },
  [Screen.PastExperience]: { step: 5 },
  [Screen.Skillsets]: { step: 6 },
  [Screen.ScenariosIntro]: { step: 7 },
  [Screen.Tradeoffs]: { step: 7 },
  [Screen.NextHelp]: { step: 8 },
  [Screen.ResponseSummary]: { step: 9 },
};

// ==========================================
// SMART IDEA SUMMARISER HELPER
// ==========================================

/**
 * Distils raw student project notes into a clean, natural 2–4 word noun phrase
 * without broken grammar, awkward verb fragments, or random ampersand lists.
 */
function summariseIdeaNaturally(raw: string, fallbackLabel = 'venture concept'): string {
  if (!raw || !raw.trim()) return fallbackLabel;

  let cleaned = raw.trim().replace(/^["'`]|["'`]$/g, '').replace(/[.!?]+$/, '');

  // 1. If user already typed a short, clean phrase (1 to 4 words), keep it natural
  const rawWords = cleaned.split(/\s+/);
  if (rawWords.length <= 4) {
    const stripped = cleaned
      .replace(/^(an?|the)\s+(app|platform|website|tool|software|community|service|brand|marketplace)\s+(for|to|helping)\s+/i, '')
      .replace(/^(an?|the)\s+(idea\s+for|project\s+for|concept\s+for)\s+/i, '')
      .replace(/^(i'm\s+building|i\s+want\s+to\s+build|working\s+on)\s+(an?|the)?\s*/i, '')
      .trim();
    if (stripped.length > 0 && stripped.split(/\s+/).length <= 4) {
      return stripped.toLowerCase();
    }
    return cleaned.toLowerCase();
  }

  // 2. Remove conversational sentence starters
  cleaned = cleaned
    .replace(/^(i\s+want\s+to\s+(build|make|create|develop|start|launch)|i'm\s+(building|making|creating|developing|working\s+on)|we're\s+(building|making|creating)|trying\s+to\s+(build|make|create)|looking\s+to\s+(build|make|create))\s+(an?|the)?\s*/i, '')
    .replace(/^(an?|the)\s+(app|application|platform|website|site|marketplace|tool|software|product|service|community|brand)\s+(that|which|to|for|helping|aimed\s+at)\s*/i, '')
    .replace(/^(it's\s+an?|it\s+is\s+an?)\s+/i, '')
    .trim();

  // 3. Detect appropriate category noun if present in the raw text
  let formatNoun = '';
  const lower = raw.toLowerCase();
  if (/\b(app|application|mobile)\b/.test(lower)) formatNoun = 'app';
  else if (/\b(platform|marketplace|network)\b/.test(lower)) formatNoun = 'platform';
  else if (/\b(tool|software|ai|extension|bot)\b/.test(lower)) formatNoun = 'tool';
  else if (/\b(community|club|collective|forum)\b/.test(lower)) formatNoun = 'community';
  else if (/\b(brand|clothing|fashion|goods|product)\b/.test(lower)) formatNoun = 'brand';
  else if (/\b(service|agency|consulting)\b/.test(lower)) formatNoun = 'service';

  // 4. Pattern: "helps [audience] [verb] [topic]"
  const matchHelps = cleaned.match(
    /^(?:helps?|allows?|enables?|lets?)\s+([a-zA-Z\s-]+?)\s+(?:to\s+)?(?:find|connect|share|book|track|manage|improve|discover|study|learn|buy|sell|rent|organise|organize|collaborate|pitch|build|access)\s+([a-zA-Z\s-]+)/i
  );
  if (matchHelps) {
    const rawAudience = matchHelps[1].trim();
    const rawTopic = matchHelps[2]
      .split(/\b(near|with|without|across|in|at|by|through|from|so\s+that|using)\b/i)[0]
      .trim();

    const cleanAudience = rawAudience
      .replace(/^(young|early|student|creative|new|international)\s+/i, '')
      .replace(/s$/, '')
      .toLowerCase();

    const topicWords = rawTopic
      .replace(/^(their|a|an|the|affordable|better|more|easy)\s+/i, '')
      .split(/\s+/)
      .slice(0, 2)
      .join(' ')
      .toLowerCase();

    if (topicWords) {
      const audiencePrefix = cleanAudience && cleanAudience.length <= 12 ? `${cleanAudience} ` : '';
      const nounSuffix = formatNoun ? ` ${formatNoun}` : ' platform';
      return `${audiencePrefix}${topicWords}${nounSuffix}`.trim();
    }
  }

  // 5. Pattern: "[topic] for [audience]"
  const matchFor = cleaned.match(/^([a-zA-Z\s-]+?)\s+for\s+([a-zA-Z\s-]+)/i);
  if (matchFor) {
    const topic = matchFor[1].split(/\s+/).slice(0, 2).join(' ').toLowerCase();
    const audience = matchFor[2].split(/\s+/)[0].replace(/s$/, '').toLowerCase();
    const nounSuffix = formatNoun && !topic.includes(formatNoun) ? ` ${formatNoun}` : '';
    if (topic && audience) {
      return `${audience} ${topic}${nounSuffix}`.trim();
    }
  }

  // 6. Fallback: extract the top 2 content words and assemble as a clean noun phrase
  const stopWords = new Set([
    'a', 'an', 'the', 'that', 'which', 'who', 'whom', 'this', 'these', 'those',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
    'do', 'does', 'did', 'can', 'could', 'will', 'would', 'should', 'to', 'for',
    'of', 'in', 'on', 'at', 'by', 'with', 'from', 'about', 'into', 'through',
    'and', 'or', 'but', 'so', 'as', 'if', 'when', 'how', 'what', 'why',
    'i', 'my', 'me', 'we', 'our', 'us', 'you', 'your', 'they', 'their', 'them',
    'want', 'wants', 'build', 'building', 'make', 'making', 'help', 'helping',
    'like', 'new', 'just', 'really', 'very', 'more', 'easy', 'simple', 'quick',
    'something', 'anything', 'people', 'users', 'someone', 'others',
    'idea', 'project', 'concept', 'app', 'platform', 'tool', 'website'
  ]);

  const meaningfulWords = cleaned
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .split(/\s+/)
    .filter((w) => {
      const lw = w.toLowerCase();
      return lw.length > 2 && !stopWords.has(lw);
    })
    .slice(0, 2);

  if (meaningfulWords.length === 0) {
    return formatNoun ? `early-stage ${formatNoun}` : fallbackLabel;
  }

  const basePhrase = meaningfulWords.join(' ').toLowerCase();
  const finalNoun = formatNoun || 'project';
  return basePhrase.includes(finalNoun) ? basePhrase : `${basePhrase} ${finalNoun}`;
}

/**
 * Maps a student's degree / study area to concrete schools of thinking, methodologies,
 * and testing approaches so the summary and opportunities name real concepts from their field.
 */
interface AcademicSchoolOfThinking {
  methodology: string;
  testingLens: string;
  narrativeInsight: string;
  builderOpportunity: (concept: string) => string;
  explorerOpportunity: (concept: string) => string;
}

function getAcademicSchoolOfThinking(degree: string): AcademicSchoolOfThinking {
  const d = degree.toLowerCase();

  if (d.includes('psycholog') || d.includes('neuro') || d.includes('behaviour') || d.includes('behavior') || d.includes('cognitive')) {
    return {
      methodology: 'behavioural psychology, habit-formation loops (cue, routine, reward), and cognitive-behavioural (CBT) framing',
      testingLens: 'observing real human triggers, intrinsic motivation, and behavioural friction rather than relying on surface-level opinion surveys',
      narrativeInsight: `your background in ${degree || 'Psychology'}`,
      builderOpportunity: (concept) =>
        `Apply behavioural psychology and habit-loop design (cue, routine, reward) from your ${degree} studies to shape how users build lasting daily habits inside your ${concept}.`,
      explorerOpportunity: (concept) =>
        `Use behavioural psychology and cognitive-friction mapping from your ${degree} studies to uncover why people struggle to stick with existing solutions in ${concept}.`,
    };
  }

  if (d.includes('computer') || d.includes('software') || d.includes('ai') || d.includes('data') || d.includes('cyber') || d.includes('tech')) {
    return {
      methodology: 'modular systems architecture, algorithmic automation, and rapid iterative sprints',
      testingLens: 'shipping a stripped-back minimum viable workflow to test real user inputs and edge cases early',
      narrativeInsight: `your background in ${degree || 'Computer Science'}`,
      builderOpportunity: (concept) =>
        `Use modular systems thinking from your ${degree} studies to strip your ${concept} down to one core automated workflow you can test with real users in 48 hours.`,
      explorerOpportunity: (concept) =>
        `Apply algorithmic problem-decomposition from your ${degree} studies to spot repetitive manual bottlenecks in ${concept} that can be simplified with software.`,
    };
  }

  if (d.includes('econom')) {
    return {
      methodology: 'behavioural economics, incentive design, and market friction analysis',
      testingLens: 'testing real willingness-to-pay and user incentives rather than hypothetical interest',
      narrativeInsight: `your background in ${degree || 'Economics'}`,
      builderOpportunity: (concept) =>
        `Apply incentive design and behavioural economics from your ${degree} studies to align user rewards and test genuine willingness-to-pay for your ${concept}.`,
      explorerOpportunity: (concept) =>
        `Use market-friction and asymmetric-information frameworks from your ${degree} studies to pinpoint underserved gaps across ${concept}.`,
    };
  }

  if (d.includes('business') || d.includes('finance') || d.includes('management') || d.includes('accounting') || d.includes('marketing')) {
    return {
      methodology: 'unit-economics modelling, customer acquisition funnels, and value-chain validation',
      testingLens: 'validating customer willingness-to-pay and retention before committing to heavy build costs',
      narrativeInsight: `your background in ${degree || 'Business & Finance'}`,
      builderOpportunity: (concept) =>
        `Use unit-economics modelling and value-proposition testing from your ${degree} studies to validate what early adopters will gladly pay for in your ${concept}.`,
      explorerOpportunity: (concept) =>
        `Apply value-chain and margin analysis from your ${degree} studies to spot high-value niches in ${concept} that larger incumbents overlook.`,
    };
  }

  if (d.includes('law') || d.includes('legal') || d.includes('politics') || d.includes('policy') || d.includes('international relations') || d.includes('governance')) {
    return {
      methodology: 'incentive governance, risk & trust architecture, and rigorous case-based reasoning',
      testingLens: 'stress-testing assumptions by examining edge cases, user trust barriers, and institutional rules',
      narrativeInsight: `your background in ${degree || 'Law'}`,
      builderOpportunity: (concept) =>
        `Use case-based reasoning and trust architecture from your ${degree} studies to remove user hesitation and compliance friction inside your ${concept}.`,
      explorerOpportunity: (concept) =>
        `Apply regulatory and institutional analysis from your ${degree} studies to uncover where shifting rules create fresh opportunities in ${concept}.`,
    };
  }

  if (d.includes('bio') || d.includes('med') || d.includes('health') || d.includes('pharma') || d.includes('chem') || d.includes('physic') || d.includes('science') || d.includes('stem')) {
    return {
      methodology: 'hypothesis-driven experimentation, controlled variable testing, and evidence-based validation',
      testingLens: 'running structured, small-sample experiments with clear pass/fail criteria before scaling',
      narrativeInsight: `your background in ${degree || 'Bio & Medicine'}`,
      builderOpportunity: (concept) =>
        `Apply hypothesis-driven experimental design from your ${degree} studies to run a controlled, measurable pilot test for your ${concept}.`,
      explorerOpportunity: (concept) =>
        `Use evidence-based root-cause analysis from your ${degree} studies to separate real user needs from surface symptoms across ${concept}.`,
    };
  }

  if (d.includes('design') || d.includes('art') || d.includes('creative') || d.includes('media') || d.includes('film') || d.includes('fashion') || d.includes('architect') || d.includes('music')) {
    return {
      methodology: 'human-centred design thinking, visual prototyping, and emotional storytelling',
      testingLens: 'putting tactile mockups and storyboards in front of people to observe visceral reactions',
      narrativeInsight: `your background in ${degree || 'Design & Creative Arts'}`,
      builderOpportunity: (concept) =>
        `Use human-centred design thinking and rapid visual storyboarding from your ${degree} studies to let users experience the feel of your ${concept} before full build-out.`,
      explorerOpportunity: (concept) =>
        `Apply cultural curation and visual storytelling from your ${degree} studies to build an engaged early community around ${concept}.`,
    };
  }

  if (d.includes('engineer')) {
    return {
      methodology: 'first-principles decomposition, systems tolerances, and rapid feedback-loop prototyping',
      testingLens: 'building low-cost functional rigs to test the single hardest constraint first',
      narrativeInsight: `your background in ${degree || 'Engineering'}`,
      builderOpportunity: (concept) =>
        `Apply first-principles decomposition and feedback-loop prototyping from your ${degree} studies to de-risk the core mechanism of your ${concept}.`,
      explorerOpportunity: (concept) =>
        `Use systems-efficiency and bottleneck analysis from your ${degree} studies to spot high-friction workflows worth solving in ${concept}.`,
    };
  }

  return {
    methodology: `analytical research frameworks, critical inquiry, and structured synthesis from ${degree}`,
    testingLens: 'conducting structured qualitative interviews to uncover deeper patterns and unspoken user needs',
    narrativeInsight: `your background in ${degree || 'your discipline'}`,
    builderOpportunity: (concept) =>
      `Use qualitative research and pattern-synthesis methods from your ${degree} studies to uncover the deeper user motivations driving your ${concept}.`,
    explorerOpportunity: (concept) =>
      `Apply critical inquiry and comparative analysis from your ${degree} studies to map unmet user needs across ${concept}.`,
  };
}

// ==========================================
// HEADER & FOOTER
// ==========================================

interface HeaderProps {
  screen: Screen;
  onReset: () => void;
}

const Header: React.FC<HeaderProps> = ({ screen, onReset }) => {
  // On Welcome screen, logo is centralised right above the hero title instead of top bar
  if (screen === Screen.Welcome) {
    return null;
  }

  const activeStepMeta = STEP_META[screen];
  const totalSteps = 9;

  return (
    <header className="w-full bg-white/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Lockup */}
        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-3 group focus:outline-none cursor-pointer shrink-0"
          title="Return to start"
        >
          <img
            src="https://i.postimg.cc/d3ck0wcp/Yenko-logo-draft-8-1-1.png"
            alt="Yenko"
            referrerPolicy="no-referrer"
            className="h-10 sm:h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </button>

        {/* Zone 2: 7-Segment Progress Bar */}
        {activeStepMeta ? (
          <div className="flex items-center gap-4 flex-1 max-w-md">
            <div
              className="flex items-center gap-1.5 w-full"
              aria-label={`Step ${activeStepMeta.step} of ${totalSteps}`}
            >
              {Array.from({ length: totalSteps }).map((_, idx) => {
                const stepNum = idx + 1;
                const isCompleted = stepNum < activeStepMeta.step;
                const isCurrent = stepNum === activeStepMeta.step;
                return (
                  <div
                    key={stepNum}
                    className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                      isCompleted
                        ? 'bg-[#10788b]'
                        : isCurrent
                        ? 'bg-[#10788b] ring-4 ring-[#10788b]/15'
                        : 'bg-slate-200'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-mono text-xs font-medium text-slate-400 tabular-nums whitespace-nowrap shrink-0">
              0{activeStepMeta.step} / 0{totalSteps}
            </span>
          </div>
        ) : (
          <div />
        )}

        {/* Zone 3: Quiet Reset Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Start Over
          </button>
        </div>
      </div>
    </header>
  );
};

const Footer: React.FC = () => (
  <footer className="w-full py-6 mt-auto bg-white">
    <div className="max-w-5xl mx-auto px-6 flex items-center justify-center text-xs text-slate-400">
      <span>© 2026 Yenko</span>
    </div>
  </footer>
);

// ==========================================
// BUTTON & KEYCAP COMPONENTS
// ==========================================

interface ButtonProps extends React.PropsWithChildren {
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  variant?: 'primary' | 'secondary' | 'outline';
  className?: string;
  shortcut?: string;
}

const Button: React.FC<ButtonProps> = ({
  children,
  onClick,
  disabled = false,
  type = 'button',
  variant = 'primary',
  className = '',
  shortcut,
}) => {
  const baseClasses =
    'px-6 py-3 font-semibold rounded-xl transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 inline-flex items-center justify-center gap-2.5 text-sm cursor-pointer whitespace-nowrap shrink-0';
  const primaryClasses =
    'bg-[#10788b] text-white hover:bg-[#0d6373] focus-visible:ring-[#10788b] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed shadow-xs active:scale-[0.99]';
  const secondaryClasses =
    'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-slate-300 border border-slate-200 active:scale-[0.99]';
  const outlineClasses =
    'bg-white text-[#10788b] border border-[#10788b]/40 hover:bg-[#10788b]/5 focus-visible:ring-[#10788b] active:scale-[0.99]';

  let variantStyle = primaryClasses;
  if (variant === 'secondary') variantStyle = secondaryClasses;
  if (variant === 'outline') variantStyle = outlineClasses;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${variantStyle} ${className}`}
    >
      {children}
      {shortcut && !disabled && (
        <kbd
          className={`hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded border leading-none ${
            variant === 'primary'
              ? 'bg-white/15 border-white/25 text-white/90'
              : 'bg-slate-100 border-slate-200 text-slate-500'
          }`}
        >
          {shortcut}
        </kbd>
      )}
    </button>
  );
};

// ==========================================
// INTERSTITIAL FOUNDER INSIGHT SCREEN (3.8s MINIMALIST TRANSITION)
// ==========================================

interface InterstitialInsightViewProps {
  emoji: string;
  title?: string;
  insight: string;
  onContinue: () => void;
}

const InterstitialInsightView: React.FC<InterstitialInsightViewProps> = ({
  emoji,
  title = 'Founder Insight',
  insight,
  onContinue,
}) => {
  const onContinueRef = useRef(onContinue);
  onContinueRef.current = onContinue;

  useEffect(() => {
    const autoProceed = setTimeout(() => {
      onContinueRef.current();
    }, 3800);

    return () => {
      clearTimeout(autoProceed);
    };
  }, []);

  return (
    <div className="py-12 sm:py-16 text-center max-w-xl mx-auto space-y-6">
      <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
        <svg
          className="animate-spin w-20 h-20 text-[#10788b] absolute inset-0"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-15"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="2.5"
          />
          <path
            className="opacity-90"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
        <span className="text-3xl apple-emoji animate-scale-pop">
          {emoji}
        </span>
      </div>

      <div className="space-y-3 px-4">
        <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#10788b] bg-[#10788b]/10 px-3.5 py-1 rounded-full">
          {title}
        </span>
        <p
          className="text-slate-900 font-bold text-lg sm:text-xl leading-relaxed max-w-md mx-auto animate-fade-in"
          style={{ textWrap: 'balance' }}
        >
          {insight}
        </p>
      </div>
    </div>
  );
};

// ==========================================
// MAIN APP COMPONENT
// ==========================================

const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>(Screen.Welcome);

  // Screen 1: Name
  const [userName, setUserName] = useState<string>('');

  // Screen 2: Pathway Choice
  const [pathwayChoice, setPathwayChoice] = useState<Pathway | null>(null);

  // Screen 3: Degree Area
  const [degreeArea, setDegreeArea] = useState<string>('');
  const [degreeAreaCustom, setDegreeAreaCustom] = useState<string>('');

  // Screen 4: Branching Context
  const [ideaStage, setIdeaStage] = useState<string>('');
  const [ideaDescription, setIdeaDescription] = useState<string>('');
  const [domainCuriosity, setDomainCuriosity] = useState<string>('');
  const [domainDescription, setDomainDescription] = useState<string>('');

  // Screen 5: Blocker ("What's In Your Way" — Up to 2 choices)
  const [blockers, setBlockers] = useState<string[]>([]);
  const [blockerCustom, setBlockerCustom] = useState<string>('');

  // Screen 6: Past Experience
  const [pastExperience, setPastExperience] = useState<string>('');

  // Screen 7: Skillsets
  const [skillsets, setSkillsets] = useState<string[]>([]);
  const [customSkillset, setCustomSkillset] = useState<string>('');

  // Screen 9: 5 Scenarios
  const [tradeoffIndex, setTradeoffIndex] = useState<number>(0);
  const [tradeoffAnswers, setTradeoffAnswers] = useState<Record<string, 'A' | 'B'>>({});

  // Screen 10: Next Help ("What Would Help Most Next")
  const [nextHelpChoices, setNextHelpChoices] = useState<string[]>([]);

  // Screen 10: Summary
  const [summary, setSummary] = useState<FounderSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Screen 11: Email (Post-reveal)
  const [userEmail, setUserEmail] = useState<string>('');

  // Interstitial Founder Insight between screens
  const [interstitialInsight, setInterstitialInsight] = useState<{
    emoji: string;
    title?: string;
    insight: string;
    nextScreen: Screen;
  } | null>(null);

  // Smooth, calm page transition coordinator
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);

  const changeScreen = (nextScreen: Screen) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setScreen(nextScreen);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsTransitioning(false);
    }, 180);
  };

  const showInsightAndTransition = (
    emoji: string,
    insight: string,
    nextScreen: Screen,
    title = 'Founder Insight'
  ) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      // Advance `screen` to `nextScreen` immediately while showing the interstitial
      // so the previous question is already unmounted and never flashes on exit
      setScreen(nextScreen);
      setInterstitialInsight({ emoji, title, insight, nextScreen });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsTransitioning(false);
    }, 180);
  };

  const handleCompleteInsight = () => {
    setIsTransitioning(true);
    setTimeout(() => {
      setInterstitialInsight(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsTransitioning(false);
    }, 180);
  };

  // Reset entire kiosk state
  const handleReset = () => {
    setIsTransitioning(true);
    setTimeout(() => {
      setUserName('');
      setPathwayChoice(null);
      setDegreeArea('');
      setDegreeAreaCustom('');
      setIdeaStage('');
      setIdeaDescription('');
      setDomainCuriosity('');
      setDomainDescription('');
      setBlockers([]);
      setBlockerCustom('');
      setPastExperience('');
      setSkillsets([]);
      setCustomSkillset('');
      setTradeoffIndex(0);
      setTradeoffAnswers({});
      setNextHelpChoices([]);
      setUserEmail('');
      setInterstitialInsight(null);
      setSummary(null);
      setError(null);
      setLoading(false);
      setScreen(Screen.Welcome);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsTransitioning(false);
    }, 200);
  };

  // Allow reviewing answers without wiping user inputs
  const handleReviewAnswers = () => {
    changeScreen(Screen.ResponseSummary);
  };

  // Score Calculation
  const calculateScores = () => {
    let vision = 0;
    let execution = 0;

    if (pathwayChoice === 'builder' && ideaStage) {
      const scores = SCORING_CONFIG.ideaStage[ideaStage];
      if (scores) {
        vision += scores.vision;
        execution += scores.execution;
      }
    } else if (pathwayChoice === 'explorer' && domainCuriosity) {
      const scores = SCORING_CONFIG.domainCuriosity[domainCuriosity];
      if (scores) {
        vision += scores.vision;
        execution += scores.execution;
      }
    }

    if (pastExperience) {
      const scores = SCORING_CONFIG.pastExperience[pastExperience];
      if (scores) {
        vision += scores.vision;
        execution += scores.execution;
      }
    }

    skillsets.forEach((skill) => {
      const scores = SCORING_CONFIG.skillset[skill];
      if (scores) {
        vision += scores.vision;
        execution += scores.execution;
      }
    });

    TRADEOFF_SCENARIOS.forEach((scenario) => {
      const chosen = tradeoffAnswers[scenario.id];
      if (chosen === 'A') {
        vision += scenario.optionA.vision;
        execution += scenario.optionA.execution;
      } else if (chosen === 'B') {
        vision += scenario.optionB.vision;
        execution += scenario.optionB.execution;
      }
    });

    return { vision, execution };
  };

  // Balanced 4-Quadrant Archetype Matrix
  const getArchetype = (vision: number, execution: number) => {
    const isHighVision = vision >= SCORING_THRESHOLDS.VISION;
    const isHighExecution = execution >= SCORING_THRESHOLDS.EXECUTION;

    if (isHighVision && !isHighExecution) return 'visionaryPioneer';
    if (!isHighVision && isHighExecution) return 'systematicExecutor';
    if (isHighVision && isHighExecution) return 'strategicInnovator';
    return 'growthSeeker';
  };

  // Generate Profile Summary with Paced 3.6s Minimum Loading Experience
  const generateSummary = async () => {
    setLoading(true);
    setError(null);
    setScreen(Screen.Summary);

    const { vision, execution } = calculateScores();
    const profileKey = getArchetype(vision, execution);
    const profileData = FOUNDER_PROFILES[profileKey];

    const effectiveDegree =
      degreeArea === 'Other' && degreeAreaCustom.trim()
        ? degreeAreaCustom.trim()
        : degreeArea || 'your studies';

    const selectedDomainLabel =
      EXPLORER_DOMAIN_OPTIONS.find((d) => d.value === domainCuriosity)?.label ||
      domainCuriosity ||
      'new problem spaces';

    // Smartly summarise their idea so we never parrot a long sentence word-for-word
    const summarisedConcept =
      pathwayChoice === 'builder'
        ? summariseIdeaNaturally(ideaDescription, 'early project idea')
        : domainDescription.trim()
        ? summariseIdeaNaturally(domainDescription, selectedDomainLabel.toLowerCase())
        : selectedDomainLabel.toLowerCase();

    const qualitativeAnchor =
      pathwayChoice === 'builder'
        ? ideaDescription.trim() || `Working on ${ideaStage || 'an early idea'}`
        : domainDescription.trim() || `Exploring ideas around ${selectedDomainLabel}`;

    const pathwayDescription =
      pathwayChoice === 'builder'
        ? `The Builder (Stage: ${ideaStage || 'In progress'})`
        : `The Explorer (Interest: ${selectedDomainLabel})`;

    const effectiveSkillsets = skillsets.map((s) =>
      s === 'Other' && customSkillset.trim() ? customSkillset.trim() : s
    );

    const effectiveBlockers = blockers.map((b) =>
      b === 'Something else' && blockerCustom.trim() ? blockerCustom.trim() : b
    );
    const effectiveBlocker =
      effectiveBlockers.length > 0 ? effectiveBlockers.join(', ') : 'Knowing where to start';

    const answersPayload = {
      userName,
      pathwayChoice,
      degreeArea: effectiveDegree,
      ideaStage: pathwayChoice === 'builder' ? ideaStage : undefined,
      ideaDescription: pathwayChoice === 'builder' ? ideaDescription : undefined,
      summarisedConcept,
      domainCuriosity: pathwayChoice === 'explorer' ? selectedDomainLabel : undefined,
      domainDescription: pathwayChoice === 'explorer' ? domainDescription : undefined,
      blocker: effectiveBlocker,
      pastExperience,
      skillsets: effectiveSkillsets,
      superpower: effectiveSkillsets.join(', '),
      customSkillset: customSkillset.trim() || undefined,
      tradeoffAnswers,
      nextHelpChoices,
    };

    const defaultClassicRoutes =
      pathwayChoice === 'builder'
        ? [
            {
              title: 'Rapid Prototype Testing',
              rationale: `Put a 1-page prototype in front of 5 target users this week to see what resonates.`,
              whyItFits: `Testing rough, clickable or paper versions of your concept directly with potential users to observe real reactions before writing extensive code. For your project, this bridges your studies with early founder execution by ensuring you build what people actually need.`,
              firstStep: `Sketch 3 core screens on paper and ask 3 peers to walk through them.`,
              resource: `The Mom Test by Rob Fitzpatrick`,
            },
            {
              title: 'Customer Problem Discovery',
              rationale: 'Uncover real pain points so you solve genuine friction rather than guessed needs.',
              whyItFits: `Running open-ended, non-leading conversations to uncover the unvarnished day-to-day frustrations users face. This fits your background by replacing assumptions with authentic user evidence before committing resources.`,
              firstStep: `Conduct 3 short informal 15-minute conversations around their current workarounds.`,
              resource: `Talking to Humans by Giff Constable`,
            },
          ]
        : [
            {
              title: 'Domain Landscape Mapping',
              rationale: `Map existing tools in this space to pinpoint gaps left unserved.`,
              whyItFits: `Analysing adjacent solutions, market gaps, and workarounds that users currently rely on. This channels your curiosity into concrete market understanding, helping you identify overlooked opportunities.`,
              firstStep: `List 5 organisations solving adjacent problems and highlight their shortcomings.`,
              resource: `Blue Ocean Strategy by W. Chan Kim`,
            },
            {
              title: 'Low-Pressure Pilot Project',
              rationale: `Run a tiny weekend experiment to test interest without high stakes.`,
              whyItFits: `Launching a minimal, zero-risk experiment (like a curated resource list or simple landing page) to measure genuine interest. This fits your exploratory phase by turning ideas into low-stakes real-world feedback.`,
              firstStep: `Create a simple Typeform or Notion page and share with 10 people in your network.`,
              resource: `Sprint by Jake Knapp`,
            },
          ];

    const defaultNonLinearRoutes =
      pathwayChoice === 'builder'
        ? [
            {
              title: 'Everyday Habit Mechanics',
              rationale: 'Design subtle feedback loops so users return naturally without intrusive push notifications.',
              whyItFits: `Studying the behavioral triggers, routine actions, and intrinsic feedback loops that make a product an effortless daily habit. For your project, this elevates technical execution by designing intuitive engagement rather than relying on noisy notifications.`,
              firstStep: `Identify the single moment of immediate gratification in your user journey.`,
              resource: `Hooked by Nir Eyal`,
            },
            {
              title: 'Biomimicry & Systems Thinking',
              rationale: 'Borrow self-organising mechanisms from natural systems to streamline operations.',
              whyItFits: `Examining how self-organising natural systems and circular feedback loops manage complex relationships. This provides an unconventional lens for designing resilient operations that competitors miss.`,
              firstStep: `Diagram the circular feedback loops between your users and suppliers.`,
              resource: `Thinking in Systems by Donella Meadows`,
            },
          ]
        : [
            {
              title: 'Niche Community Architecture',
              rationale: 'Gather enthusiasts around a shared curiosity before formalising a commercial product.',
              whyItFits: `Curating a small, passionate circle of peers around a shared problem before defining a formal product. This fits your exploration by cultivating an engaged community of co-creators who inform your direction.`,
              firstStep: `Start a curated monthly newsletter or Discord for 10 passionate peers.`,
              resource: `The Art of Gathering by Priya Parker`,
            },
            {
              title: 'Behavioral Economics Loops',
              rationale: 'Apply micro-incentives to turn passive observers into active co-creators.',
              whyItFits: `Understanding cognitive heuristics, choice architecture, and subtle micro-incentives that guide decision-making. This fits your background by uncovering creative, psychology-backed distribution and adoption strategies.`,
              firstStep: `Map 1 small friction point where a tiny reward sparks participation.`,
              resource: `Nudge by Richard Thaler and Cass Sunstein`,
            },
          ];

    const primarySuperpower =
      (customSkillset.trim() || skillsets[0] || 'problem-solving').toLowerCase();

    const experienceContext =
      pastExperience === 'First attempt'
        ? 'As a first-time founder'
        : pastExperience === 'Launched something'
        ? 'Leveraging your prior launch experience'
        : pastExperience === 'Always building'
        ? 'Capitalising on your habit of continuous prototyping'
        : 'Turning your unfinished creative projects into momentum';

    const effectiveNextHelp =
      nextHelpChoices.length > 0 ? nextHelpChoices.join(', ') : 'Step-by-step roadmap and peer community';

    const schoolOfThinking = getAcademicSchoolOfThinking(effectiveDegree);

    // Deeply personalised, dynamic opportunities engine grounded in their Subject's School of Thinking
    const generatePersonalisedOpportunities = (conceptHandle: string): string[] => {
      const opps: string[] = [];

      // Factor 1: Specific Methodology from their Academic School of Thinking
      opps.push(
        pathwayChoice === 'builder'
          ? schoolOfThinking.builderOpportunity(conceptHandle)
          : schoolOfThinking.explorerOpportunity(conceptHandle)
      );

      // Factor 2: Concrete Counter-Strategy to their Biggest Blocker
      if (effectiveBlocker.includes('start')) {
        opps.push(
          `Overcome starting inertia: strip your ${conceptHandle} down to its single most essential user action and sketch it on one page in under 20 minutes.`
        );
      } else if (effectiveBlocker.includes('good idea') || effectiveBlocker.includes('want')) {
        opps.push(
          `Test genuine demand using ${schoolOfThinking.testingLens}: run three 10-minute discovery chats without pitching your solution first.`
        );
      } else if (effectiveBlocker.includes('skills')) {
        opps.push(
          `Bridge know-how gaps: lead with your strength in ${primarySuperpower} and pair up with a complementary builder from a campus tech or design society.`
        );
      } else if (effectiveBlocker.includes('time')) {
        opps.push(
          `Fit progress around university deadlines: protect two focused 30-minute blocks each week dedicated purely to testing your ${conceptHandle} with peers.`
        );
      } else if (effectiveBlocker.includes('people')) {
        opps.push(
          `Attract collaborators: share a short breakdown of the problem behind your ${conceptHandle} in student founder or departmental channels.`
        );
      } else {
        opps.push(
          `Build confidence through small, low-stakes tests: share a rough early draft of your ${conceptHandle} with one trusted friend for honest feedback.`
        );
      }

      // Factor 3: Practical Lever for their Desired Next Support
      const nhStr = effectiveNextHelp.toLowerCase();
      if (nhStr.includes('roadmap')) {
        opps.push(
          `Map a 30-day milestone: define the single user behaviour that proves your ${conceptHandle} works, and work backwards to this week's first test.`
        );
      } else if (nhStr.includes('finding people') || nhStr.includes('build with')) {
        opps.push(
          `Bring a 1-page visual summary of your ${conceptHandle} to the next student entrepreneurship mixer or society channel to spark concrete co-founder conversations.`
        );
      } else if (nhStr.includes('grant') || nhStr.includes('funding')) {
        opps.push(
          `Explore university enterprise awards and student micro-grants (£500–£2,000 equity-free) by framing the real-world problem and student demand for your ${conceptHandle}.`
        );
      } else if (nhStr.includes('mentor') || nhStr.includes('talking')) {
        opps.push(
          `Book a 20-minute chat with an alumni founder or university enterprise mentor to pressure-test the single riskiest assumption behind your ${conceptHandle}.`
        );
      } else if (nhStr.includes('resource') || nhStr.includes('guide')) {
        opps.push(
          `Master core customer discovery: dive into the recommended frameworks in 'Areas to Explore Next' below to run clean, bias-free user interviews.`
        );
      } else if (nhStr.includes('shaping') || nhStr.includes('finding')) {
        opps.push(
          `Sharpen your concept: run three 10-minute problem-discovery chats without pitching your solution to pinpoint the exact friction worth solving.`
        );
      } else {
        opps.push(
          `${experienceContext}, run a focused 48-hour experiment testing the single biggest assumption behind your ${conceptHandle}.`
        );
      }

      return opps.slice(0, 3);
    };

    const defaultOpportunities = generatePersonalisedOpportunities(summarisedConcept);

    const defaultUnlocks = [
      'Focus on validating your single riskiest assumption before building extra features.',
      'Share your early thoughts with 3 trusted peers — real conversations accelerate clarity.',
    ];

    const createFallbackSummary = (): FounderSummary => {
      const tailoredNarrative =
        pathwayChoice === 'builder'
          ? `Drawing on ${schoolOfThinking.narrativeInsight} gives you a natural advantage as a ${profileData.name} when shaping your ${summarisedConcept}. Your strength in ${primarySuperpower} brings clarity and pace to early decisions, while ${schoolOfThinking.testingLens} will help you build a higher-quality product that genuinely resonates with real people.`
          : `Combining ${schoolOfThinking.narrativeInsight} with a ${profileData.name} approach gives you a distinctive lens for exploring ${summarisedConcept}. Your natural strength in ${primarySuperpower} lets you turn curiosity into low-pressure experiments, using ${schoolOfThinking.testingLens} to spot what people truly need.`;

      return {
        profileName: profileData.name,
        profileKey,
        emoji: profileData.emoji,
        color: profileData.color,
        description: profileData.logicSummary,
        coreStrengths: profileData.coreStrengths,
        visionScore: vision,
        executionScore: execution,
        stageGreeting: `Hey ${userName}, here is your Founder Profile! 🚀\nConnecting your studies in ${effectiveDegree} with your ${summarisedConcept}`,
        stageArchetype: `You match the '${profileData.name}' style ${profileData.emoji}`,
        stageNarrative: tailoredNarrative,
        stageStrengths: profileData.coreStrengths.slice(0, 3),
        stageOpportunities: defaultOpportunities,
        stageMindful: defaultUnlocks,
        nextUnlocks: defaultUnlocks,
        firstStepThisWeek: {
          action: `Outline a 1-page concept sheet and ask 3 coursemates what they find hardest about this space.`,
          timeEstimate: '~30 mins',
        },
        stageAreas: defaultOpportunities,
        classicRoutes: defaultClassicRoutes,
        nonLinearRoutes: defaultNonLinearRoutes,
        ventureAnchor: summarisedConcept,
        isFallback: true,
      };
    };

    // Deliberate 3.6s minimum wait so the animated transition builds anticipation
    const minWaitPromise = new Promise<void>((resolve) => {
      setTimeout(resolve, 3600);
    });

    // 12s generous ceiling so Gemini API call has plenty of time to succeed
    const timeoutPromise = new Promise<'timeout'>((resolve) => {
      setTimeout(() => resolve('timeout'), 12000);
    });

    const aiPromise = (async (): Promise<string | null> => {
      try {
        const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY || '';
        if (!apiKey) return null;

        const effectiveSuperpower = (customSkillset.trim() || skillsets.join(', ') || 'Problem-solving');

        const prompt = SUMMARY_PROMPT_TEMPLATE.replace(/{USER_NAME}/g, userName)
          .replace(/{DEGREE_AREA}/g, effectiveDegree)
          .replace(/{ACADEMIC_METHODOLOGY}/g, schoolOfThinking.methodology)
          .replace(/{ACADEMIC_TESTING_LENS}/g, schoolOfThinking.testingLens)
          .replace(/{PATHWAY_TYPE}/g, pathwayChoice === 'builder' ? 'Builder' : 'Explorer')
          .replace(/{PATHWAY_DESCRIPTION}/g, pathwayDescription)
          .replace(/{VENTURE_OR_DOMAIN}/g, summarisedConcept)
          .replace(/{QUALITATIVE_ANCHOR}/g, qualitativeAnchor)
          .replace(/{SUPERPOWER}/g, effectiveSuperpower)
          .replace(/{BLOCKER}/g, effectiveBlocker)
          .replace(/{NEXT_HELP}/g, effectiveNextHelp)
          .replace(/{PROFILE_NAME}/g, profileData.name)
          .replace(/{PROFILE_EMOJI}/g, profileData.emoji)
          .replace(/{LOGIC_SUMMARY}/g, profileData.logicSummary)
          .replace(/{VISION_SCORE}/g, vision.toString())
          .replace(/{EXECUTION_SCORE}/g, execution.toString())
          .replace(/{STATIC_STRENGTHS}/g, profileData.coreStrengths.join(', '))
          .replace('{ANSWERS_JSON}', JSON.stringify(answersPayload, null, 2));

        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });

        return response.text ? response.text.trim() : null;
      } catch (err) {
        console.warn('AI summary call error, using deterministic profile fallback:', err);
        return null;
      }
    })();

    try {
      const [result] = await Promise.all([
        Promise.race([aiPromise, timeoutPromise]),
        minWaitPromise,
      ]);

      let finalSummary: FounderSummary;

      if (result === 'timeout' || !result) {
        finalSummary = createFallbackSummary();
        setSummary(finalSummary);
      } else {
        const responseText = result;

        // Parse optional Stage 0 natural concept handle from AI
        const rawStage0Handle = responseText
          .match(/\[STAGE 0:\s*CONCEPT_HANDLE\](.*?)(?=\[STAGE|$)/is)?.[1]
          ?.replace(/^\s*[\*\-]\s*/, '')
          ?.replace(/^["'`]|["'`]$/g, '')
          ?.replace(/^(your|a|an|the)\s+/i, '')
          ?.replace(/[.!?]+$/, '')
          ?.trim();
        const resolvedConceptHandle =
          rawStage0Handle &&
          rawStage0Handle.split(/\s+/).length <= 6 &&
          !rawStage0Handle.includes('[') &&
          !rawStage0Handle.toLowerCase().includes('stage')
            ? rawStage0Handle.toLowerCase()
            : summarisedConcept;

        const stageGreeting =
          responseText.match(/\[STAGE 1: GREETING\](.*?)(?=\[STAGE|$)/s)?.[1]?.trim() ||
          `Hey ${userName}, here is your Founder Profile! 🚀\nConnecting your studies in ${effectiveDegree} with your ${resolvedConceptHandle}`;
        const stageArchetype =
          responseText.match(/\[STAGE 2: ARCHETYPE\](.*?)(?=\[STAGE|$)/s)?.[1]?.trim() ||
          `You match the '${profileData.name}' style ${profileData.emoji}`;
        const stageNarrative =
          responseText.match(/\[STAGE 3: NARRATIVE\](.*?)(?=\[STAGE|$)/s)?.[1]?.trim() ||
          `Drawing on ${schoolOfThinking.narrativeInsight} gives you a strong foundation as a ${profileData.name} for shaping your ${resolvedConceptHandle}.`;

        const parseBullets = (block?: string) =>
          block
            ? block
                .split('*')
                .map((s) => s.trim())
                .filter(Boolean)
            : [];

        const parsedStrengths = parseBullets(
          responseText.match(/\[STAGE 4: STRENGTHS\](.*?)(?=\[STAGE|$)/s)?.[1]?.trim()
        );
        const stageStrengths =
          parsedStrengths.length > 0 ? parsedStrengths : profileData.coreStrengths.slice(0, 3);

        const parsedOpportunities = parseBullets(
          responseText.match(/\[STAGE 5: OPPORTUNITIES\](.*?)(?=\[STAGE|$)/s)?.[1]?.trim()
        );
        const stageOpportunities =
          parsedOpportunities.length > 0 ? parsedOpportunities : defaultOpportunities;

        const parsedUnlocks = parseBullets(
          responseText.match(/\[STAGE 6:\s*(?:KEY FOCUS AREAS|NEXT UNLOCKS|MINDFUL)\](.*?)(?=\[STAGE|$)/is)?.[1]?.trim()
        ).map((u) => u.replace(/^your next unlock:?\s*/i, '').trim());
        const nextUnlocks = parsedUnlocks.length > 0 ? parsedUnlocks : defaultUnlocks;

        const parse4PartRoutes = (blockText?: string, defaultItems?: PathwayRecommendation[]) => {
          if (!blockText) return defaultItems || [];
          const items = blockText
            .split('\n')
            .map((line) => line.replace(/^\s*\*\s*/, '').trim())
            .filter(Boolean)
            .map((line) => {
              const parts = line.split('|').map((p) => p.trim());
              const title = parts[0] || 'Learning Area';
              let whyItFits = '';
              let firstStep = '';
              let resource = '';
              let rationale = parts.slice(1).join(' · ');

              for (const part of parts.slice(1)) {
                if (/^(?:key area of research|what it is & why it fits|why it fits|key area|research):/i.test(part)) {
                  whyItFits = part.replace(/^(?:key area of research|what it is & why it fits|why it fits|key area|research):/i, '').trim();
                } else if (/^first step:/i.test(part)) {
                  firstStep = part.replace(/^first step:/i, '').trim();
                } else if (/^(?:resource|book):/i.test(part)) {
                  resource = part.replace(/^(?:resource|book):/i, '').trim();
                }
              }

              return {
                title,
                rationale: rationale || 'Practical learning area for your founder style.',
                whyItFits: whyItFits || parts[1] || 'Key area of research connecting your studies and founder execution.',
                firstStep: firstStep || parts[2] || 'Start with a simple conversation with 3 peers.',
                resource: resource || parts[3] || 'Recommended startup framework or case study.',
              };
            })
            .slice(0, 2);

          return items.length > 0 ? items : (defaultItems || []);
        };

        const classicBlock = (
          responseText.match(/\[STAGE 7:\s*(?:ESSENTIALS|CLASSIC(?: ROUTES)?)\](.*?)(?=\[STAGE|$)/is)?.[1] ||
          responseText.match(/\[STAGE 7:.*?\](.*?)(?=\[STAGE|$)/is)?.[1]
        )?.trim();
        const nonLinearBlock = (
          responseText.match(/\[STAGE 8:\s*(?:EXPAND & EXPLORE|NON-LINEAR(?: ROUTES)?)\](.*?)(?=\[STAGE|$)/is)?.[1] ||
          responseText.match(/\[STAGE 8:.*?\](.*?)(?=\[STAGE|$)/is)?.[1]
        )?.trim();

        const classicRoutes = parse4PartRoutes(classicBlock, defaultClassicRoutes);
        const nonLinearRoutes = parse4PartRoutes(nonLinearBlock, defaultNonLinearRoutes);

        const firstStepBlock = responseText
          .match(/\[STAGE 9:\s*FIRST STEP THIS WEEK\](.*?)(?=\[STAGE|$)/is)?.[1]
          ?.trim();
        
        const matchedBlockerObj = BLOCKER_OPTIONS.find((b) => blockers.includes(b.value));
        let firstStepThisWeek = {
          action: matchedBlockerObj?.firstStepAction || `Outline a 1-page concept sheet and ask 3 coursemates what they find hardest about this space.`,
          timeEstimate: matchedBlockerObj?.firstStepTime || '~30 mins',
        };
        if (firstStepBlock) {
          const cleanLine = firstStepBlock.replace(/^\s*\*\s*/, '').trim();
          const [act, time] = cleanLine.split('|').map((s) => s.trim());
          if (act) {
            firstStepThisWeek = {
              action: act,
              timeEstimate: time || matchedBlockerObj?.firstStepTime || '~30 mins',
            };
          }
        }

        finalSummary = {
          profileName: profileData.name,
          profileKey,
          emoji: profileData.emoji,
          color: profileData.color,
          description: profileData.logicSummary,
          coreStrengths: profileData.coreStrengths,
          visionScore: vision,
          executionScore: execution,
          stageGreeting,
          stageArchetype,
          stageNarrative,
          stageStrengths,
          stageOpportunities,
          stageMindful: nextUnlocks,
          nextUnlocks,
          firstStepThisWeek,
          stageAreas: stageOpportunities,
          classicRoutes,
          nonLinearRoutes,
          ventureAnchor: resolvedConceptHandle,
          isFallback: false,
        };
        setSummary(finalSummary);
      }

      // Automatically save assessment responses to Web3Forms in the background
      submitAssessmentToWeb3Forms(finalSummary, '');
    } catch {
      const fallback = createFallbackSummary();
      setSummary(fallback);
      submitAssessmentToWeb3Forms(fallback, '');
    } finally {
      setLoading(false);
    }
  };

  // Send complete assessment data to Web3Forms
  const submitAssessmentToWeb3Forms = async (
    currentSummary: FounderSummary | null,
    emailOverride?: string,
    pdfBlob?: Blob | null
  ): Promise<boolean> => {
    try {
      const effectiveDegree =
        degreeArea === 'Other' && degreeAreaCustom.trim()
          ? degreeAreaCustom.trim()
          : degreeArea || 'Not specified';

      const selectedDomainLabel =
        EXPLORER_DOMAIN_OPTIONS.find((d) => d.value === domainCuriosity)?.label ||
        domainCuriosity ||
        'Not specified';

      const { vision, execution } = calculateScores();
      const finalEmail = (emailOverride ?? userEmail).trim();

      const scenarioReadable = TRADEOFF_SCENARIOS.map((sc) => {
        const ch = tradeoffAnswers[sc.id];
        const chosenOpt = ch === 'A' ? sc.optionA : ch === 'B' ? sc.optionB : null;
        return `${sc.title}: ${chosenOpt ? `${chosenOpt.label} (${ch})` : 'Unanswered'}`;
      }).join(' | ');

      const formData = new FormData();
      formData.append('access_key', 'a428a6d7-1487-45a4-bead-05f98eb7781f');
      formData.append(
        'subject',
        `Yenko Assessment: ${userName || 'Student'} — ${currentSummary?.profileName || 'Founder Profile'}${finalEmail ? ` (${finalEmail})` : ''}`
      );
      formData.append('from_name', 'Yenko Assessment');
      formData.append('name', userName || 'Anonymous');
      formData.append('email', finalEmail || 'no-email-provided@yenko.assessment');

      // Individual structured fields so they show cleanly in your Web3Forms email table
      formData.append('Pathway', pathwayChoice === 'builder' ? 'The Builder' : 'The Explorer');
      formData.append('Study_Area', effectiveDegree);
      if (pathwayChoice === 'builder') {
        formData.append('Idea_Stage', ideaStage || 'Not specified');
        formData.append('Idea_Description', ideaDescription || 'Not specified');
      } else {
        formData.append('Exploration_Domain', selectedDomainLabel);
        formData.append('Exploration_Notes', domainDescription || 'None');
      }
      const effectiveSkillsets = skillsets.map((s) =>
        s === 'Other' && customSkillset.trim() ? customSkillset.trim() : s
      );

      const effectiveBlockers = blockers.map((b) =>
        b === 'Something else' && blockerCustom.trim() ? blockerCustom.trim() : b
      );
      const blockerText = effectiveBlockers.join(', ') || 'Not specified';

      formData.append('Blocker', blockerText);
      if (blockerCustom.trim()) {
        formData.append('Blocker_Custom', blockerCustom.trim());
      }
      formData.append('Past_Experience', pastExperience || 'Not specified');
      formData.append('Selected_Skills', effectiveSkillsets.join(', ') || 'None');
      formData.append('Superpower', effectiveSkillsets.join(', ') || 'None');
      if (customSkillset.trim()) {
        formData.append('Custom_Skillset', customSkillset.trim());
      }
      formData.append('Scenario_Choices', scenarioReadable);
      formData.append('Next_Help_Choices', nextHelpChoices.join(', ') || 'None');
      formData.append('Vision_Score', String(vision));
      formData.append('Execution_Score', String(execution));
      formData.append('Matched_Archetype', currentSummary?.profileName || 'Unknown');

      // Comprehensive formatted message body
      const fullReport = [
        `Name: ${userName}`,
        `Email: ${finalEmail || 'Not provided yet (initial profile reveal)'}`,
        `Pathway: ${pathwayChoice === 'builder' ? 'The Builder' : 'The Explorer'}`,
        `Study Area: ${effectiveDegree}`,
        pathwayChoice === 'builder'
          ? `Idea Stage: ${ideaStage}\nIdea Description: ${ideaDescription}`
          : `Curiosity Space: ${selectedDomainLabel}\nExploration Notes: ${domainDescription || 'None'}`,
        `Past Experience: ${pastExperience}`,
        `Blocker / In Your Way: ${blockerText}`,
        `Selected Skills (Superpower): ${effectiveSkillsets.join(', ')}`,
        customSkillset.trim() ? `Custom Skill: ${customSkillset.trim()}` : null,
        `Scenario Answers: ${scenarioReadable}`,
        `Next Support Needed: ${nextHelpChoices.join(', ') || 'Not specified'}`,
        `Scores: Vision = ${vision}, Execution = ${execution}`,
        `Matched Archetype: ${currentSummary?.profileName} ${currentSummary?.emoji || ''}`,
        `Narrative Summary: ${currentSummary?.stageNarrative || ''}`,
      ].filter(Boolean).join('\n\n');

      formData.append('message', fullReport);

      if (pdfBlob) {
        const safeName = (userName || 'Student').replace(/[^a-zA-Z0-9]/g, '-');
        formData.append('attachment', pdfBlob, `${safeName}-Yenko-Founder-Profile.pdf`);
      }

      let response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData,
      });

      let data = await response.json();

      // If Web3Forms failed because the plan doesn't support file attachments, retry without attachment
      if (!data.success && pdfBlob) {
        formData.delete('attachment');
        response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          body: formData,
        });
        data = await response.json();
      }

      return Boolean(data.success);
    } catch (err) {
      console.warn('Web3Forms submission warning:', err);
      return false;
    }
  };

  // --- SCREEN DISPATCHER ---

  const renderScreen = () => {
    const effectiveDegree =
      degreeArea === 'Other' && degreeAreaCustom.trim()
        ? degreeAreaCustom.trim()
        : degreeArea;

    switch (screen) {
      case Screen.Welcome:
        return <WelcomeScreen onStart={() => changeScreen(Screen.Name)} />;

      case Screen.Name:
        return (
          <NameScreen
            userName={userName}
            setUserName={setUserName}
            onNext={() => changeScreen(Screen.Fork)}
            onBack={() => changeScreen(Screen.Welcome)}
          />
        );

      case Screen.Fork:
        return (
          <PathwayForkScreen
            userName={userName}
            selectedPathway={pathwayChoice}
            onSelectPathway={(p) => setPathwayChoice(p)}
            onNext={() => changeScreen(Screen.DegreeArea)}
            onBack={() => changeScreen(Screen.Name)}
          />
        );

      case Screen.DegreeArea:
        return (
          <DegreeAreaScreen
            degreeArea={degreeArea}
            setDegreeArea={setDegreeArea}
            degreeAreaCustom={degreeAreaCustom}
            setDegreeAreaCustom={setDegreeAreaCustom}
            onNext={() => changeScreen(Screen.ContextCheck)}
            onBack={() => changeScreen(Screen.Fork)}
          />
        );

      case Screen.ContextCheck:
        return (
          <ContextCheckScreen
            pathway={pathwayChoice || 'builder'}
            ideaStage={ideaStage}
            setIdeaStage={setIdeaStage}
            ideaDescription={ideaDescription}
            setIdeaDescription={setIdeaDescription}
            domainCuriosity={domainCuriosity}
            setDomainCuriosity={setDomainCuriosity}
            domainDescription={domainDescription}
            setDomainDescription={setDomainDescription}
            onNext={() => {
              const selected = pathwayChoice === 'builder'
                ? BUILDER_STAGE_OPTIONS.find((opt) => opt.value === ideaStage)
                : EXPLORER_DOMAIN_OPTIONS.find((opt) => opt.value === domainCuriosity);
              if (selected?.insight) {
                showInsightAndTransition(
                  selected.emoji || (pathwayChoice === 'builder' ? '💡' : '🗺️'),
                  selected.insight,
                  Screen.Blocker
                );
              } else {
                changeScreen(Screen.Blocker);
              }
            }}
            onBack={() => changeScreen(Screen.DegreeArea)}
          />
        );

      case Screen.Blocker:
        return (
          <BlockerScreen
            blockers={blockers}
            setBlockers={setBlockers}
            blockerCustom={blockerCustom}
            setBlockerCustom={setBlockerCustom}
            onNext={() => {
              const primaryBlocker = blockers[0];
              const selectedObj = BLOCKER_OPTIONS.find((b) => b.value === primaryBlocker);
              if (selectedObj?.insight) {
                showInsightAndTransition(
                  selectedObj.emoji || '💡',
                  selectedObj.insight,
                  Screen.PastExperience
                );
              } else if (blockers.includes('Something else')) {
                showInsightAndTransition(
                  '💡',
                  'Every founder faces unique obstacles early on — naming what is in your way is the first step to breaking it into small, solvable experiments.',
                  Screen.PastExperience
                );
              } else {
                changeScreen(Screen.PastExperience);
              }
            }}
            onBack={() => changeScreen(Screen.ContextCheck)}
          />
        );

      case Screen.PastExperience:
        return (
          <PastExperienceScreen
            pastExperience={pastExperience}
            setPastExperience={setPastExperience}
            onNext={() => {
              const selected = PAST_EXPERIENCE_OPTIONS.find((p) => p.value === pastExperience);
              if (selected?.insight) {
                showInsightAndTransition(
                  selected.emoji || '🌱',
                  selected.insight,
                  Screen.Skillsets
                );
              } else {
                changeScreen(Screen.Skillsets);
              }
            }}
            onBack={() => changeScreen(Screen.Blocker)}
          />
        );

      case Screen.Skillsets:
        return (
          <SkillsetsScreen
            skillsets={skillsets}
            setSkillsets={setSkillsets}
            customSkillset={customSkillset}
            setCustomSkillset={setCustomSkillset}
            onNext={(insightObj) => {
              if (insightObj) {
                showInsightAndTransition(
                  insightObj.icon,
                  insightObj.text,
                  Screen.ScenariosIntro,
                  insightObj.title
                );
              } else {
                changeScreen(Screen.ScenariosIntro);
              }
            }}
            onBack={() => changeScreen(Screen.PastExperience)}
          />
        );

      case Screen.ScenariosIntro:
        return (
          <ScenariosIntroScreen
            userName={userName}
            onStartScenarios={() => {
              setTradeoffIndex(0);
              changeScreen(Screen.Tradeoffs);
            }}
            onBack={() => changeScreen(Screen.Skillsets)}
          />
        );

      case Screen.Tradeoffs:
        return (
          <TradeoffsScreen
            tradeoffIndex={tradeoffIndex}
            setTradeoffIndex={setTradeoffIndex}
            tradeoffAnswers={tradeoffAnswers}
            setTradeoffAnswers={setTradeoffAnswers}
            onComplete={() => changeScreen(Screen.NextHelp)}
            onBackToIntro={() => changeScreen(Screen.ScenariosIntro)}
          />
        );

      case Screen.NextHelp:
        return (
          <NextHelpScreen
            nextHelpChoices={nextHelpChoices}
            setNextHelpChoices={setNextHelpChoices}
            onNext={() => changeScreen(Screen.ResponseSummary)}
            onBack={() => {
              setTradeoffIndex(TRADEOFF_SCENARIOS.length - 1);
              changeScreen(Screen.Tradeoffs);
            }}
          />
        );

      case Screen.ResponseSummary:
        return (
          <ResponseSummaryScreen
            userName={userName}
            pathwayChoice={pathwayChoice || 'builder'}
            degreeArea={effectiveDegree}
            ideaStage={ideaStage}
            ideaDescription={ideaDescription}
            domainCuriosity={domainCuriosity}
            domainDescription={domainDescription}
            blockers={blockers}
            blockerCustom={blockerCustom}
            pastExperience={pastExperience}
            skillsets={skillsets}
            customSkillset={customSkillset}
            tradeoffAnswers={tradeoffAnswers}
            nextHelpChoices={nextHelpChoices}
            onReveal={generateSummary}
            onBack={() => changeScreen(Screen.NextHelp)}
          />
        );

      case Screen.Summary:
        return (
          <SummaryScreen
            summary={summary}
            loading={loading}
            error={error}
            userName={userName}
            degreeArea={effectiveDegree}
            conceptAnchor={summary?.ventureAnchor || (pathwayChoice === 'builder' ? ideaDescription : domainDescription) || 'Early Exploration'}
            pathwayChoice={pathwayChoice || 'builder'}
            onContinueToEmail={() => changeScreen(Screen.Email)}
            onReset={handleReset}
            onReviewAnswers={handleReviewAnswers}
          />
        );

      case Screen.Email:
        return (
          <EmailScreen
            userName={userName}
            degreeArea={effectiveDegree}
            conceptAnchor={summary?.ventureAnchor || (pathwayChoice === 'builder' ? ideaDescription : domainDescription) || 'Early Exploration'}
            pathwayChoice={pathwayChoice || 'builder'}
            userEmail={userEmail}
            setUserEmail={setUserEmail}
            summary={summary}
            onSubmitEmail={(email, pdfBlob) => submitAssessmentToWeb3Forms(summary, email, pdfBlob)}
            onBackToProfile={() => changeScreen(Screen.Summary)}
            onReset={handleReset}
          />
        );

      default:
        return <WelcomeScreen onStart={() => changeScreen(Screen.Name)} />;
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans text-slate-900">
      <Header screen={screen} onReset={handleReset} />
      <main className="w-full max-w-4xl mx-auto flex-grow flex items-center justify-center px-4 py-8 md:py-12">
        <div
          key={interstitialInsight ? 'interstitial-insight' : screen}
          className={`w-full transition-all duration-300 ${
            isTransitioning ? 'animate-page-exit pointer-events-none' : 'animate-page-enter'
          }`}
        >
          {interstitialInsight ? (
            <InterstitialInsightView
              emoji={interstitialInsight.emoji}
              title={interstitialInsight.title}
              insight={interstitialInsight.insight}
              onContinue={handleCompleteInsight}
            />
          ) : (
            renderScreen()
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

// ==========================================
// STAGE 1 — SCREEN 0: MINIMALIST HOMEPAGE
// ==========================================

interface WelcomeScreenProps {
  onStart: () => void;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onStart }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        onStart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart]);

  return (
    <div className="w-full animate-fade-in max-w-xl mx-auto text-center">
      <div className="py-10 sm:py-14 space-y-6">
        {/* Centralised Yenko Logo right above the Main Hero Title */}
        <div className="flex justify-center mb-3">
          <img
            src="https://i.postimg.cc/d3ck0wcp/Yenko-logo-draft-8-1-1.png"
            alt="Yenko Logo"
            referrerPolicy="no-referrer"
            className="h-16 sm:h-20 w-auto object-contain"
          />
        </div>

        {/* Main Hero Title & Concise Single-Line Description */}
        <div className="space-y-3">
          <h1
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Find your creative <span className="text-[#10788b]">founder edge.</span>
          </h1>
          <p className="text-slate-500 text-base sm:text-lg max-w-lg mx-auto">
            Discover your strengths and opportunities as an early founder.
          </p>
        </div>

        {/* Clean 'Start' CTA */}
        <div className="pt-4 flex items-center justify-center">
          <Button onClick={onStart} className="py-3.5 px-10 text-base rounded-2xl">
            <span>Start</span>
            <ArrowRightIcon className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// NAME ONBOARDING
// ==========================================

interface NameScreenProps {
  userName: string;
  setUserName: (val: string) => void;
  onNext: () => void;
  onBack: () => void;
}

const NameScreen: React.FC<NameScreenProps> = ({ userName, setUserName, onNext, onBack }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (userName.trim()) {
      onNext();
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto py-6 sm:py-10 animate-fade-in">
      <div className="mb-8 text-center space-y-2">
        <h2
          className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#10788b] tracking-tight flex items-center justify-center gap-2"
          style={{ textWrap: 'balance' }}
        >
          <span>Hey, Creative</span>
          <span className="apple-emoji">👋</span>
        </h2>
        <p className="text-lg sm:text-xl font-medium text-slate-600">
          What should we call you?
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div>
          <label htmlFor="user-name-input" className="sr-only">
            Your Name
          </label>
          <input
            ref={inputRef}
            id="user-name-input"
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            placeholder="Type your first name..."
            required
            className="w-full px-5 py-4 text-lg font-medium bg-white text-slate-900 border border-slate-200/90 shadow-2xs rounded-2xl focus:ring-4 focus:ring-[#10788b]/10 focus:border-[#10788b] transition-all placeholder-slate-400 outline-none text-center"
          />
        </div>

        <div className="flex justify-between items-center pt-2">
          <Button onClick={onBack} variant="secondary" type="button">
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Back</span>
          </Button>
          <Button type="submit" disabled={!userName.trim()}>
            <span>Continue</span>
            <ArrowRightIcon className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </div>
  );
};

// ==========================================
// SCREEN 1: PATH SELECTION (APPLE EMOJIS & NO REDUNDANT SUBTEXT)
// ==========================================

interface PathwayForkScreenProps {
  userName: string;
  selectedPathway: Pathway | null;
  onSelectPathway: (p: Pathway) => void;
  onNext: () => void;
  onBack: () => void;
}

const PathwayForkScreen: React.FC<PathwayForkScreenProps> = ({
  userName,
  selectedPathway,
  onSelectPathway,
  onNext,
  onBack,
}) => {
  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <div className="mb-8 text-center">
        <h2
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          Hey {userName || 'there'}, what brings you to Yenko today?
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">
          Pick the option that sounds most like you right now.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {FORK_OPTIONS.map((opt) => {
          const isSelected = selectedPathway === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelectPathway(opt.value as Pathway)}
              className={`group p-6 rounded-2xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer relative hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm animate-scale-pop'
                  : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-4">
                <span className="text-4xl apple-emoji">{opt.emoji}</span>
                <div
                  className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                    isSelected
                      ? 'border-[#10788b] bg-[#10788b] text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <CheckIcon className="w-3 h-3" />}
                </div>
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900">{opt.label}</h3>
                <p className="text-slate-600 font-medium text-sm mt-1 leading-snug">
                  {opt.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-between items-center pt-4">
        <Button onClick={onBack} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
        <Button onClick={onNext} disabled={!selectedPathway}>
          <span>Next Step</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// SCREEN 2: STUDY AREA (OPTION A: PURE TYPE-IN WITH POPULAR COURSE PILLS)
// ==========================================

const POPULAR_COURSES = [
  { label: 'Computer Science', emoji: '💻' },
  { label: 'Business & Finance', emoji: '💼' },
  { label: 'Law', emoji: '⚖️' },
  { label: 'Bio & Medicine', emoji: '🧬' },
  { label: 'Design & Creative Arts', emoji: '🎨' },
  { label: 'Engineering', emoji: '⚙️' },
  { label: 'Psychology', emoji: '🧠' },
  { label: 'Economics', emoji: '📊' },
];

interface DegreeAreaScreenProps {
  degreeArea: string;
  setDegreeArea: (val: string) => void;
  degreeAreaCustom: string;
  setDegreeAreaCustom: (val: string) => void;
  onNext: () => void;
  onBack: () => void;
}

const DegreeAreaScreen: React.FC<DegreeAreaScreenProps> = ({
  degreeArea,
  setDegreeArea,
  degreeAreaCustom,
  setDegreeAreaCustom,
  onNext,
  onBack,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const currentValue = degreeAreaCustom || degreeArea || '';

  const handleValueChange = (val: string) => {
    setDegreeArea(val);
    setDegreeAreaCustom(val);
  };

  const handleSelectPill = (courseLabel: string) => {
    handleValueChange(courseLabel);
  };

  const handleClear = () => {
    handleValueChange('');
    inputRef.current?.focus();
  };

  const isComplete = currentValue.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isComplete) {
      onNext();
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto py-6 sm:py-10 animate-fade-in">
      <div className="mb-8 text-center">
        <h2
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          What is your area of study at the moment?
        </h2>
        <p className="text-slate-500 mt-2 text-sm sm:text-base leading-relaxed">
          Your academic lens shapes how you spot problems and build solutions.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="relative">
          <label htmlFor="degree-area-input" className="sr-only">
            Your Area of Study
          </label>
          <input
            ref={inputRef}
            id="degree-area-input"
            type="text"
            value={currentValue}
            onChange={(e) => handleValueChange(e.target.value)}
            placeholder="Type your degree or subject, e.g. Computer Science, Law..."
            className="w-full px-5 py-4 text-base sm:text-lg font-medium bg-white text-slate-900 border border-slate-200/90 shadow-2xs rounded-2xl focus:ring-4 focus:ring-[#10788b]/10 focus:border-[#10788b] transition-all placeholder-slate-400 outline-none pr-12 text-center sm:text-left"
          />
          {currentValue.trim() && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1.5 transition-colors cursor-pointer"
              aria-label="Clear study area input"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        <div>
          <span className="block text-xs font-mono font-semibold uppercase tracking-wider text-slate-400 mb-3 text-center sm:text-left">
            Popular courses or click to fill:
          </span>
          <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
            {POPULAR_COURSES.map((course) => {
              const isSelected =
                currentValue.trim().toLowerCase() === course.label.toLowerCase();
              return (
                <button
                  key={course.label}
                  type="button"
                  onClick={() => handleSelectPill(course.label)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#10788b] text-white border border-[#10788b] shadow-2xs scale-102'
                      : 'bg-white text-slate-700 border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/80'
                  }`}
                >
                  <span className="apple-emoji text-sm">{course.emoji}</span>
                  <span>{course.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-between items-center pt-4">
          <Button onClick={onBack} variant="secondary" type="button">
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Back</span>
          </Button>
          <Button type="submit" disabled={!isComplete}>
            <span>Next Step</span>
            <ArrowRightIcon className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </div>
  );
};

// ==========================================
// SCREEN 3: WHERE ARE YOU AT WITH YOUR IDEA? (APPLE EMOJIS)
// ==========================================

interface ContextCheckScreenProps {
  pathway: Pathway;
  ideaStage: string;
  setIdeaStage: (val: string) => void;
  ideaDescription: string;
  setIdeaDescription: (val: string) => void;
  domainCuriosity: string;
  setDomainCuriosity: (val: string) => void;
  domainDescription: string;
  setDomainDescription: (val: string) => void;
  onNext: () => void;
  onBack: () => void;
}

const ContextCheckScreen: React.FC<ContextCheckScreenProps> = ({
  pathway,
  ideaStage,
  setIdeaStage,
  ideaDescription,
  setIdeaDescription,
  domainCuriosity,
  setDomainCuriosity,
  domainDescription,
  setDomainDescription,
  onNext,
  onBack,
}) => {
  const isBuilder = pathway === 'builder';
  const options = isBuilder ? BUILDER_STAGE_OPTIONS : EXPLORER_DOMAIN_OPTIONS;
  const currentSelection = isBuilder ? ideaStage : domainCuriosity;
  const handleSelect = isBuilder ? setIdeaStage : setDomainCuriosity;

  const selectedOption = useMemo(() => {
    return options.find((opt) => opt.value === currentSelection);
  }, [options, currentSelection]);

  const isComplete = isBuilder
    ? Boolean(ideaStage && ideaDescription.trim().length > 0)
    : Boolean(domainCuriosity);

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <div className="mb-8 text-center">
        <h2
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          {isBuilder
            ? 'Where are you at with your idea right now?'
            : 'What kind of areas are you most curious to explore?'}
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">
          {isBuilder
            ? 'Pick your current stage and tell us a little bit about what you are working on.'
            : 'Pick the area that sounds most interesting to you.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-6">
        {options.map((opt) => {
          const isSelected = currentSelection === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleSelect(opt.value)}
              className={`group p-5 rounded-2xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm animate-scale-pop'
                  : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-3">
                <span className="text-3xl apple-emoji">{opt.emoji}</span>
                <div
                  className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                    isSelected
                      ? 'border-[#10788b] bg-[#10788b] text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <CheckIcon className="w-3 h-3" />}
                </div>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">{opt.label}</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{opt.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Progressive Disclosure */}
      {currentSelection && (
        <div className="space-y-4 pt-2 mb-6 animate-fade-in">
          {isBuilder ? (
            <div className="pt-2">
              <label
                htmlFor="idea-desc-input"
                className="block text-sm font-bold text-slate-900 mb-1"
              >
                Tell us about your project 🚀
              </label>
              <p className="text-xs text-slate-500 mb-2.5">
                In a sentence or two, what is the idea you are working on or the problem you want to solve?
              </p>
              <textarea
                id="idea-desc-input"
                rows={3}
                value={ideaDescription}
                onChange={(e) => setIdeaDescription(e.target.value)}
                placeholder="e.g. An app for people who have just moved to new cities looking for new friends..."
                className="w-full p-3.5 bg-slate-50/80 text-slate-900 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-4 focus:ring-[#10788b]/10 focus:border-[#10788b] outline-none transition"
              />
            </div>
          ) : (
            <div className="pt-2">
              <label
                htmlFor="domain-desc-input"
                className="block text-sm font-bold text-slate-900 mb-1"
              >
                Any topics or problems on your mind?{' '}
                <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                id="domain-desc-input"
                type="text"
                value={domainDescription}
                onChange={(e) => setDomainDescription(e.target.value)}
                placeholder="e.g. Sustainable fashion, tools for writers, student wellbeing..."
                className="w-full px-4 py-3 bg-slate-50/80 text-slate-900 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-4 focus:ring-[#10788b]/10 focus:border-[#10788b] outline-none transition"
              />
            </div>
          )}
        </div>
      )}

      <div className="flex justify-between items-center pt-4">
        <Button onClick={onBack} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
        <Button onClick={onNext} disabled={!isComplete}>
          <span>Next Step</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// SCREEN 5: BLOCKER DIAGNOSTIC ("WHAT'S IN YOUR WAY" — UP TO 2 CHOICES)
// ==========================================

interface BlockerScreenProps {
  blockers: string[];
  setBlockers: React.Dispatch<React.SetStateAction<string[]>>;
  blockerCustom: string;
  setBlockerCustom: (val: string) => void;
  onNext: () => void;
  onBack: () => void;
}

const BlockerScreen: React.FC<BlockerScreenProps> = ({
  blockers,
  setBlockers,
  blockerCustom,
  setBlockerCustom,
  onNext,
  onBack,
}) => {
  const toggleBlocker = (value: string) => {
    setBlockers((prev) => {
      if (prev.includes(value)) {
        return prev.filter((b) => b !== value);
      }
      if (prev.length >= 2) {
        // Replace oldest or keep max 2
        return [...prev.slice(1), value];
      }
      return [...prev, value];
    });
  };

  const isCustomSelected = blockers.includes('Something else');
  const isCustomInvalid = isCustomSelected && !blockerCustom.trim();
  const canProceed = blockers.length > 0 && !isCustomInvalid;

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-page-enter">
      <div className="mb-8 text-center">
        <h2
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          What feels like the biggest thing in your way right now?
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">
          Pick up to 2 that feel closest. No right or wrong answers.
        </p>
      </div>

      <div className="space-y-3 mb-6">
        {BLOCKER_OPTIONS.map((opt) => {
          const isSelected = blockers.includes(opt.value);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => toggleBlocker(opt.value)}
              className={`w-full group p-4 sm:p-5 rounded-2xl border text-left transition-all duration-200 flex items-start gap-4 cursor-pointer hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm animate-scale-pop'
                  : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm'
              }`}
            >
              <span className="text-2xl sm:text-3xl apple-emoji shrink-0 pt-0.5">{opt.emoji}</span>
              <div className="flex-grow">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">{opt.label}</h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-relaxed">
                  {opt.subtext}
                </p>
              </div>
              <div
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                  isSelected
                    ? 'border-[#10788b] bg-[#10788b] text-white'
                    : 'border-slate-300 bg-white group-hover:border-[#10788b]/60'
                }`}
              >
                {isSelected && <CheckIcon className="w-3 h-3" />}
              </div>
            </button>
          );
        })}

        {/* Something else card */}
        <div
          onClick={() => toggleBlocker('Something else')}
          className={`w-full group p-4 sm:p-5 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 ${
            isCustomSelected
              ? 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm'
              : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm'
          }`}
        >
          <div className="flex items-start gap-4">
            <span className="text-2xl sm:text-3xl apple-emoji shrink-0 pt-0.5">✏️</span>
            <div className="flex-grow">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">Something else</h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-relaxed">
                Facing a different obstacle? Type your own below.
              </p>
            </div>
            <div
              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                isCustomSelected
                  ? 'border-[#10788b] bg-[#10788b] text-white'
                  : 'border-slate-300 bg-white'
              }`}
            >
              {isCustomSelected && <CheckIcon className="w-3 h-3" />}
            </div>
          </div>

          {isCustomSelected && (
            <div
              className="mt-3.5 pt-3 border-t border-[#10788b]/15 animate-fade-in"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                value={blockerCustom}
                onChange={(e) => setBlockerCustom(e.target.value)}
                placeholder="What feels like the biggest obstacle for you right now?"
                maxLength={90}
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white border border-[#10788b]/40 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:border-[#10788b] focus:ring-[#10788b]/20 transition"
              />
              {isCustomInvalid && (
                <p className="text-[11px] text-amber-600 font-medium mt-1.5 flex items-center gap-1">
                  <span>Please describe your obstacle or uncheck &lsquo;Something else&rsquo; to continue</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center pt-4">
        <Button onClick={onBack} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
        <Button onClick={onNext} disabled={!canProceed}>
          <span>Next Step</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// PAST EXPERIENCE SCREEN (APPLE EMOJIS)
// ==========================================

interface PastExperienceScreenProps {
  pastExperience: string;
  setPastExperience: (val: string) => void;
  onNext: () => void;
  onBack: () => void;
}

const PastExperienceScreen: React.FC<PastExperienceScreenProps> = ({
  pastExperience,
  setPastExperience,
  onNext,
  onBack,
}) => {
  const selectedOption = PAST_EXPERIENCE_OPTIONS.find((opt) => opt.value === pastExperience);

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-page-enter">
      <div className="mb-8 text-center">
        <h2
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          Have you tried building ideas before this?
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">
          Everyone starts somewhere — pick the option that fits best.
        </p>
      </div>

      <div className="space-y-3 mb-6">
        {PAST_EXPERIENCE_OPTIONS.map((opt) => {
          const isSelected = pastExperience === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPastExperience(opt.value)}
              className={`w-full group p-4 sm:p-5 rounded-2xl border text-left transition-all duration-200 flex items-center gap-4 cursor-pointer hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm animate-scale-pop'
                  : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm'
              }`}
            >
              <span className="text-3xl apple-emoji shrink-0">{opt.emoji}</span>
              <div className="flex-grow">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">{opt.label}</h3>
              </div>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                  isSelected
                    ? 'border-[#10788b] bg-[#10788b] text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isSelected && <CheckIcon className="w-3 h-3" />}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-between items-center pt-4">
        <Button onClick={onBack} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
        <Button onClick={onNext} disabled={!pastExperience}>
          <span>Next Step</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// SCREEN 4: SKILLS (APPLE EMOJIS)
// ==========================================

interface SkillsetsScreenProps {
  skillsets: string[];
  setSkillsets: React.Dispatch<React.SetStateAction<string[]>>;
  customSkillset: string;
  setCustomSkillset: React.Dispatch<React.SetStateAction<string>>;
  onNext: (insightObj: { title: string; text: string; icon: string } | null) => void;
  onBack: () => void;
}

const SkillsetsScreen: React.FC<SkillsetsScreenProps> = ({
  skillsets,
  setSkillsets,
  customSkillset,
  setCustomSkillset,
  onNext,
  onBack,
}) => {
  const isOtherChecked = skillsets.includes('Other');

  const toggleSkill = (value: string) => {
    setSkillsets((prev) =>
      prev.includes(value) ? prev.filter((s) => s !== value) : [...prev, value]
    );
  };

  const quickInsight = useMemo(() => {
    if (skillsets.length === 0) return null;

    for (const synergy of SKILLSET_SYNERGY_INSIGHTS) {
      const [skill1, skill2] = synergy.combination;
      if (skillsets.includes(skill1) && skillsets.includes(skill2)) {
        return {
          title: 'Your Skill Blend',
          text: synergy.insight,
          icon: '🤝',
        };
      }
    }

    for (const skill of SKILLSET_HIERARCHY) {
      if (skillsets.includes(skill)) {
        return {
          title: 'Strength Highlight',
          text: SKILLSET_BASE_INSIGHTS[skill],
          icon: '✨',
        };
      }
    }

    if (isOtherChecked && customSkillset.trim()) {
      return {
        title: 'Custom Strength',
        text: `Unique personal advantage: "${customSkillset.trim()}". Tailored founder skills give you a fresh, unconventional angle.`,
        icon: '✨',
      };
    }

    return null;
  }, [skillsets, isOtherChecked, customSkillset]);

  // Validation: at least one selection; if "Other" is the only selection or selected, require text for "Other"
  const isOtherInvalid = isOtherChecked && !customSkillset.trim();
  const canProceed = skillsets.length > 0 && !isOtherInvalid;

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <div className="mb-8 text-center">
        <h2
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          Which of these apply to your current skillset?
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">
          Pick all the ones that sound like you.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-4">
        {SKILLSET_OPTIONS.map((opt) => {
          const isChecked = skillsets.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggleSkill(opt.value)}
              className={`group p-4 sm:p-5 rounded-2xl border text-left transition-all duration-200 flex items-start gap-3.5 cursor-pointer hover:-translate-y-0.5 ${
                isChecked
                  ? 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm animate-scale-pop'
                  : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm'
              }`}
            >
              <span className="text-2xl sm:text-3xl apple-emoji shrink-0 pt-0.5">
                {opt.emoji}
              </span>
              <div className="flex-grow">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">{opt.label}</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{opt.description}</p>
              </div>
              <div
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                  isChecked
                    ? 'border-[#10788b] bg-[#10788b] text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isChecked && <CheckIcon className="w-3 h-3" />}
              </div>
            </button>
          );
        })}

        {/* ✨ Other Option Card */}
        <div
          onClick={() => toggleSkill('Other')}
          className={`group p-4 sm:p-5 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 ${
            isOtherChecked
              ? 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm'
              : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <span className="text-2xl sm:text-3xl apple-emoji shrink-0 pt-0.5">
              ✨
            </span>
            <div className="flex-grow">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">Other Strength</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Have a unique strength or superpower not listed above?
              </p>
            </div>
            <div
              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                isOtherChecked
                  ? 'border-[#10788b] bg-[#10788b] text-white'
                  : 'border-slate-300 bg-white'
              }`}
            >
              {isOtherChecked && <CheckIcon className="w-3 h-3" />}
            </div>
          </div>

          {/* Inline Text Input when "Other" is checked */}
          {isOtherChecked && (
            <div
              className="mt-3.5 pt-3 border-t border-[#10788b]/15 animate-fade-in"
              onClick={(e) => e.stopPropagation()}
            >
              <label htmlFor="custom-skillset-input" className="sr-only">
                Your custom superpower or skill
              </label>
              <input
                id="custom-skillset-input"
                type="text"
                value={customSkillset}
                onChange={(e) => setCustomSkillset(e.target.value)}
                placeholder="Type your superpower (e.g. Sales, UI/UX, AI tools, Public Speaking)..."
                maxLength={60}
                autoFocus
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm bg-white border text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition ${
                  isOtherInvalid
                    ? 'border-amber-300 focus:border-[#10788b] focus:ring-[#10788b]/20'
                    : 'border-[#10788b]/40 focus:border-[#10788b] focus:ring-[#10788b]/20'
                }`}
              />
              {isOtherInvalid && (
                <p className="text-[11px] text-amber-600 font-medium mt-1.5 flex items-center gap-1">
                  <span>Please type your skill or uncheck &lsquo;Other&rsquo; to continue</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center pt-4">
        <Button onClick={onBack} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
        <Button onClick={() => onNext(quickInsight)} disabled={!canProceed}>
          <span>Next Step</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// STAGE 2 — MINIMALIST SCENARIOS TRANSITION PAGE
// ==========================================

interface ScenariosIntroScreenProps {
  userName: string;
  onStartScenarios: () => void;
  onBack: () => void;
}

const ScenariosIntroScreen: React.FC<ScenariosIntroScreenProps> = ({
  userName,
  onStartScenarios,
  onBack,
}) => {
  return (
    <div className="w-full max-w-xl mx-auto py-10 sm:py-14 text-center animate-fade-in">
      <div className="inline-flex items-center justify-center gap-3 px-4 py-2 rounded-2xl bg-slate-50 border border-slate-200/80 mb-6">
        <span className="text-2xl apple-emoji">⚡</span>
        <span className="text-2xl apple-emoji">🧭</span>
        <span className="text-2xl apple-emoji">🎯</span>
      </div>

      <div className="space-y-2 mb-3">
        <h2
          className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight"
          style={{ textWrap: 'balance' }}
        >
          Nice work{userName ? `, ${userName}` : ''}!
        </h2>
        <p className="text-xl sm:text-2xl font-bold text-[#10788b] tracking-tight">
          Next up: 5 quick scenarios.
        </p>
      </div>

      <p className="text-slate-500 text-base sm:text-lg max-w-md mx-auto mt-3 leading-relaxed">
        The next set of questions will share some everyday founder situations. Pick the option that
        feels most natural to you — no overthinking.
      </p>

      <div className="mt-10 flex items-center justify-center gap-4">
        <Button onClick={onBack} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
        <Button onClick={onStartScenarios} className="px-8 py-3.5 text-base">
          <span>Continue to Scenarios</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// STAGE 2 — SCREEN 5+6: SCENARIOS (NO AUTO-ADVANCE, NO 'INSTINCTS' OR MINI TITLES, APPLE EMOJIS)
// ==========================================

interface TradeoffsScreenProps {
  tradeoffIndex: number;
  setTradeoffIndex: React.Dispatch<React.SetStateAction<number>>;
  tradeoffAnswers: Record<string, 'A' | 'B'>;
  setTradeoffAnswers: React.Dispatch<React.SetStateAction<Record<string, 'A' | 'B'>>>;
  onComplete: () => void;
  onBackToIntro: () => void;
}

const TradeoffsScreen: React.FC<TradeoffsScreenProps> = ({
  tradeoffIndex,
  setTradeoffIndex,
  tradeoffAnswers,
  setTradeoffAnswers,
  onComplete,
  onBackToIntro,
}) => {
  const currentScenario = TRADEOFF_SCENARIOS[tradeoffIndex];
  const currentAnswer = tradeoffAnswers[currentScenario.id];

  const handleSelectOption = (choice: 'A' | 'B') => {
    setTradeoffAnswers((prev) => ({
      ...prev,
      [currentScenario.id]: choice,
    }));
  };

  const handleNext = () => {
    if (tradeoffIndex < TRADEOFF_SCENARIOS.length - 1) {
      setTradeoffIndex((prev) => prev + 1);
    } else {
      onComplete();
    }
  };

  const handlePrev = () => {
    if (tradeoffIndex > 0) {
      setTradeoffIndex((prev) => prev - 1);
    } else {
      onBackToIntro();
    }
  };

  const handleDotClick = (idx: number) => {
    if (idx <= tradeoffIndex || tradeoffAnswers[TRADEOFF_SCENARIOS[idx].id]) {
      setTradeoffIndex(idx);
    }
  };

  return (
    <div
      key={currentScenario.id}
      className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in"
    >
      {/* Clean Scenario Counter & Progress Dots */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <span className="text-xs font-mono font-semibold uppercase tracking-widest text-[#10788b] tabular-nums">
          Scenario {tradeoffIndex + 1} of {TRADEOFF_SCENARIOS.length}
        </span>

        <div className="flex items-center gap-1.5">
          {TRADEOFF_SCENARIOS.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleDotClick(idx)}
              aria-label={`Scenario ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === tradeoffIndex
                  ? 'w-6 bg-[#10788b]'
                  : tradeoffAnswers[sc.id]
                  ? 'w-2 bg-[#10788b]/40'
                  : 'w-2 bg-slate-200'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Scenario Prompt */}
      <div className="mb-8 text-center">
        <h2
          className="text-xl sm:text-2xl md:text-[26px] font-extrabold text-slate-900 tracking-tight leading-snug"
          style={{ textWrap: 'balance' }}
        >
          {currentScenario.prompt}
        </h2>
      </div>

      {/* Option A & Option B with Balanced Heights & Apple Emojis */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {(['A', 'B'] as const).map((choiceKey) => {
          const opt = choiceKey === 'A' ? currentScenario.optionA : currentScenario.optionB;
          const isSelected = currentAnswer === choiceKey;

          return (
            <button
              key={choiceKey}
              type="button"
              onClick={() => handleSelectOption(choiceKey)}
              className={`group p-6 rounded-2xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer relative min-h-[175px] sm:min-h-[190px] hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-[#10788b] bg-[#10788b]/[0.05] ring-2 ring-[#10788b]/20 shadow-sm'
                  : 'border-slate-200/90 bg-white hover:border-[#10788b]/40 hover:bg-slate-50/70 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-3">
                <span className="text-4xl apple-emoji">{opt.emoji}</span>
                <div
                  className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                    isSelected
                      ? 'border-[#10788b] bg-[#10788b] text-white'
                      : 'border-slate-300 bg-white group-hover:border-[#10788b]/60'
                  }`}
                >
                  {isSelected && <CheckIcon className="w-3 h-3" />}
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-end">
                <h3 className="font-bold text-slate-900 text-lg mb-1.5">{opt.label}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {opt.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-between items-center pt-2">
        <Button onClick={handlePrev} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>

        <Button onClick={handleNext} disabled={!currentAnswer}>
          <span>
            {tradeoffIndex < TRADEOFF_SCENARIOS.length - 1 ? 'Next Scenario' : 'Next Step'}
          </span>
          <ArrowRightIcon className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// SCREEN 8: WHAT WOULD HELP MOST NEXT
// ==========================================

interface NextHelpScreenProps {
  nextHelpChoices: string[];
  setNextHelpChoices: React.Dispatch<React.SetStateAction<string[]>>;
  onNext: () => void;
  onBack: () => void;
}

const NextHelpScreen: React.FC<NextHelpScreenProps> = ({
  nextHelpChoices,
  setNextHelpChoices,
  onNext,
  onBack,
}) => {
  const toggleChoice = (label: string) => {
    setNextHelpChoices((prev) => {
      if (prev.includes(label)) {
        return prev.filter((item) => item !== label);
      }
      if (prev.length >= 2) {
        // Max 2: replace the oldest or keep limit
        return [...prev.slice(1), label];
      }
      return [...prev, label];
    });
  };

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-page-enter">
      <div className="mb-8 text-center">
        <span className="text-xs font-bold uppercase tracking-wider text-[#10788b] bg-[#10788b]/10 px-3 py-1 rounded-full inline-block mb-2">
          Final Question
        </span>
        <h2
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          What would help you most next?
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">
          Pick up to 2 areas where you&apos;d love support.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-8">
        {NEXT_HELP_OPTIONS.map((opt) => {
          const isSelected = nextHelpChoices.includes(opt.label);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => toggleChoice(opt.label)}
              className={`p-5 rounded-2xl border text-left transition-all duration-200 flex items-center justify-between cursor-pointer hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm animate-scale-pop'
                  : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <span className="text-2xl apple-emoji shrink-0">{opt.emoji}</span>
                <span className="font-bold text-slate-900 text-sm sm:text-base">{opt.label}</span>
              </div>
              <div
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                  isSelected
                    ? 'border-[#10788b] bg-[#10788b] text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isSelected && <CheckIcon className="w-3 h-3" />}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-between items-center pt-4">
        <Button onClick={onBack} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
        <Button onClick={onNext} disabled={nextHelpChoices.length === 0}>
          <span>See Summary</span>
          <ArrowRightIcon className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// STAGE 3 — SCREEN 7: RESPONSE SUMMARY PAGE (BEFORE REVEALING ARCHETYPE)
// ==========================================

interface ResponseSummaryScreenProps {
  userName: string;
  pathwayChoice: Pathway;
  degreeArea: string;
  ideaStage: string;
  ideaDescription: string;
  domainCuriosity: string;
  domainDescription: string;
  blockers?: string[];
  blockerCustom?: string;
  pastExperience: string;
  skillsets: string[];
  customSkillset?: string;
  tradeoffAnswers: Record<string, 'A' | 'B'>;
  nextHelpChoices?: string[];
  onReveal: () => void;
  onBack: () => void;
}

const ResponseSummaryScreen: React.FC<ResponseSummaryScreenProps> = ({
  userName,
  pathwayChoice,
  degreeArea,
  ideaStage,
  ideaDescription,
  domainCuriosity,
  domainDescription,
  blockers = [],
  blockerCustom,
  pastExperience,
  skillsets,
  customSkillset,
  tradeoffAnswers,
  nextHelpChoices = [],
  onReveal,
  onBack,
}) => {
  const isBuilder = pathwayChoice === 'builder';

  const stageObj = BUILDER_STAGE_OPTIONS.find((o) => o.value === ideaStage);
  const domainObj = EXPLORER_DOMAIN_OPTIONS.find((o) => o.value === domainCuriosity);
  const expObj = PAST_EXPERIENCE_OPTIONS.find((o) => o.value === pastExperience);

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <div className="mb-8 text-center">
        <div className="text-4xl apple-emoji mb-3">📋</div>
        <h2
          className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          Here is a quick summary of your responses!
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">
          Ready to see the Founder Archetype that matches your style?
        </p>
      </div>

      {/* Clean Response Recap Grid */}
      <div className="space-y-3 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Path */}
          <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Starting Point
            </span>
            <p className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <span className="apple-emoji">{isBuilder ? '🚀' : '🗺️'}</span>
              <span>{isBuilder ? 'The Builder' : 'The Explorer'}</span>
            </p>
          </div>

          {/* Study Area */}
          <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Study Area
            </span>
            <p className="font-bold text-slate-900 text-sm sm:text-base truncate">
              {degreeArea || 'Not specified'}
            </p>
          </div>
        </div>

        {/* Idea / Domain & Past Experience */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              {isBuilder ? 'Current Stage' : 'Curiosity Space'}
            </span>
            <p className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <span className="apple-emoji">
                {isBuilder ? stageObj?.emoji || '💭' : domainObj?.emoji || '💻'}
              </span>
              <span>
                {isBuilder ? stageObj?.label || ideaStage : domainObj?.label || domainCuriosity}
              </span>
            </p>
            {(isBuilder ? ideaDescription : domainDescription) && (
              <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">
                {isBuilder ? ideaDescription : domainDescription}
              </p>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Past Experience
            </span>
            <p className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <span className="apple-emoji">{expObj?.emoji || '🌱'}</span>
              <span>{expObj?.label || pastExperience}</span>
            </p>
          </div>
        </div>

        {/* Current Blocker(s) & Support Desired */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
              What&apos;s In Your Way
            </span>
            <div className="space-y-1.5">
              {blockers.length > 0 ? (
                blockers.map((b) => {
                  const opt = BLOCKER_OPTIONS.find((o) => o.value === b);
                  const displayLabel =
                    b === 'Something else' && blockerCustom ? blockerCustom : opt?.label || b;
                  return (
                    <p key={b} className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                      <span className="apple-emoji shrink-0">
                        {b === 'Something else' ? '✏️' : opt?.emoji || '🧭'}
                      </span>
                      <span className="truncate">{displayLabel}</span>
                    </p>
                  );
                })
              ) : (
                <p className="font-bold text-slate-900 text-sm sm:text-base">Not specified</p>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Support Desired
            </span>
            <p className="font-bold text-slate-900 text-sm sm:text-base truncate">
              {nextHelpChoices.length > 0 ? nextHelpChoices.join(', ') : 'Roadmap & Guides'}
            </p>
          </div>
        </div>

        {/* Selected Skills */}
        <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
            Selected Skills
          </span>
          <div className="flex flex-wrap gap-2">
            {skillsets.map((sk) => {
              if (sk === 'Other') {
                return (
                  <span
                    key="Other"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-[#10788b]/40 text-xs font-semibold text-slate-800"
                  >
                    <span className="apple-emoji">✨</span>
                    <span>{customSkillset?.trim() ? customSkillset.trim() : 'Other custom strength'}</span>
                  </span>
                );
              }
              const skObj = SKILLSET_OPTIONS.find((o) => o.value === sk);
              return (
                <span
                  key={sk}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
                >
                  <span className="apple-emoji">{skObj?.emoji}</span>
                  <span>{skObj?.label || sk}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Scenario Decisions */}
        <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
            Scenario Decisions
          </span>
          <div className="flex flex-wrap gap-2">
            {TRADEOFF_SCENARIOS.map((sc) => {
              const choice = tradeoffAnswers[sc.id];
              const chosenOpt = choice === 'A' ? sc.optionA : choice === 'B' ? sc.optionB : null;
              if (!chosenOpt) return null;
              return (
                <span
                  key={sc.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
                >
                  <span className="apple-emoji">{chosenOpt.emoji}</span>
                  <span>{chosenOpt.label}</span>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Primary Action: See Founder Archetype */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
        <Button onClick={onBack} variant="secondary" className="w-full sm:w-auto">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back to Scenarios</span>
        </Button>

        <Button onClick={onReveal} className="w-full sm:w-auto py-4 px-8 text-base shadow-sm">
          <span>See My Founder Archetype</span>
          <span className="apple-emoji text-lg">🚀</span>
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// 2x2 VISION VS EXECUTION QUADRANT VISUALISER
// ==========================================

interface QuadrantMatrixProps {
  visionScore: number;
  executionScore: number;
  activeKey: string;
}

const QuadrantMatrix: React.FC<QuadrantMatrixProps> = ({
  visionScore,
  executionScore,
  activeKey,
}) => {
  const normalizeAxis = (val: number, threshold: number, maxVal: number) => {
    if (val <= threshold) {
      const ratio = Math.max(0, val) / Math.max(1, threshold);
      return 16 + ratio * 32;
    } else {
      const ratio = Math.min(1, (val - threshold) / Math.max(1, maxVal - threshold));
      return 52 + ratio * 32;
    }
  };

  const xPercent = normalizeAxis(executionScore, SCORING_THRESHOLDS.EXECUTION, 24);
  const yPercent = 100 - normalizeAxis(visionScore, SCORING_THRESHOLDS.VISION, 20);

  const quadrants = [
    { key: 'visionaryPioneer', label: '🔭 Visionary Pioneer', pos: 'top-3 left-3 text-left' },
    { key: 'strategicInnovator', label: '💡 Strategic Innovator', pos: 'top-3 right-3 text-right' },
    { key: 'growthSeeker', label: '🌱 Growth Seeker', pos: 'bottom-3 left-3 text-left' },
    { key: 'systematicExecutor', label: '⚙️ Systematic Executor', pos: 'bottom-3 right-3 text-right' },
  ];

  return (
    <div className="bg-slate-900 text-white rounded-3xl p-6 flex flex-col justify-between h-full border border-slate-800">
      <div className="flex items-center justify-between mb-3">
        <span className="font-mono text-xs uppercase tracking-wider text-slate-400">
          Vision vs. Execution
        </span>
      </div>

      {/* Coordinate Plane */}
      <div className="relative w-full aspect-square max-h-[220px] mx-auto bg-slate-950/70 rounded-2xl border border-slate-800 overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-full h-px bg-slate-800" />
        </div>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="h-full w-px bg-slate-800" />
        </div>

        {quadrants.map((q) => {
          const isCurrent = activeKey === q.key;
          return (
            <div
              key={q.key}
              className={`absolute ${q.pos} max-w-[44%] leading-tight pointer-events-none transition-opacity ${
                isCurrent ? 'opacity-100' : 'opacity-40'
              }`}
            >
              <span
                className={`text-[11px] font-semibold block ${
                  isCurrent ? 'text-teal-400' : 'text-slate-400'
                }`}
              >
                {q.label}
              </span>
            </div>
          );
        })}

        {/* Plotted User Coordinate */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-500"
          style={{ left: `${xPercent}%`, top: `${yPercent}%` }}
        >
          <div className="w-7 h-7 rounded-full bg-teal-400/20 flex items-center justify-center">
            <div className="w-3.5 h-3.5 rounded-full bg-teal-400 ring-4 ring-slate-900 shadow-sm" />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-3 pt-2 border-t border-slate-800/80">
        <span>↑ Vision</span>
        <span>→ Execution</span>
      </div>
    </div>
  );
};

// ==========================================
// STAGE 4 — SCREEN 8: SPOTIFY WRAPPED PROGRESSIVE REVEAL + FULL SUMMARY AT END
// ==========================================

interface SummaryScreenProps {
  summary: FounderSummary | null;
  loading: boolean;
  error: string | null;
  userName: string;
  degreeArea: string;
  conceptAnchor: string;
  pathwayChoice: Pathway;
  onContinueToEmail: () => void;
  onReset: () => void;
  onReviewAnswers: () => void;
}

const SummaryScreen: React.FC<SummaryScreenProps> = ({
  summary,
  loading,
  error,
  userName,
  degreeArea,
  conceptAnchor,
  pathwayChoice,
  onContinueToEmail,
  onReset,
  onReviewAnswers,
}) => {
  // 5-Step Story Reveal:
  // 0: Archetype Reveal
  // 1: How You Work & Core Strengths
  // 2: Immediate Opportunities & Things to Be Mindful Of
  // 3: Next Directions (Proven vs Creative)
  // 4: Full Combined Summary View
  const [revealStep, setRevealStep] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'classic' | 'nonLinear'>('classic');
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const handleExportPDF = async () => {
    if (!summary || isExportingPDF) return;
    setIsExportingPDF(true);
    try {
      await generateFounderPDF({
        userName,
        degreeArea,
        conceptAnchor,
        summary,
        pathwayChoice,
      });
    } catch (err) {
      console.error('Error generating PDF dossier:', err);
    } finally {
      setIsExportingPDF(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center max-w-xl mx-auto animate-fade-in">
        <LoadingAnimation userName={userName} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-10 text-center max-w-xl mx-auto">
        <span className="text-4xl apple-emoji mb-3 block">⚠️</span>
        <h3 className="text-xl font-bold text-red-600 mb-2">Unable to load your profile</h3>
        <p className="text-slate-600 text-sm mb-6">{error}</p>
        <Button onClick={onReset}>Start Over</Button>
      </div>
    );
  }

  if (!summary) return null;

  const cleanArchetype =
    summary.stageArchetype
      ?.replace(/^\[.*?\]/, '')
      .replace('We think you are a', '')
      .replace('You match the', '')
      .replace('style', '')
      .replace(summary.emoji, '')
      .replace(/'/g, '')
      .trim() || summary.profileName;

  const cleanNarrative = summary.stageNarrative?.replace(/^\[.*?\]/, '').trim();
  const profileKey = summary.profileKey || 'strategicInnovator';
  const totalStorySteps = 5;

  return (
    <div className="w-full max-w-3xl mx-auto space-y-6 pb-12 animate-fade-in">
      {/* Spotify-Wrapped Story Progress Bars at the Top */}
      <div className="max-w-md mx-auto">
        <div className="flex items-center gap-1.5 mb-2">
          {Array.from({ length: totalStorySteps }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setRevealStep(idx)}
              aria-label={`Story slide ${idx + 1}`}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 cursor-pointer ${
                idx <= revealStep ? 'bg-[#10788b]' : 'bg-slate-200 hover:bg-slate-300'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 px-0.5">
          <span>
            {revealStep === 0 && '1 of 5 · Your Archetype'}
            {revealStep === 1 && '2 of 5 · Strengths & Style'}
            {revealStep === 2 && '3 of 5 · Opportunities & Mindful'}
            {revealStep === 3 && '4 of 5 · Next Directions'}
            {revealStep === 4 && '5 of 5 · Full Profile Overview'}
          </span>
          {revealStep < 4 && (
            <button
              type="button"
              onClick={() => setRevealStep(4)}
              className="text-[#10788b] font-semibold hover:underline cursor-pointer"
            >
              View full profile →
            </button>
          )}
        </div>
      </div>

      {/* SLIDE 0: THE ARCHETYPE REVEAL */}
      {revealStep === 0 && (
        <div key="slide-0" className="py-6 sm:py-10 text-center space-y-8 animate-fade-in">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-slate-500">
              Hey {userName || 'there'}, your Founder Style is
            </p>
            <div className="text-7xl sm:text-8xl apple-emoji py-2 animate-scale-pop">
              {summary.emoji}
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-[#10788b] tracking-tight">
              {cleanArchetype}
            </h1>
            <p className="text-slate-600 text-base sm:text-lg max-w-md mx-auto pt-1">
              {summary.description}
            </p>
          </div>

          <div className="max-w-xs mx-auto">
            <QuadrantMatrix
              visionScore={summary.visionScore ?? 10}
              executionScore={summary.executionScore ?? 11}
              activeKey={profileKey}
            />
          </div>

          <div className="pt-2 flex justify-center">
            <Button onClick={() => setRevealStep(1)} className="px-8 py-4 text-base">
              <span>Unpack Your Strengths</span>
              <ArrowRightIcon className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* SLIDE 1: HOW YOU WORK & CORE STRENGTHS */}
      {revealStep === 1 && (
        <div key="slide-1" className="py-4 sm:py-6 space-y-6 animate-fade-in max-w-2xl mx-auto">
          <div className="text-center space-y-2 mb-6">
            <span className="text-4xl apple-emoji block">💪</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              How you work best
            </h2>
          </div>

          {cleanNarrative && (
            <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-slate-50/50">
              <p className="text-slate-700 text-base sm:text-lg leading-relaxed">
                {cleanNarrative}
              </p>
            </div>
          )}

          <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-white">
            <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
              <span className="apple-emoji">✨</span>
              <span>Your Core Strengths</span>
            </h3>
            <ul className="space-y-3 text-sm sm:text-base text-slate-700 leading-relaxed">
              {(summary.stageStrengths || summary.coreStrengths).map((st, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="text-[#10788b] font-bold mt-0.5 shrink-0">✓</span>
                  <span>{st}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex justify-between items-center pt-4">
            <Button onClick={() => setRevealStep(0)} variant="secondary">
              <ArrowLeftIcon className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <Button onClick={() => setRevealStep(2)}>
              <span>Next: Opportunities</span>
              <ArrowRightIcon className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* SLIDE 2: OPPORTUNITIES & THINGS TO BE MINDFUL OF */}
      {revealStep === 2 && (
        <div key="slide-2" className="py-4 sm:py-6 space-y-6 animate-fade-in max-w-2xl mx-auto">
          <div className="text-center space-y-2 mb-6">
            <span className="text-4xl apple-emoji block">🌱</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Opportunities & Watch-Outs
            </h2>
          </div>

          <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-white">
            <h3 className="text-base font-bold text-[#10788b] mb-4 flex items-center gap-2">
              <span className="apple-emoji">🚀</span>
              <span>Key Opportunities Right Now</span>
            </h3>
            <ul className="space-y-3 text-sm sm:text-base text-slate-700 leading-relaxed">
              {(summary.stageOpportunities || summary.stageAreas || []).map((opp, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="text-[#10788b] font-bold mt-0.5 shrink-0">→</span>
                  <span>{opp}</span>
                </li>
              ))}
            </ul>
          </div>

          {summary.stageMindful && summary.stageMindful.length > 0 && (
            <div className="p-6 sm:p-7 rounded-3xl border border-teal-200/80 bg-teal-50/30">
              <h3 className="text-base font-bold text-[#10788b] mb-4 flex items-center gap-2">
                <span className="apple-emoji">🎯</span>
                <span>Key Focus Areas</span>
              </h3>
              <ul className="space-y-3 text-sm sm:text-base text-slate-700 leading-relaxed">
                {summary.stageMindful.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="text-[#10788b] font-bold mt-0.5 shrink-0">✓</span>
                    <span>{item.replace(/^your next unlock:?\s*/i, '')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-between items-center pt-4">
            <Button onClick={() => setRevealStep(1)} variant="secondary">
              <ArrowLeftIcon className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <Button onClick={() => setRevealStep(3)}>
              <span>Next: Tailored Ideas</span>
              <ArrowRightIcon className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* SLIDE 3: AREAS TO EXPLORE NEXT (2-CARD SIDE-BY-SIDE: 1 ESSENTIALS + 1 EXPLORE FURTHER) */}
      {revealStep === 3 && (
        <div key="slide-3" className="py-4 sm:py-6 space-y-6 animate-fade-in max-w-2xl mx-auto">
          <div className="text-center space-y-2 mb-4">
            <span className="text-4xl apple-emoji block">🧭</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Areas to Explore Next
            </h2>
            <p className="text-sm font-bold text-[#10788b]">
              Tailored Learning &amp; Strategic Angles
            </p>
          </div>

          {(() => {
            const formatCardTitle = (rawTitle?: string) => {
              if (!rawTitle) return "''";
              const clean = rawTitle
                .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
                .replace(/^['"]+|['"]+$/g, '')
                .trim();
              return `'${clean}'`;
            };

            const essentialItem = summary.classicRoutes?.[0] || {
              title: 'Rapid Prototype Testing',
              rationale: 'Put a 1-page prototype in front of 5 target users this week to see what resonates.',
              whyItFits: 'Testing rough, clickable or paper versions of your concept directly with potential users to observe real reactions before writing extensive code. For your project, this bridges your studies with early founder execution by ensuring you build what people actually need.',
              resource: 'The Mom Test by Rob Fitzpatrick',
            };

            const exploreItem = summary.nonLinearRoutes?.[0] || {
              title: 'Everyday Habit Mechanics',
              rationale: 'Design subtle feedback loops so users return naturally without intrusive push notifications.',
              whyItFits: 'Studying the behavioral triggers, routine actions, and intrinsic feedback loops that make a product an effortless daily habit. For your project, this elevates technical execution by designing intuitive engagement rather than relying on noisy notifications.',
              resource: 'Hooked by Nir Eyal',
            };

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Card 1: Essentials */}
                <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/60 hover:bg-white hover:border-[#10788b]/30 hover:shadow-sm transition-all duration-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2.5">
                      <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#10788b] bg-[#10788b]/10 px-2.5 py-1 rounded-full">
                        Essentials
                      </span>
                    </div>
                    <h4 className="font-extrabold text-slate-900 text-base sm:text-lg tracking-tight mb-4">
                      {formatCardTitle(essentialItem.title)}
                    </h4>

                    {/* Part 1: Key Area of Research */}
                    <div className="mb-3.5 p-3.5 rounded-xl bg-white border border-slate-200/80">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1">
                        🔍 Key Area of Research
                      </span>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {essentialItem.whyItFits || essentialItem.rationale}
                      </p>
                    </div>

                    {/* Part 2: Recommended Resource */}
                    {essentialItem.resource && (
                      <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                          📚 Recommended Book / Resource
                        </span>
                        <p className="text-xs sm:text-sm text-slate-800 font-semibold leading-relaxed">
                          {essentialItem.resource}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card 2: Explore Further */}
                <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/60 hover:bg-white hover:border-[#7C3AED]/30 hover:shadow-sm transition-all duration-200 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2.5">
                      <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#7C3AED] bg-[#7C3AED]/10 px-2.5 py-1 rounded-full">
                        Explore Further
                      </span>
                    </div>
                    <h4 className="font-extrabold text-slate-900 text-base sm:text-lg tracking-tight mb-4">
                      {formatCardTitle(exploreItem.title)}
                    </h4>

                    {/* Part 1: Key Area of Research */}
                    <div className="mb-3.5 p-3.5 rounded-xl bg-white border border-slate-200/80">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1">
                        🔍 Key Area of Research
                      </span>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {exploreItem.whyItFits || exploreItem.rationale}
                      </p>
                    </div>

                    {/* Part 2: Recommended Resource */}
                    {exploreItem.resource && (
                      <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                          📚 Recommended Book / Resource
                        </span>
                        <p className="text-xs sm:text-sm text-slate-800 font-semibold leading-relaxed">
                          {exploreItem.resource}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="flex justify-between items-center pt-4">
            <Button onClick={() => setRevealStep(2)} variant="secondary">
              <ArrowLeftIcon className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <Button onClick={() => setRevealStep(4)}>
              <span>See Full Summary</span>
              <ArrowRightIcon className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* SLIDE 4: ALL PARTS SHARED TOGETHER + SAVE TO EMAIL CTA */}
      {revealStep === 4 && (
        <div key="slide-4" className="space-y-6 animate-fade-in pt-2">
          {/* Clean Top Heading */}
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Hey {userName || 'there'}, here is your Founder Profile!{' '}
              <span className="apple-emoji">🚀</span>
            </h1>
            {summary.ventureAnchor && (
              <p className="text-sm text-slate-500">
                Tailored around your <span className="font-semibold text-slate-700">{summary.ventureAnchor}</span>
              </p>
            )}
          </div>

          {/* Row 1: Archetype Card + 2x2 Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/90 p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-4 mb-5">
                  <span className="text-5xl apple-emoji">{summary.emoji}</span>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-widest text-[#10788b]">
                      Your Founder Style
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                      {cleanArchetype}
                    </h2>
                  </div>
                </div>

                <p className="text-sm font-medium text-slate-500 mb-4 pb-4 border-b border-slate-100">
                  {summary.description}
                </p>

                {cleanNarrative && (
                  <p className="text-slate-700 text-base leading-relaxed">{cleanNarrative}</p>
                )}
              </div>
            </div>

            <div className="lg:col-span-4">
              <QuadrantMatrix
                visionScore={summary.visionScore ?? 10}
                executionScore={summary.executionScore ?? 11}
                activeKey={profileKey}
              />
            </div>
          </div>

          {/* Row 2: Strengths, Opportunities, Mindful */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6">
              <h3 className="text-base font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                <span className="apple-emoji">💪</span>
                <span>Core Strengths</span>
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
                {(summary.stageStrengths || summary.coreStrengths).map((st, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#10788b] font-bold shrink-0">✓</span>
                    <span>{st}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/90 p-6">
              <h3 className="text-base font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                <span className="apple-emoji">🌱</span>
                <span>Opportunities</span>
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
                {(summary.stageOpportunities || summary.stageAreas || []).map((opp, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#10788b] font-bold shrink-0">→</span>
                    <span>{opp}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/90 p-6">
              <h3 className="text-base font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                <span className="apple-emoji">🎯</span>
                <span>Key Focus Areas</span>
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
                {(summary.stageMindful || []).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#10788b] font-bold shrink-0">✓</span>
                    <span>{item.replace(/^your next unlock:?\s*/i, '')}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Row 3: Areas to Explore Next (2-Card Side-by-Side: 1 Essentials + 1 Explore Further) */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-6 pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Areas to Explore Next
                </h3>
              </div>
              <span className="text-xs sm:text-sm font-bold text-[#10788b]">
                Tailored Learning &amp; Strategic Angles
              </span>
            </div>

            {(() => {
              const formatCardTitle = (rawTitle?: string) => {
                if (!rawTitle) return "''";
                const clean = rawTitle
                  .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
                  .replace(/^['"]+|['"]+$/g, '')
                  .trim();
                return `'${clean}'`;
              };

              const essentialCard = summary.classicRoutes?.[0] || {
                title: 'Rapid Prototype Testing',
                rationale: 'Put a 1-page prototype in front of 5 target users this week to see what resonates.',
                whyItFits: 'Testing rough, clickable or paper versions of your concept directly with potential users to observe real reactions before writing extensive code. For your project, this bridges your studies with early founder execution by ensuring you build what people actually need.',
                resource: 'The Mom Test by Rob Fitzpatrick',
              };

              const exploreFurtherCard = summary.nonLinearRoutes?.[0] || {
                title: 'Everyday Habit Mechanics',
                rationale: 'Design subtle feedback loops so users return naturally without intrusive push notifications.',
                whyItFits: 'Studying the behavioral triggers, routine actions, and intrinsic feedback loops that make a product an effortless daily habit. For your project, this elevates technical execution by designing intuitive engagement rather than relying on noisy notifications.',
                resource: 'Hooked by Nir Eyal',
              };

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Card 1: Essentials */}
                  <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/60 hover:bg-white hover:border-[#10788b]/30 hover:shadow-sm transition-all duration-200 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-2.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#10788b] bg-[#10788b]/10 px-2.5 py-1 rounded-full">
                          Essentials
                        </span>
                      </div>
                      <h4 className="font-extrabold text-slate-900 text-base sm:text-lg tracking-tight mb-4">
                        {formatCardTitle(essentialCard.title)}
                      </h4>

                      {/* Part 1: Key Area of Research */}
                      <div className="mb-3.5 p-3.5 rounded-xl bg-white border border-slate-200/80">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1">
                          🔍 Key Area of Research
                        </span>
                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                          {essentialCard.whyItFits || essentialCard.rationale}
                        </p>
                      </div>

                      {/* Part 2: Recommended Resource */}
                      {essentialCard.resource && (
                        <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                            📚 Recommended Book / Resource
                          </span>
                          <p className="text-xs sm:text-sm text-slate-800 font-semibold leading-relaxed">
                            {essentialCard.resource}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card 2: Explore Further */}
                  <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/60 hover:bg-white hover:border-[#7C3AED]/30 hover:shadow-sm transition-all duration-200 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-2.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#7C3AED] bg-[#7C3AED]/10 px-2.5 py-1 rounded-full">
                          Explore Further
                        </span>
                      </div>
                      <h4 className="font-extrabold text-slate-900 text-base sm:text-lg tracking-tight mb-4">
                        {formatCardTitle(exploreFurtherCard.title)}
                      </h4>

                      {/* Part 1: Key Area of Research */}
                      <div className="mb-3.5 p-3.5 rounded-xl bg-white border border-slate-200/80">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1">
                          🔍 Key Area of Research
                        </span>
                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                          {exploreFurtherCard.whyItFits || exploreFurtherCard.rationale}
                        </p>
                      </div>

                      {/* Part 2: Recommended Resource */}
                      {exploreFurtherCard.resource && (
                        <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                            📚 Recommended Book / Resource
                          </span>
                          <p className="text-xs sm:text-sm text-slate-800 font-semibold leading-relaxed">
                            {exploreFurtherCard.resource}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Primary Transition to Screen 9 (Email Capture) + Download PDF + Secondary Actions */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Button onClick={onReviewAnswers} variant="secondary" className="flex-1 sm:flex-initial">
                <ArrowLeftIcon className="w-4 h-4" />
                <span>Review Responses</span>
              </Button>
              <Button onClick={onReset} variant="outline" className="flex-1 sm:flex-initial">
                <span>Start New</span>
              </Button>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Button
                onClick={handleExportPDF}
                disabled={isExportingPDF}
                variant="outline"
                className="flex-1 sm:flex-initial py-4 px-5 text-sm font-bold shadow-2xs flex items-center justify-center gap-2"
              >
                {isExportingPDF ? (
                  <>
                    <span className="w-4 h-4 border-2 border-slate-700 border-t-transparent rounded-full animate-spin" />
                    <span>Preparing PDF...</span>
                  </>
                ) : (
                  <>
                    <span className="apple-emoji text-base">📄</span>
                    <span>Download PDF</span>
                  </>
                )}
              </Button>

              <Button
                onClick={onContinueToEmail}
                className="flex-1 sm:flex-initial py-4 px-7 text-sm sm:text-base font-bold shadow-sm flex items-center justify-center gap-2"
              >
                <span>Send Email to Receive PDF</span>
                <ArrowRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// STAGE 4 — SCREEN 9: ADD YOUR EMAIL TO GET YOUR FOUNDER PROFILE
// ==========================================

interface EmailScreenProps {
  userName: string;
  degreeArea: string;
  conceptAnchor: string;
  pathwayChoice: Pathway;
  userEmail: string;
  setUserEmail: (val: string) => void;
  summary: FounderSummary | null;
  onSubmitEmail: (email: string, pdfBlob?: Blob | null) => Promise<boolean>;
  onBackToProfile: () => void;
  onReset: () => void;
}

const EmailScreen: React.FC<EmailScreenProps> = ({
  userName,
  degreeArea,
  conceptAnchor,
  pathwayChoice,
  userEmail,
  setUserEmail,
  summary,
  onSubmitEmail,
  onBackToProfile,
  onReset,
}) => {
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  const [resultMessage, setResultMessage] = useState<string>('');
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const handleExportPDF = async () => {
    if (!summary || isExportingPDF) return;
    setIsExportingPDF(true);
    try {
      await generateFounderPDF({
        userName,
        degreeArea,
        conceptAnchor,
        summary,
        pathwayChoice,
      });
    } catch (err) {
      console.error('Error generating Founder PDF:', err);
    } finally {
      setIsExportingPDF(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail.trim() || sending) return;

    setSending(true);
    setResultMessage('Preparing your Founder Profile PDF & sending confirmation...');

    // 1. Generate the PDF and automatically download it to the student's device
    let generatedBlob: Blob | null = null;
    try {
      if (summary) {
        generatedBlob = await generateFounderPDF({
          userName,
          degreeArea,
          conceptAnchor,
          summary,
          pathwayChoice,
        });
      }
    } catch (pdfErr) {
      console.error('Error generating PDF on email submit:', pdfErr);
    }

    setResultMessage('Saving your response...');

    // 2. Submit the form data with PDF attachment to Web3Forms
    try {
      await onSubmitEmail(userEmail.trim(), generatedBlob);
    } catch (formErr) {
      console.warn('Submission warning:', formErr);
    }

    setSending(false);
    setResultMessage('Your PDF is ready!');
    setSaved(true);
  };

  const safeName = (userName || 'Student').replace(/[^a-zA-Z0-9]/g, '-');

  return (
    <div className="w-full max-w-xl mx-auto py-8 sm:py-12 animate-fade-in text-center">
      {!saved ? (
        <>
          <div className="mb-8">
            <div className="text-5xl apple-emoji mb-4">📄</div>
            <h2
              className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Send Your Email to Receive Your PDF
            </h2>
            <p className="text-slate-500 mt-2 text-sm sm:text-base max-w-md mx-auto">
              Enter your email to receive your tailored{' '}
              <span className="font-semibold text-slate-700">
                {summary?.profileName || 'Founder'}
              </span>{' '}
              profile and execution roadmap PDF.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 max-w-md mx-auto">
            <div>
              <label htmlFor="user-email-input" className="sr-only">
                Email Address
              </label>
              <input
                id="user-email-input"
                name="email"
                type="email"
                required
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="Enter your personal email (e.g. name@gmail.com)"
                className="w-full px-5 py-4 bg-white text-slate-900 border border-slate-200/90 shadow-2xs rounded-2xl text-center focus:ring-4 focus:ring-[#10788b]/10 focus:border-[#10788b] outline-none text-base transition"
              />
              <p className="text-xs text-slate-400 mt-2">
                We suggest using your personal email so you can always access your profile after graduating.
              </p>
            </div>

            <Button
              type="submit"
              disabled={!userEmail.trim() || sending}
              className="w-full py-4 text-base"
            >
              <span>{sending ? 'Sending & Preparing PDF...' : 'Send My Email to Receive PDF'}</span>
              <span className="apple-emoji">🚀</span>
            </Button>

            {resultMessage && (
              <p className="text-xs font-medium text-slate-500 pt-1">{resultMessage}</p>
            )}
          </form>

          <div className="flex items-center justify-between max-w-md mx-auto pt-8 mt-6 border-t border-slate-100">
            <button
              type="button"
              onClick={onBackToProfile}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer inline-flex items-center gap-1.5"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span>Back to Profile</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Finish & Start New Assessment
            </button>
          </div>
        </>
      ) : (
        <div className="py-8 space-y-6 animate-fade-in">
          <div className="text-6xl apple-emoji">🎉</div>
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              You are all set{userName ? `, ${userName}` : ''}!
            </h2>
            <p className="text-slate-600 text-base max-w-md mx-auto">
              Your <span className="font-semibold text-slate-900">{summary?.profileName}</span>{' '}
              Founder Profile PDF has been generated and downloaded, and your responses have been saved for{' '}
              <span className="font-semibold text-slate-900">{userEmail}</span>.
            </p>
          </div>

          <div className="p-4 max-w-md mx-auto rounded-2xl bg-teal-50/70 border border-teal-200/80 text-xs sm:text-sm text-slate-700 leading-relaxed text-center">
            💡 Check your device downloads folder for <strong className="text-slate-900">{safeName}-Yenko-Founder-Profile.pdf</strong>. Need another copy? Click below anytime.
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              onClick={handleExportPDF}
              disabled={isExportingPDF}
              className="py-3.5 px-6 text-sm font-bold shadow-sm flex items-center justify-center gap-2"
            >
              {isExportingPDF ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Preparing PDF...</span>
                </>
              ) : (
                <>
                  <span className="apple-emoji text-base">📄</span>
                  <span>Download PDF Again</span>
                </>
              )}
            </Button>
            <Button onClick={onBackToProfile} variant="secondary">
              <ArrowLeftIcon className="w-4 h-4" />
              <span>View Profile</span>
            </Button>
            <Button onClick={onReset} variant="outline">
              <span>Start New</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

// ==========================================
// STAGE 3 — DELIBERATE INTERACTIVE LOADING SCREEN
// ==========================================

const LoadingAnimation: React.FC<{ userName: string }> = ({ userName }) => {
  const steps = [
    { emoji: '🎓', text: 'Connecting your study area with your responses...' },
    { emoji: '🧭', text: 'Mapping out your founder instincts and strengths...' },
    { emoji: '✨', text: `Preparing ${userName ? `${userName}'s` : 'your'} Founder Archetype reveal...` },
  ];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 1150);
    return () => clearInterval(timer);
  }, [steps.length]);

  return (
    <div className="py-8 space-y-6">
      <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
        <svg
          className="animate-spin w-20 h-20 text-[#10788b] absolute inset-0"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-15"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="2.5"
          />
          <path
            className="opacity-90"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
        <span key={index} className="text-3xl apple-emoji animate-scale-pop">
          {steps[index].emoji}
        </span>
      </div>

      <div className="space-y-2">
        <p key={index} className="text-slate-900 font-bold text-lg animate-fade-in">
          {steps[index].text}
        </p>
        <div className="flex items-center justify-center gap-1.5 pt-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i <= index ? 'w-6 bg-[#10788b]' : 'w-2 bg-slate-200'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default App;