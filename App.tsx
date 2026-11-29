import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Screen,
  PlanAnswers,
  EMPTY_ANSWERS,
  Roadmap,
  ParsedPdf,
  FocusSuggestion,
  AssumptionSuggestion,
  Reflection,
  Analysis,
  Realness,
  YearPlan,
} from './types';
import {
  ROUTE_OPTIONS,
  STAGE_OPTIONS,
  INDUSTRY_OPTIONS,
  WIN_OPTIONS,
  STRUGGLE_OPTIONS,
  SURPRISE_OPTIONS,
  FUEL_OPTIONS,
  ENERGY_OPTIONS,
  HOURS_OPTIONS,
  LIST_OPTIONS,
  REAL_OPTIONS,
  OUTSIDE_OPTIONS,
} from './constants';
import {
  checkCompleteness,
  strugglesSubtitle,
  surpriseSubtitle,
  fuelSubtitle,
  reflectAboutYou,
  reflectOnYear,
  suggestFocusAreas,
  suggestAssumptions,
  buildRoadmap,
  buildAnalysis,
  deriveClarity,
  shortFocus,
  parsePdf,
  sampleParsedPdf,
  FIELD_LABELS,
  PDF_REQUIRED_FIELDS,
  displayValue,
  labelOf,
} from './engine';
import { CheckIcon, ArrowRightIcon, ArrowLeftIcon } from './icons';
import { PdfPreview } from './pdfPreview';

// PROTOTYPE: no AI calls yet — reflections, analysis and roadmap come from rules.
// Answers + email ARE sent to Web3Forms on the last screen (see submitToWeb3Forms).
const PROTOTYPE_MODE = true;
const WEB3FORMS_KEY = 'a428a6d7-1487-45a4-bead-05f98eb7781f';
const WORKBOOK_URL = `${import.meta.env.BASE_URL}YLS3_Workbook.pdf`;

// ==========================================
// STEP METADATA MAP (FOR PROGRESS BAR)
// ==========================================

const STEP_META: Partial<Record<Screen, { step: number }>> = {
  [Screen.Building]: { step: 1 },
  [Screen.Industry]: { step: 2 },
  [Screen.Reflect1]: { step: 2 },
  [Screen.Wins]: { step: 3 },
  [Screen.Struggles]: { step: 4 },
  [Screen.Surprise]: { step: 5 },
  [Screen.Reflect2]: { step: 5 },
  [Screen.Fuel]: { step: 6 },
  [Screen.Capacity]: { step: 7 },
  [Screen.List]: { step: 8 },
  [Screen.Analysis]: { step: 9 },
  [Screen.Focus]: { step: 10 },
  [Screen.Assumption]: { step: 11 },
  [Screen.Review]: { step: 12 },
};
const TOTAL_STEPS = 12;

// ==========================================
// SAVE & RESUME (same device + browser)
// PROTOTYPE: local only. Live: also write to the data store after each section.
// ==========================================

const STORAGE_KEY = 'yls3-session-v2';

interface SavedSession {
  answers: PlanAnswers;
  screen: Screen;
  parsedPdf: ParsedPdf | null;
  analysis: Analysis | null;
  roadmap: Roadmap | null;
  savedAt: number;
}

const loadSession = (): SavedSession | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedSession;
    if (!saved?.answers || typeof saved.screen !== 'number' || saved.screen === Screen.Welcome) return null;
    return { ...saved, answers: { ...EMPTY_ANSWERS, ...saved.answers } };
  } catch {
    return null;
  }
};

const saveSession = (session: SavedSession) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    /* storage unavailable (e.g. private browsing) — the app still works */
  }
};

const clearSession = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
};

const sectionName = (screen: Screen): string => {
  if (screen <= Screen.Route) return 'getting started';
  if (screen <= Screen.PdfConfirm) return 'uploading your template';
  if (screen <= Screen.Reflect1) return 'About you';
  if (screen <= Screen.Reflect2) return 'Look back on 2026';
  if (screen <= Screen.Capacity) return 'Your fuel';
  if (screen <= Screen.Assumption) return 'Look ahead';
  if (screen === Screen.Review) return 'reviewing your answers';
  return 'your Q1 roadmap';
};
const pad = (n: number) => String(n).padStart(2, '0');

// Shared style tokens (copied from the KCL screens so the look stays identical)
const CARD_BASE =
  'group rounded-2xl border text-left transition-all duration-200 cursor-pointer hover:-translate-y-0.5';
const CARD_ON = 'border-[#10788b] bg-[#10788b]/[0.04] ring-2 ring-[#10788b]/20 shadow-sm animate-scale-pop';
const CARD_OFF = 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60 hover:shadow-sm';
const TEXTAREA =
  'w-full p-3.5 bg-slate-50/80 text-slate-900 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-4 focus:ring-[#10788b]/10 focus:border-[#10788b] outline-none transition';
const RECAP_CARD = 'p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50';
const RECAP_LABEL = 'text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1';

// ==========================================
// HEADER & FOOTER
// ==========================================

interface HeaderProps {
  screen: Screen;
  onReset: () => void;
}

const Header: React.FC<HeaderProps> = ({ screen, onReset }) => {
  if (screen === Screen.Welcome) return null;
  const activeStepMeta = STEP_META[screen];

  return (
    <header className="w-full bg-white/90 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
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

        {activeStepMeta ? (
          <div className="flex items-center gap-4 flex-1 max-w-md">
            <div className="flex items-center gap-1.5 w-full" aria-label={`Step ${activeStepMeta.step} of ${TOTAL_STEPS}`}>
              {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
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
              {pad(activeStepMeta.step)} / {pad(TOTAL_STEPS)}
            </span>
          </div>
        ) : (
          <div />
        )}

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
      <span>© 2026 Yenko{PROTOTYPE_MODE ? ' · Prototype — answers stay on this device' : ''}</span>
    </div>
  </footer>
);

// ==========================================
// BUTTON
// ==========================================

interface ButtonProps extends React.PropsWithChildren {
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  variant?: 'primary' | 'secondary' | 'outline';
  className?: string;
}

const Button: React.FC<ButtonProps> = ({
  children,
  onClick,
  disabled = false,
  type = 'button',
  variant = 'primary',
  className = '',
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
    <button type={type} onClick={onClick} disabled={disabled} className={`${baseClasses} ${variantStyle} ${className}`}>
      {children}
    </button>
  );
};

// ==========================================
// SHARED QUESTION BUILDING BLOCKS
// ==========================================

const SectionBadge: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="text-xs font-bold uppercase tracking-wider text-[#10788b] bg-[#10788b]/10 px-3 py-1 rounded-full inline-block mb-2">
    {children}
  </span>
);

const QuestionHeader: React.FC<{ badge?: string; title: string; subtitle?: string }> = ({ badge, title, subtitle }) => (
  <div className="mb-8 text-center">
    {badge && <SectionBadge>{badge}</SectionBadge>}
    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight" style={{ textWrap: 'balance' }}>
      {title}
    </h2>
    {subtitle && <p className="text-slate-500 mt-1.5 text-sm sm:text-base max-w-xl mx-auto">{subtitle}</p>}
  </div>
);

const Indicator: React.FC<{ on: boolean; multi?: boolean }> = ({ on, multi }) => (
  <div
    className={`w-5 h-5 ${multi ? 'rounded-md' : 'rounded-full'} border flex items-center justify-center shrink-0 transition-all ${
      on ? 'border-[#10788b] bg-[#10788b] text-white' : 'border-slate-300 bg-white'
    }`}
  >
    {on && <CheckIcon className="w-3 h-3" />}
  </div>
);

/** List-style option row (from the KCL Blocker / Past Experience screens). */
const OptionRow: React.FC<{
  emoji?: string;
  label: string;
  description?: string;
  selected: boolean;
  multi?: boolean;
  onClick: () => void;
}> = ({ emoji, label, description, selected, multi, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full p-4 sm:p-5 flex items-center gap-4 ${CARD_BASE} ${selected ? CARD_ON : CARD_OFF}`}
  >
    {emoji && <span className="text-2xl sm:text-3xl apple-emoji shrink-0">{emoji}</span>}
    <div className="flex-grow">
      <h3 className="font-bold text-slate-900 text-sm sm:text-base">{label}</h3>
      {description && <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-relaxed">{description}</p>}
    </div>
    <Indicator on={selected} multi={multi} />
  </button>
);

/** Grid tile option (from the KCL Context Check / Skillsets screens). */
const OptionTile: React.FC<{
  emoji?: string;
  label: string;
  description?: string;
  selected: boolean;
  multi?: boolean;
  onClick: () => void;
}> = ({ emoji, label, description, selected, multi, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`p-5 flex flex-col justify-between ${CARD_BASE} ${selected ? CARD_ON : CARD_OFF}`}
  >
    <div className="flex items-center justify-between w-full mb-3">
      <span className="text-3xl apple-emoji">{emoji}</span>
      <Indicator on={selected} multi={multi} />
    </div>
    <div>
      <h3 className="font-bold text-slate-900 text-base">{label}</h3>
      {description && <p className="text-xs text-slate-500 mt-1 leading-relaxed">{description}</p>}
    </div>
  </button>
);

const NavRow: React.FC<{
  onBack: () => void;
  onNext: () => void;
  disabled?: boolean;
  nextLabel?: string;
  backLabel?: string;
}> = ({ onBack, onNext, disabled, nextLabel = 'Next Step', backLabel = 'Back' }) => (
  <div className="flex justify-between items-center pt-4">
    <Button onClick={onBack} variant="secondary">
      <ArrowLeftIcon className="w-4 h-4" />
      <span>{backLabel}</span>
    </Button>
    <Button onClick={onNext} disabled={disabled}>
      <span>{nextLabel}</span>
      <ArrowRightIcon className="w-4 h-4" />
    </Button>
  </div>
);

/** The gentle completeness nudge. Never blocks — "Continue anyway" always works. */
const NudgeBox: React.FC<{ hint: string; onAddMore: () => void; onContinue: () => void }> = ({
  hint,
  onAddMore,
  onContinue,
}) => (
  <div className="mt-3 p-4 rounded-2xl bg-teal-50/70 border border-teal-200/80 text-left animate-fade-in">
    <p className="text-sm text-slate-700 leading-relaxed">
      <span className="apple-emoji mr-1.5">💬</span>
      <span className="font-semibold text-slate-900">Want to add a little more?</span> {hint}
    </p>
    <div className="flex flex-wrap gap-2 mt-3">
      <button
        type="button"
        onClick={onAddMore}
        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#10788b] text-white hover:bg-[#0d6373] cursor-pointer"
      >
        I'll add more
      </button>
      <button
        type="button"
        onClick={onContinue}
        className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer"
      >
        Continue anyway
      </button>
    </div>
  </div>
);

/**
 * "Tap, then tell us more" text box with the built-in nudge.
 * The parent calls `tryNext()` from its Next button.
 */
function useStoryNudge(text: string, hint: string, onNext: () => void, minWords = 6) {
  const [showNudge, setShowNudge] = useState(false);
  const [nudgedOnce, setNudgedOnce] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  const tryNext = () => {
    const { needsNudge } = checkCompleteness(text, hint, minWords);
    if (needsNudge && !nudgedOnce) {
      setShowNudge(true);
      setNudgedOnce(true);
      return;
    }
    onNext();
  };
  const addMore = () => {
    setShowNudge(false);
    ref.current?.focus();
  };
  const nudge = showNudge ? <NudgeBox hint={hint} onAddMore={addMore} onContinue={onNext} /> : null;
  return { tryNext, nudge, ref, hideNudge: () => setShowNudge(false) };
}

const StoryBox: React.FC<{
  id: string;
  label: string;
  helper?: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  optional?: boolean;
  nudge?: React.ReactNode;
}> = ({ id, label, helper, placeholder, value, onChange, textareaRef, optional, nudge }) => (
  <div className="pt-2 animate-fade-in">
    <label htmlFor={id} className="block text-sm font-bold text-slate-900 mb-1">
      {label} {optional && <span className="font-normal text-slate-400">(Optional)</span>}
    </label>
    {helper && <p className="text-xs text-slate-500 mb-2.5">{helper}</p>}
    <textarea
      id={id}
      ref={textareaRef}
      rows={3}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={TEXTAREA}
    />
    {nudge}
  </div>
);

// ==========================================
// INTERSTITIAL INSIGHT (unchanged from KCL)
// ==========================================

const Spinner: React.FC<{ emoji: string }> = ({ emoji }) => (
  <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
    <svg className="animate-spin w-20 h-20 text-[#10788b] absolute inset-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-15" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
    <span className="text-3xl apple-emoji animate-scale-pop">{emoji}</span>
  </div>
);

const InterstitialInsightView: React.FC<{ emoji: string; title?: string; insight: string; onContinue: () => void }> = ({
  emoji,
  title = 'Founder Insight',
  insight,
  onContinue,
}) => {
  const onContinueRef = useRef(onContinue);
  onContinueRef.current = onContinue;
  useEffect(() => {
    const autoProceed = setTimeout(() => onContinueRef.current(), 3800);
    return () => clearTimeout(autoProceed);
  }, []);

  return (
    <div className="py-12 sm:py-16 text-center max-w-xl mx-auto space-y-6">
      <Spinner emoji={emoji} />
      <div className="space-y-3 px-4">
        <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#10788b] bg-[#10788b]/10 px-3.5 py-1 rounded-full">
          {title}
        </span>
        <p className="text-slate-900 font-bold text-lg sm:text-xl leading-relaxed max-w-md mx-auto animate-fade-in" style={{ textWrap: 'balance' }}>
          {insight}
        </p>
      </div>
    </div>
  );
};

// ==========================================
// MAIN APP
// ==========================================

const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>(Screen.Welcome);
  const [answers, setAnswers] = useState<PlanAnswers>(EMPTY_ANSWERS);
  const update = (patch: Partial<PlanAnswers>) => setAnswers((prev) => ({ ...prev, ...patch }));

  const [parsedPdf, setParsedPdf] = useState<ParsedPdf | null>(null);
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const [resumable, setResumable] = useState<SavedSession | null>(() => loadSession());

  const [interstitialInsight, setInterstitialInsight] = useState<{ emoji: string; title?: string; insight: string } | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Anything still queued from a dropped connection gets another try on load.
  useEffect(() => {
    flushOutbox();
  }, []);

  // Save as they go. Skipped on the welcome screen so a saved session isn't overwritten before they choose.
  useEffect(() => {
    if (screen === Screen.Welcome) return;
    saveSession({ answers, screen, parsedPdf, analysis, roadmap, savedAt: Date.now() });
  }, [answers, screen, parsedPdf, analysis, roadmap]);

  const resumeSession = () => {
    if (!resumable) return;
    const saved = resumable;
    let target = saved.screen;
    if ((target === Screen.Roadmap || target === Screen.Email) && !saved.roadmap) target = Screen.Review;
    if (target === Screen.PdfConfirm && !saved.parsedPdf) target = Screen.PdfUpload;
    setAnswers(saved.answers);
    setParsedPdf(saved.parsedPdf);
    setRoadmap(saved.roadmap);
    setAnalysis(saved.analysis || (target === Screen.Analysis ? buildAnalysis(saved.answers) : null));
    setResumable(null);
    changeScreen(target);
  };

  const startFresh = () => {
    clearSession();
    setResumable(null);
  };

  const changeScreen = (nextScreen: Screen) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setScreen(nextScreen);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsTransitioning(false);
    }, 180);
  };

  const showInsightAndTransition = (emoji: string, insight: string, nextScreen: Screen, title = 'Founder Insight') => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setScreen(nextScreen);
      setInterstitialInsight({ emoji, title, insight });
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

  const handleReset = () => {
    setIsTransitioning(true);
    setTimeout(() => {
      clearSession();
      setResumable(null);
      setAnswers(EMPTY_ANSWERS);
      setParsedPdf(null);
      setRoadmap(null);
      setAnalysis(null);
      setShowPdf(false);
      setInterstitialInsight(null);
      setLoading(false);
      setScreen(Screen.Welcome);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setIsTransitioning(false);
    }, 200);
  };

  const focusSuggestions = useMemo(
    () => suggestFocusAreas(answers, analysis),
    [analysis, answers.stage, answers.struggles, answers.list, answers.route, answers.focusRefined]
  );

  /** PROTOTYPE stand-in for AI call 1 ("reading between the lines"), with a short loading moment. */
  const goToAnalysis = (patch: Partial<PlanAnswers> = {}) => {
    const snapshot = { ...answers, ...patch };
    snapshot.clarity = deriveClarity(snapshot);
    setAnswers(snapshot);
    setAnalysisLoading(true);
    changeScreen(Screen.Analysis);
    setTimeout(() => {
      setAnalysis(buildAnalysis(snapshot));
      setAnalysisLoading(false);
    }, 2400);
  };
  const chosenFocus = focusSuggestions.find((f) => f.id === answers.focusChoice);
  const focusTitle = chosenFocus?.title || answers.focusRefined || 'your Q1 focus';
  const assumptionSuggestions = useMemo(
    () => suggestAssumptions(answers, focusTitle),
    [answers.stage, answers.hours, focusTitle]
  );

  /**
   * PROTOTYPE stand-in for: save answers → rule checks → ONE AI call (JSON) → roadmap.
   * Keeps the KCL 3.6s paced reveal.
   */
  const generateRoadmap = async () => {
    setLoading(true);
    setScreen(Screen.Roadmap);
    const chosenAssumption = assumptionSuggestions.find((s) => s.id === answers.assumptionChoice) || assumptionSuggestions[0];
    if (!analysis) setAnalysis(buildAnalysis(answers));
    await new Promise((r) => setTimeout(r, 3600));
    setRoadmap(buildRoadmap(answers, focusTitle, chosenAssumption.testIdea));
    setLoading(false);
  };

  const renderScreen = () => {
    switch (screen) {
      case Screen.Welcome:
        return (
          <WelcomeScreen
            onStart={() => changeScreen(Screen.Name)}
            resumable={resumable}
            onResume={resumeSession}
            onStartFresh={startFresh}
          />
        );

      case Screen.Name:
        return (
          <NameScreen
            userName={answers.name}
            setUserName={(name) => update({ name })}
            onNext={() => changeScreen(Screen.Route)}
            onBack={() => changeScreen(Screen.Welcome)}
          />
        );

      case Screen.Route:
        return (
          <RouteScreen
            userName={answers.name}
            route={answers.route}
            onSelect={(route) => update({ route })}
            onNext={() => changeScreen(answers.route === 'pdf' ? Screen.PdfUpload : Screen.Building)}
            onBack={() => changeScreen(Screen.Name)}
          />
        );

      // ---------- ROUTE B: PDF ----------
      case Screen.PdfUpload:
        return (
          <PdfUploadScreen
            onParsed={(parsed) => {
              setParsedPdf(parsed);
              changeScreen(Screen.PdfConfirm);
            }}
            onBack={() => changeScreen(Screen.Route)}
          />
        );

      case Screen.PdfConfirm:
        return parsedPdf ? (
          <PdfConfirmScreen
            parsed={parsedPdf}
            onConfirm={(confirmed) =>
              goToAnalysis({
                ...confirmed,
                route: 'pdf',
                name: confirmed.name || answers.name,
                focusChoice: confirmed.focusRefined?.trim() ? 'template' : '',
                assumptionChoice: confirmed.assumptionText?.trim() ? 'own' : '',
              })
            }
            onBack={() => changeScreen(Screen.PdfUpload)}
          />
        ) : null;

      // ---------- ROUTE A: 1 · ABOUT YOU ----------
      case Screen.Building:
        return (
          <BuildingScreen
            answers={answers}
            update={update}
            onNext={() => {
              const stage = STAGE_OPTIONS.find((s) => s.value === answers.stage);
              if (stage?.insight) showInsightAndTransition(stage.emoji || '💡', stage.insight, Screen.Industry);
              else changeScreen(Screen.Industry);
            }}
            onBack={() => changeScreen(Screen.Route)}
          />
        );

      case Screen.Industry:
        return (
          <IndustryScreen
            industry={answers.industry}
            setIndustry={(industry) => update({ industry })}
            onNext={() => changeScreen(Screen.Reflect1)}
            onBack={() => changeScreen(Screen.Building)}
          />
        );

      case Screen.Reflect1:
        return (
          <ReflectionScreen
            reflection={reflectAboutYou(answers)}
            nextLabel="Look back on 2026"
            onNext={() => changeScreen(Screen.Wins)}
            onBack={() => changeScreen(Screen.Industry)}
            onEdit={() => changeScreen(Screen.Building)}
          />
        );

      // ---------- 2 · LOOK BACK ON 2026 ----------
      case Screen.Wins:
        return (
          <TapThenTellScreen
            badge="2 · Look back on 2026"
            title="What worked for you this year?"
            subtitle="Pick up to 2. Small wins count."
            options={WIN_OPTIONS}
            selected={answers.wins}
            onToggle={(wins) => update({ wins })}
            max={2}
            storyId="wins-story"
            storyLabel="Tell us about one of them"
            storyHelper="What happened, and what do you think made it work?"
            storyPlaceholder="e.g. My first product sold out in 3 weeks — mostly because I posted the making-of on TikTok every day..."
            storyHint="What made it work? The 'why' is what we'll build your Q1 on."
            story={answers.winsStory}
            onStory={(winsStory) => update({ winsStory })}
            onNext={() => changeScreen(Screen.Struggles)}
            onBack={() => changeScreen(Screen.Reflect1)}
          />
        );

      case Screen.Struggles:
        return (
          <TapThenTellScreen
            badge="2 · Look back on 2026"
            title="Where did you struggle?"
            subtitle={strugglesSubtitle(answers)}
            options={STRUGGLE_OPTIONS}
            selected={answers.struggles}
            onToggle={(struggles) => update({ struggles })}
            max={2}
            storyId="struggles-story"
            storyLabel="What happened?"
            storyHelper="Just the facts — describe it like you're telling a friend, not judging yourself."
            storyPlaceholder="e.g. Working full time, I kept jumping between content, packaging and stockists and never finished any of them..."
            storyHint="A specific moment helps us give you a plan that fits real life — e.g. when did it happen and what got in the way?"
            story={answers.strugglesStory}
            onStory={(strugglesStory) => update({ strugglesStory })}
            onNext={() => changeScreen(Screen.Surprise)}
            onBack={() => changeScreen(Screen.Wins)}
          />
        );

      case Screen.Surprise:
        return (
          <TapThenTellScreen
            badge="2 · Look back on 2026"
            title="What turned out differently than you expected?"
            subtitle={surpriseSubtitle(answers)}
            options={SURPRISE_OPTIONS}
            selected={answers.surprise ? [answers.surprise] : []}
            onToggle={(arr) => update({ surprise: arr[arr.length - 1] || '' })}
            max={1}
            storyId="surprise-story"
            storyLabel="What did you expect, and what actually happened?"
            storyPlaceholder="e.g. I thought students would be my main customers, but most orders came from parents buying for their kids..."
            storyHint="Try 'I thought… but actually…' — that gap is one of the most useful things you can bring into 2027."
            story={answers.surpriseStory}
            onStory={(surpriseStory) => update({ surpriseStory })}
            onNext={() => changeScreen(Screen.Reflect2)}
            onBack={() => changeScreen(Screen.Struggles)}
          />
        );

      case Screen.Reflect2:
        return (
          <ReflectionScreen
            reflection={reflectOnYear(answers)}
            insight={SURPRISE_OPTIONS.find((s) => s.value === answers.surprise)?.insight}
            followUpAnswer={answers.followUpAnswer}
            onFollowUp={(followUpAnswer) => update({ followUpAnswer })}
            simulateThinking
            nextLabel="Your fuel for 2027"
            onNext={() => changeScreen(Screen.Fuel)}
            onBack={() => changeScreen(Screen.Surprise)}
            onEdit={() => changeScreen(Screen.Wins)}
          />
        );

      // ---------- 3 · YOUR FUEL ----------
      case Screen.Fuel:
        return (
          <MultiTileScreen
            badge="3 · Your fuel"
            title="What do you already have going for you?"
            subtitle={fuelSubtitle(answers)}
            options={FUEL_OPTIONS}
            selected={answers.fuel}
            onToggle={(fuel) => update({ fuel })}
            onNext={() => changeScreen(Screen.Capacity)}
            onBack={() => changeScreen(Screen.Reflect2)}
          />
        );

      case Screen.Capacity:
        return (
          <CapacityScreen
            energy={answers.energy}
            hours={answers.hours}
            onEnergy={(energy) => update({ energy })}
            onHours={(hours) => update({ hours })}
            onNext={() => changeScreen(Screen.List)}
            onBack={() => changeScreen(Screen.Fuel)}
          />
        );

      case Screen.List:
        return (
          <ListScreen
            answers={answers}
            update={update}
            onNext={() => goToAnalysis()}
            onBack={() => changeScreen(Screen.Capacity)}
          />
        );

      case Screen.Analysis:
        return (
          <AnalysisScreen
            analysis={analysis}
            loading={analysisLoading}
            name={answers.name}
            onNext={() => changeScreen(Screen.Focus)}
            onBack={() => changeScreen(answers.route === 'pdf' ? Screen.PdfConfirm : Screen.List)}
            onEdit={() => changeScreen(answers.route === 'pdf' ? Screen.PdfConfirm : Screen.Wins)}
          />
        );

      // ---------- 4 · LOOK AHEAD TO Q1 ----------
      case Screen.Focus:
        return (
          <FocusScreen
            answers={answers}
            edge={analysis?.edge}
            suggestions={focusSuggestions}
            update={update}
            onNext={() => changeScreen(Screen.Assumption)}
            onBack={() => changeScreen(Screen.Analysis)}
          />
        );

      case Screen.Assumption:
        return (
          <AssumptionScreen
            answers={answers}
            focusTitle={answers.focusRefined || focusTitle}
            suggestions={assumptionSuggestions}
            update={update}
            onNext={() => changeScreen(Screen.Review)}
            onBack={() => changeScreen(Screen.Focus)}
          />
        );

      // ---------- WRAP-UP ----------
      case Screen.Review:
        return (
          <ReviewScreen
            answers={answers}
            update={update}
            onBuild={generateRoadmap}
            onBack={() => changeScreen(Screen.Assumption)}
          />
        );

      case Screen.Roadmap:
        return (
          <RoadmapScreen
            roadmap={roadmap}
            analysis={analysis}
            loading={loading}
            answers={answers}
            onContinueToEmail={() => changeScreen(Screen.Email)}
            onReview={() => changeScreen(Screen.Review)}
            onReset={handleReset}
          />
        );

      case Screen.Email:
        return (
          <EmailScreen
            answers={answers}
            roadmap={roadmap}
            onPreviewPdf={() => setShowPdf(true)}
            onComplete={clearSession}
            update={update}
            analysis={analysis}
            onBack={() => changeScreen(Screen.Roadmap)}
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
          className={`w-full transition-all duration-300 ${isTransitioning ? 'animate-page-exit pointer-events-none' : 'animate-page-enter'}`}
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
      {showPdf && roadmap && (
        <PdfPreview answers={answers} analysis={analysis || buildAnalysis(answers)} roadmap={roadmap} onClose={() => setShowPdf(false)} />
      )}
    </div>
  );
};

// ==========================================
// WELCOME
// ==========================================

const WelcomeScreen: React.FC<{
  onStart: () => void;
  resumable: SavedSession | null;
  onResume: () => void;
  onStartFresh: () => void;
}> = ({ onStart, resumable, onResume, onStartFresh }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') (resumable ? onResume : onStart)();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStart, onResume, resumable]);

  if (resumable) {
    const name = resumable.answers.name;
    return (
      <div className="w-full animate-fade-in max-w-xl mx-auto text-center">
        <div className="py-10 sm:py-14 space-y-6">
          <div className="text-5xl apple-emoji">👋</div>
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight" style={{ textWrap: 'balance' }}>
              Welcome back{name ? `, ${name}` : ''}
            </h1>
            <p className="text-slate-500 text-base sm:text-lg">
              Your answers are saved. You were on <span className="font-semibold text-slate-700">{sectionName(resumable.screen)}</span>.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button onClick={onResume} className="w-full sm:w-auto py-3.5 px-8 text-base rounded-2xl">
              <span>Pick up where I left off</span>
              <ArrowRightIcon className="w-4 h-4" />
            </Button>
            <Button onClick={onStartFresh} variant="secondary" className="w-full sm:w-auto py-3.5 px-6 text-base rounded-2xl">
              Start fresh
            </Button>
          </div>
          <p className="text-xs text-slate-400">Saved on this device only.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full animate-fade-in max-w-xl mx-auto text-center">
      <div className="py-10 sm:py-14 space-y-6">
        <div className="flex justify-center mb-3">
          <img
            src="https://i.postimg.cc/d3ck0wcp/Yenko-logo-draft-8-1-1.png"
            alt="Yenko Logo"
            referrerPolicy="no-referrer"
            className="h-16 sm:h-20 w-auto object-contain"
          />
        </div>
        <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest text-[#10788b] bg-[#10788b]/10 px-3.5 py-1 rounded-full">
          YLS3 · The 2027 Pre-Lock In
        </span>
        <div className="space-y-3">
          <h1
            className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Close 2026. <span className="text-[#10788b]">Lock in Q1.</span>
          </h1>
          <p className="text-slate-500 text-base sm:text-lg max-w-lg mx-auto">
            Look back on your year and leave with one clear bet for the next 90 days.
          </p>
        </div>
        <div className="pt-4 flex items-center justify-center">
          <Button onClick={onStart} className="py-3.5 px-10 text-base rounded-2xl">
            <span>Start</span>
            <ArrowRightIcon className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-xs text-slate-400">About 8 minutes · saves as you go</p>
        <p className="text-xs text-slate-500">
          Prefer to plan on paper or in your own time?{' '}
          <a href={WORKBOOK_URL} download="YLS3_Workbook.pdf" className="font-semibold text-[#10788b] hover:underline">
            Download the workbook
          </a>
        </p>
      </div>
    </div>
  );
};

// ==========================================
// NAME
// ==========================================

const NameScreen: React.FC<{
  userName: string;
  setUserName: (val: string) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ userName, setUserName, onNext, onBack }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);

  return (
    <div className="w-full max-w-xl mx-auto py-6 sm:py-10 animate-fade-in">
      <div className="mb-8 text-center space-y-2">
        <h2
          className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#10788b] tracking-tight flex items-center justify-center gap-2"
          style={{ textWrap: 'balance' }}
        >
          <span>Hey, Founder</span>
          <span className="apple-emoji">👋</span>
        </h2>
        <p className="text-lg sm:text-xl font-medium text-slate-600">What should we call you?</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (userName.trim()) onNext();
        }}
        className="space-y-8"
      >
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
// ROUTE CHOICE (repurposed KCL fork)
// ==========================================

const RouteScreen: React.FC<{
  userName: string;
  route: PlanAnswers['route'];
  onSelect: (r: 'app' | 'pdf') => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ userName, route, onSelect, onNext, onBack }) => (
  <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
    <QuestionHeader
      title={`Hey ${userName || 'there'}, how do you want to plan?`}
      subtitle="Both get you the same personalised Q1 roadmap."
    />
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
      {ROUTE_OPTIONS.map((opt) => {
        const isSelected = route === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onSelect(opt.value as 'app' | 'pdf')}
            className={`p-6 flex flex-col justify-between relative ${CARD_BASE} ${isSelected ? CARD_ON : CARD_OFF}`}
          >
            <div className="flex items-center justify-between w-full mb-4">
              <span className="text-4xl apple-emoji">{opt.emoji}</span>
              <Indicator on={isSelected} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{opt.label}</h3>
              <p className="text-slate-600 font-medium text-sm mt-1 leading-snug">{opt.subtitle}</p>
            </div>
          </button>
        );
      })}
    </div>
    <NavRow onBack={onBack} onNext={onNext} disabled={!route} />
  </div>
);

// ==========================================
// 1 · ABOUT YOU
// ==========================================

const BuildingScreen: React.FC<{
  answers: PlanAnswers;
  update: (p: Partial<PlanAnswers>) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ answers, update, onNext, onBack }) => {
  const { tryNext, nudge, ref } = useStoryNudge(
    answers.building,
    'Who is it for, and what problem does it solve? One sentence is plenty.',
    onNext,
    8
  );
  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <QuestionHeader
        badge="1 · About you"
        title="What are you building, and where are you at?"
        subtitle="Pick your stage, then tell us about it in a sentence or two."
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-6">
        {STAGE_OPTIONS.map((opt) => (
          <OptionTile
            key={opt.value}
            emoji={opt.emoji}
            label={opt.label}
            description={opt.description}
            selected={answers.stage === opt.value}
            onClick={() => update({ stage: opt.value })}
          />
        ))}
      </div>
      {answers.stage && (
        <div className="mb-6">
          <StoryBox
            id="building-input"
            label="Tell us about what you're building 🚀"
            helper="Who is it for, and what problem does it solve?"
            placeholder="e.g. A skincare brand for people with eczema-prone skin, starting with a gentle body balm..."
            value={answers.building}
            onChange={(building) => update({ building })}
            textareaRef={ref}
            nudge={nudge}
          />
        </div>
      )}
      <NavRow onBack={onBack} onNext={tryNext} disabled={!answers.stage || !answers.building.trim()} />
    </div>
  );
};

const IndustryScreen: React.FC<{
  industry: string;
  setIndustry: (v: string) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ industry, setIndustry, onNext, onBack }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="w-full max-w-xl mx-auto py-6 sm:py-10 animate-fade-in">
      <QuestionHeader
        badge="1 · About you"
        title="Which industry are you in?"
        subtitle="We'll use this to match you with your table tonight."
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (industry.trim()) onNext();
        }}
        className="space-y-6"
      >
        <input
          ref={inputRef}
          type="text"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          placeholder="Type your industry, or pick one below..."
          className="w-full px-5 py-4 text-base sm:text-lg font-medium bg-white text-slate-900 border border-slate-200/90 shadow-2xs rounded-2xl focus:ring-4 focus:ring-[#10788b]/10 focus:border-[#10788b] transition-all placeholder-slate-400 outline-none text-center sm:text-left"
        />
        <div>
          <span className="block text-xs font-mono font-semibold uppercase tracking-wider text-slate-400 mb-3 text-center sm:text-left">
            Popular picks:
          </span>
          <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
            {INDUSTRY_OPTIONS.map((opt) => {
              const isSelected = industry.trim().toLowerCase() === opt.label.toLowerCase();
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setIndustry(opt.label)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#10788b] text-white border border-[#10788b] shadow-2xs'
                      : 'bg-white text-slate-700 border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/80'
                  }`}
                >
                  <span className="apple-emoji text-sm">{opt.emoji}</span>
                  <span>{opt.label}</span>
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
          <Button type="submit" disabled={!industry.trim()}>
            <span>Next Step</span>
            <ArrowRightIcon className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </div>
  );
};

const SingleChoiceScreen: React.FC<{
  badge: string;
  title: string;
  subtitle: string;
  options: { value: string; label: string; emoji?: string; description?: string }[];
  value: string;
  onSelect: (v: string) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ badge, title, subtitle, options, value, onSelect, onNext, onBack }) => (
  <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
    <QuestionHeader badge={badge} title={title} subtitle={subtitle} />
    <div className="space-y-3 mb-6">
      {options.map((opt) => (
        <OptionRow
          key={opt.value}
          emoji={opt.emoji}
          label={opt.label}
          description={opt.description}
          selected={value === opt.value}
          onClick={() => onSelect(opt.value)}
        />
      ))}
    </div>
    <NavRow onBack={onBack} onNext={onNext} disabled={!value} />
  </div>
);

// ==========================================
// "HERE'S WHAT WE'RE HEARING" CARD
// ==========================================

const ReflectionScreen: React.FC<{
  reflection: Reflection;
  insight?: string;
  followUpAnswer?: string;
  onFollowUp?: (v: string) => void;
  simulateThinking?: boolean;
  nextLabel: string;
  onNext: () => void;
  onBack: () => void;
  onEdit: () => void;
}> = ({ reflection, insight, followUpAnswer, onFollowUp, simulateThinking, nextLabel, onNext, onBack, onEdit }) => {
  // PROTOTYPE: a short pause where the live AI reflection call would run (5s timeout, template fallback).
  const [thinking, setThinking] = useState(Boolean(simulateThinking));
  useEffect(() => {
    if (!simulateThinking) return;
    const t = setTimeout(() => setThinking(false), 1400);
    return () => clearTimeout(t);
  }, [simulateThinking]);

  if (thinking) {
    return (
      <div className="py-12 sm:py-16 text-center max-w-xl mx-auto space-y-6">
        <Spinner emoji="👂" />
        <p className="text-slate-900 font-bold text-lg animate-fade-in">Playing back your year...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <div className="mb-6 text-center">
        <div className="text-4xl apple-emoji mb-3">👂</div>
        <SectionBadge>Here's what we're hearing</SectionBadge>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight" style={{ textWrap: 'balance' }}>
          {reflection.headline}
        </h2>
      </div>

      <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-slate-50/50 mb-4">
        <ul className="space-y-3 text-sm sm:text-base text-slate-700 leading-relaxed">
          {reflection.points.map((p, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="text-[#10788b] font-bold mt-0.5 shrink-0">✓</span>
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onEdit}
          className="mt-4 text-xs font-semibold text-[#10788b] hover:underline cursor-pointer"
        >
          Not quite right? Edit your answers
        </button>
      </div>

      {insight && (
        <div className="p-5 rounded-2xl border border-teal-200/80 bg-teal-50/30 mb-4">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#10788b] block mb-1.5">
            Founder Insight
          </span>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{insight}</p>
        </div>
      )}

      {reflection.followUpQuestion && onFollowUp && (
        <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-white mb-2">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 block mb-1.5">
            <span className="apple-emoji mr-1">🤔</span> One question before we move on
          </span>
          <p className="font-bold text-slate-900 text-sm sm:text-base mb-3">{reflection.followUpQuestion}</p>
          <textarea
            rows={2}
            value={followUpAnswer}
            onChange={(e) => onFollowUp(e.target.value)}
            placeholder="Optional — a sentence is plenty"
            className={TEXTAREA}
          />
        </div>
      )}

      <NavRow onBack={onBack} onNext={onNext} nextLabel={nextLabel} />
    </div>
  );
};

// ==========================================
// 2 · TAP, THEN TELL US MORE
// ==========================================

const TapThenTellScreen: React.FC<{
  badge: string;
  title: string;
  subtitle: string;
  options: { value: string; label: string; emoji?: string }[];
  selected: string[];
  onToggle: (next: string[]) => void;
  max: number;
  storyId: string;
  storyLabel: string;
  storyHelper?: string;
  storyPlaceholder: string;
  storyHint: string;
  story: string;
  onStory: (v: string) => void;
  onNext: () => void;
  onBack: () => void;
}> = (p) => {
  const { tryNext, nudge, ref } = useStoryNudge(p.story, p.storyHint, p.onNext);
  const toggle = (value: string) => {
    if (p.max === 1) return p.onToggle([value]);
    if (p.selected.includes(value)) return p.onToggle(p.selected.filter((v) => v !== value));
    if (p.selected.length >= p.max) return p.onToggle([...p.selected.slice(1), value]);
    p.onToggle([...p.selected, value]);
  };
  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <QuestionHeader badge={p.badge} title={p.title} subtitle={p.subtitle} />
      <div className="space-y-3 mb-6">
        {p.options.map((opt) => (
          <OptionRow
            key={opt.value}
            emoji={opt.emoji}
            label={opt.label}
            selected={p.selected.includes(opt.value)}
            multi={p.max > 1}
            onClick={() => toggle(opt.value)}
          />
        ))}
      </div>
      {p.selected.length > 0 && (
        <div className="mb-6">
          <StoryBox
            id={p.storyId}
            label={p.storyLabel}
            helper={p.storyHelper}
            placeholder={p.storyPlaceholder}
            value={p.story}
            onChange={p.onStory}
            textareaRef={ref}
            optional
            nudge={nudge}
          />
        </div>
      )}
      <NavRow onBack={p.onBack} onNext={tryNext} disabled={p.selected.length === 0} />
    </div>
  );
};

// ==========================================
// 3 · YOUR FUEL
// ==========================================

const MultiTileScreen: React.FC<{
  badge: string;
  title: string;
  subtitle: string;
  options: { value: string; label: string; emoji?: string; description?: string }[];
  selected: string[];
  onToggle: (next: string[]) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ badge, title, subtitle, options, selected, onToggle, onNext, onBack }) => (
  <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
    <QuestionHeader badge={badge} title={title} subtitle={subtitle} />
    <p className="text-center text-xs font-mono font-semibold uppercase tracking-wider text-slate-400 -mt-4 mb-5">
      Pick all that apply
    </p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-4">
      {options.map((opt) => {
        const on = selected.includes(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onToggle(on ? selected.filter((v) => v !== opt.value) : [...selected, opt.value])}
            className={`p-4 sm:p-5 flex items-start gap-3.5 ${CARD_BASE} ${on ? CARD_ON : CARD_OFF}`}
          >
            <span className="text-2xl sm:text-3xl apple-emoji shrink-0 pt-0.5">{opt.emoji}</span>
            <div className="flex-grow">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">{opt.label}</h3>
              {opt.description && <p className="text-xs text-slate-500 mt-1 leading-relaxed">{opt.description}</p>}
            </div>
            <Indicator on={on} multi />
          </button>
        );
      })}
    </div>
    <NavRow onBack={onBack} onNext={onNext} disabled={selected.length === 0} />
  </div>
);

const CapacityScreen: React.FC<{
  energy: string;
  hours: string;
  onEnergy: (v: string) => void;
  onHours: (v: string) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ energy, hours, onEnergy, onHours, onNext, onBack }) => (
  <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
    <QuestionHeader
      badge="3 · Your fuel"
      title="How much do you have in the tank for Q1?"
      subtitle="Be honest — a plan that fits your real capacity beats an ambitious one you can't keep up."
    />
    <span className="block text-sm font-bold text-slate-900 mb-3">How's your energy going into January?</span>
    <div className="grid grid-cols-5 gap-2 sm:gap-3 mb-3">
      {ENERGY_OPTIONS.map((opt) => {
        const on = energy === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onEnergy(opt.value)}
            className={`p-3 sm:p-4 flex flex-col items-center text-center gap-1.5 ${CARD_BASE} ${on ? CARD_ON : CARD_OFF}`}
          >
            <span className="text-2xl sm:text-3xl apple-emoji">{opt.emoji}</span>
            <span className="text-[11px] sm:text-xs font-semibold text-slate-700 leading-tight">{opt.label}</span>
          </button>
        );
      })}
    </div>
    {(energy === '1' || energy === '2') && (
      <p className="text-xs sm:text-sm text-slate-600 bg-teal-50/70 border border-teal-200/80 rounded-xl px-4 py-3 mb-3 animate-fade-in">
        <span className="apple-emoji mr-1.5">💛</span>
        Thanks for being honest. We'll keep your Q1 plan lighter and build in recovery.
      </p>
    )}
    <span className="block text-sm font-bold text-slate-900 mb-3 mt-6">
      Realistically, how many hours a week can you give it in Q1?
    </span>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mb-6">
      {HOURS_OPTIONS.map((opt) => {
        const on = hours === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onHours(opt.value)}
            className={`p-4 flex flex-col items-center text-center gap-1.5 ${CARD_BASE} ${on ? CARD_ON : CARD_OFF}`}
          >
            <span className="text-2xl apple-emoji">{opt.emoji}</span>
            <span className="text-xs sm:text-sm font-bold text-slate-800">{opt.label}</span>
          </button>
        );
      })}
    </div>
    <NavRow onBack={onBack} onNext={onNext} disabled={!energy || !hours} />
  </div>
);

// ==========================================
// 4 · LOOK AHEAD TO Q1 (SUGGEST → CHOOSE → REFINE)
// ==========================================

// ==========================================
// 4 · LOOK AHEAD: YOUR 2027 LIST (replaces the clarity question)
// ==========================================

const ListScreen: React.FC<{
  answers: PlanAnswers;
  update: (p: Partial<PlanAnswers>) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ answers, update, onNext, onBack }) => {
  const [ownCount, setOwnCount] = useState(answers.listOwnName2 ? 2 : answers.listOwnName1 ? 1 : 0);
  const list = answers.list || {};
  const setReal = (key: string, real: Realness | null) => {
    const next = { ...list };
    if (real) next[key] = real;
    else delete next[key];
    update({ list: next, listNotSure: false });
  };
  const toggleItem = (key: string) => setReal(key, list[key] ? null : 'started');
  const count = Object.keys(list).filter((k) => !k.startsWith('own') || (k === 'own1' ? answers.listOwnName1 : answers.listOwnName2).trim()).length;

  const RealPicker: React.FC<{ itemKey: string }> = ({ itemKey }) => (
    <div className="grid grid-cols-3 gap-1.5 mt-3" role="radiogroup" aria-label="How real is this?">
      {REAL_OPTIONS.map((r) => {
        const on = list[itemKey] === r.value;
        return (
          <button
            key={r.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={(e) => {
              e.stopPropagation();
              setReal(itemKey, r.value);
            }}
            className={`px-2 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
              on ? 'bg-[#10788b] text-white' : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {r.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <QuestionHeader
        badge="4 · Look ahead"
        title="What's on your 2027 list?"
        subtitle="Tap the things you want to make happen next year, then tell us how real each one is."
      />
      <div className="space-y-2.5 mb-4">
        {LIST_OPTIONS.map((opt) => {
          const on = Boolean(list[opt.value]);
          return (
            <div key={opt.value} className={`${CARD_BASE} ${on ? CARD_ON : CARD_OFF} p-4`}>
              <button type="button" onClick={() => toggleItem(opt.value)} className="w-full flex items-center gap-3.5 text-left cursor-pointer">
                <span className="text-2xl apple-emoji shrink-0">{opt.emoji}</span>
                <span className="flex-grow font-bold text-slate-900 text-sm sm:text-base">{opt.label}</span>
                <Indicator on={on} multi />
              </button>
              {on && <RealPicker itemKey={opt.value} />}
            </div>
          );
        })}
        {(['own1', 'own2'] as const).slice(0, ownCount).map((k) => {
          const nameKey = k === 'own1' ? 'listOwnName1' : 'listOwnName2';
          const name = answers[nameKey];
          return (
            <div key={k} className={`${CARD_BASE} ${list[k] ? CARD_ON : CARD_OFF} p-4 cursor-default hover:translate-y-0`}>
              <div className="flex items-center gap-3.5">
                <span className="text-2xl apple-emoji shrink-0">✏️</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    update({ [nameKey]: e.target.value } as Partial<PlanAnswers>);
                    if (e.target.value.trim() && !list[k]) setReal(k, 'started');
                  }}
                  placeholder="Something else on your list..."
                  className="flex-grow min-w-0 px-3 py-2 rounded-xl text-sm bg-white border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:border-[#10788b] focus:ring-[#10788b]/20"
                />
              </div>
              {name.trim() && <RealPicker itemKey={k} />}
            </div>
          );
        })}
        {ownCount < 2 && (
          <button
            type="button"
            onClick={() => setOwnCount(ownCount + 1)}
            className="w-full p-3.5 rounded-2xl border border-dashed border-slate-300 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            + Add your own
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => update({ listNotSure: !answers.listNotSure, list: answers.listNotSure ? list : {} })}
        className={`w-full p-4 mb-6 flex items-center gap-3.5 ${CARD_BASE} ${answers.listNotSure ? CARD_ON : CARD_OFF}`}
      >
        <span className="text-2xl apple-emoji shrink-0">🧭</span>
        <div className="flex-grow">
          <h3 className="font-bold text-slate-900 text-sm sm:text-base">Not sure yet? Help me figure it out</h3>
          <p className="text-xs text-slate-500 mt-0.5">We'll suggest a few small experiments instead.</p>
        </div>
        <Indicator on={answers.listNotSure} multi />
      </button>

      <div className="mb-6">
        <span className="block text-sm font-bold text-slate-900 mb-1">
          Anything outside the business that matters in 2027? <span className="font-normal text-slate-400">(Optional)</span>
        </span>
        <p className="text-xs text-slate-500 mb-3">This helps us keep your plan realistic. It won't become a goal.</p>
        <div className="flex flex-wrap gap-2">
          {OUTSIDE_OPTIONS.map((o) => {
            const on = answers.outside.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => update({ outside: on ? answers.outside.filter((v) => v !== o.value) : [...answers.outside, o.value] })}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  on ? 'bg-[#10788b] text-white border border-[#10788b]' : 'bg-white text-slate-700 border border-slate-200/90 hover:bg-slate-50'
                }`}
              >
                <span className="apple-emoji text-sm">{o.emoji}</span>
                <span>{o.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <NavRow onBack={onBack} onNext={onNext} disabled={count === 0 && !answers.listNotSure} nextLabel="Read between the lines" />
    </div>
  );
};

/** Small context chip shown above a question, instead of repeating answers in the subtitle. */
const ContextChip: React.FC<{ emoji: string; label: string; text: string }> = ({ emoji, label, text }) => (
  <div className="flex justify-center mb-3">
    <span className="inline-flex items-center gap-1.5 max-w-full px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200/90 text-xs text-slate-600">
      <span className="apple-emoji shrink-0">{emoji}</span>
      <span className="font-semibold text-slate-800 shrink-0">{label}:</span>
      <span className="truncate">{text}</span>
    </span>
  </div>
);

/** Expandable opportunity pill: tap to choose and reveal why it fits. */
const OpportunityPill: React.FC<{
  s: FocusSuggestion;
  selected: boolean;
  onSelect: () => void;
}> = ({ s, selected, onSelect }) => (
  <div className={`${CARD_BASE} ${selected ? CARD_ON : CARD_OFF} overflow-hidden`}>
    <button type="button" onClick={onSelect} aria-expanded={selected} className="w-full p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer">
      <span className="text-2xl sm:text-3xl apple-emoji shrink-0">{s.emoji}</span>
      <div className="flex-grow min-w-0">
        <h3 className="font-bold text-slate-900 text-sm sm:text-base">{s.title}</h3>
        {s.basedOn && <p className="text-xs text-slate-500 mt-0.5">Builds on {s.basedOn}</p>}
      </div>
      <Indicator on={selected} />
    </button>
    {selected && (
      <div className="px-4 sm:px-5 pb-4 sm:pb-5 -mt-1 grid gap-2.5 animate-fade-in">
        <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1">Why this fits you</span>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{s.why}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1">What it could look like by March</span>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{s.byMarch}</p>
        </div>
      </div>
    )}
  </div>
);

const FocusScreen: React.FC<{
  answers: PlanAnswers;
  edge?: string;
  suggestions: FocusSuggestion[];
  update: (p: Partial<PlanAnswers>) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ answers, edge, suggestions, update, onNext, onBack }) => {
  const chosen = suggestions.find((s) => s.id === answers.focusChoice);
  const { tryNext, nudge, ref } = useStoryNudge(
    answers.focusRefined,
    'Try finishing the sentence "By 31st March, I will have…" — a number or a clear finish line helps.',
    onNext
  );
  const subtitle =
    answers.clarity === 'not-yet'
      ? 'A few directions worth exploring. Tap one to see why — or write your own.'
      : 'Tap an option to see why it fits, then make it yours.';

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      {edge && <ContextChip emoji="✨" label="Your edge" text={edge} />}
      <QuestionHeader badge="4 · Look ahead to Q1" title="What could your one focus be for Q1?" subtitle={subtitle} />
      <div className="space-y-3 mb-6">
        {suggestions.map((s) => (
          <OpportunityPill key={s.id} s={s} selected={answers.focusChoice === s.id} onSelect={() => update({ focusChoice: s.id })} />
        ))}
        <OptionRow
          emoji="✏️"
          label="Something else"
          description="I have my own focus in mind"
          selected={answers.focusChoice === 'own'}
          onClick={() => update({ focusChoice: 'own' })}
        />
      </div>
      {answers.focusChoice && (
        <div className="mb-6">
          <StoryBox
            id="focus-refine"
            label="Make it yours"
            helper="By 31st March 2027, I will have…"
            placeholder={chosen ? `e.g. ${chosen.byMarch}` : 'e.g. Landed 3 independent stockists in London'}
            value={answers.focusRefined}
            onChange={(focusRefined) => update({ focusRefined })}
            textareaRef={ref}
            nudge={nudge}
          />
        </div>
      )}
      <NavRow onBack={onBack} onNext={tryNext} disabled={!answers.focusChoice} />
    </div>
  );
};

const AssumptionScreen: React.FC<{
  answers: PlanAnswers;
  focusTitle: string;
  suggestions: AssumptionSuggestion[];
  update: (p: Partial<PlanAnswers>) => void;
  onNext: () => void;
  onBack: () => void;
}> = ({ answers, focusTitle, suggestions, update, onNext, onBack }) => {
  const { tryNext, nudge, ref } = useStoryNudge(
    answers.assumptionText,
    'What would have to go right? e.g. "Stockists will take a chance on a new brand without big numbers yet."',
    onNext
  );
  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <ContextChip emoji="🎯" label="Your focus" text={shortFocus(answers.focusRefined || focusTitle)} />
      <QuestionHeader
        badge="4 · Look ahead to Q1"
        title="What does your focus depend on?"
        subtitle="Every plan rests on a few things going right. Which feels least certain?"
      />
      <div className="space-y-3 mb-6">
        {suggestions.map((s) => (
          <OptionRow
            key={s.id}
            emoji="🧩"
            label={s.text}
            selected={answers.assumptionChoice === s.id}
            onClick={() => update({ assumptionChoice: s.id, assumptionText: answers.assumptionText || s.text })}
          />
        ))}
        <OptionRow
          emoji="✏️"
          label="Something else"
          description="I'll write my own"
          selected={answers.assumptionChoice === 'own'}
          onClick={() => update({ assumptionChoice: 'own' })}
        />
      </div>
      {answers.assumptionChoice && (
        <div className="mb-6">
          <StoryBox
            id="assumption-text"
            label="In your words"
            helper="Edit it so it sounds like your situation."
            placeholder="e.g. Independent stockists will take a chance on a new brand if I bring sales proof from TikTok"
            value={answers.assumptionText}
            onChange={(assumptionText) => update({ assumptionText })}
            textareaRef={ref}
            nudge={nudge}
          />
        </div>
      )}
      <NavRow onBack={onBack} onNext={tryNext} disabled={!answers.assumptionChoice} nextLabel="Review" />
    </div>
  );
};

// ==========================================
// READING BETWEEN THE LINES (analysis)
// ==========================================

/** "Your 2026 in three lines" — their own answers, shortened. */
const ThreeLines: React.FC<{ lines: Analysis['threeLines'] }> = ({ lines }) => {
  const items = [
    { label: 'What worked', text: lines.worked, emoji: '✅' },
    { label: 'What pushed back', text: lines.pushedBack, emoji: '🧱' },
    { label: 'What turned out differently', text: lines.differently, emoji: '🔄' },
  ].filter((i) => i.text);
  if (!items.length) return null;
  return (
    <div className="mb-4">
      <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 block mb-2 text-center">Your 2026 in three lines</span>
      <div className={`grid grid-cols-1 ${items.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
        {items.map((i) => (
          <div key={i.label} className="p-4 rounded-2xl border border-slate-200/90 bg-white">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1.5">
              <span className="apple-emoji mr-1">{i.emoji}</span>
              {i.label}
            </span>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{i.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

/** "Your 2027, in order" — grow one thing first, keep steady ones ticking over, pencil in the rest. */
const YearPlanCard: React.FC<{ year: YearPlan; compact?: boolean }> = ({ year, compact }) => {
  const rows: { tag: string; items: { label: string; why: string }[]; strong?: boolean }[] = [
    { tag: 'Q1 · grow', items: year.grow ? [year.grow] : [], strong: true },
    { tag: 'Keep ticking over', items: year.keep },
    { tag: 'Q2 (pencil)', items: year.q2 ? [year.q2] : [] },
    { tag: 'Q3 (pencil)', items: year.q3 ? [year.q3] : [] },
    { tag: 'All year, in the background', items: year.background },
    { tag: 'Test cheaply later', items: year.later },
  ].filter((r) => r.items.length);
  return (
    <div className="p-5 sm:p-6 rounded-3xl border border-teal-200/80 bg-teal-50/30">
      <h3 className="text-base font-bold text-[#10788b] mb-1 flex items-center gap-2">
        <span className="apple-emoji">🗂️</span>
        <span>Your 2027, in order</span>
      </h3>
      <p className="text-xs text-slate-500 mb-4">Q1 in pen, the rest in pencil.</p>
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.tag} className="grid grid-cols-[96px_1fr] sm:grid-cols-[150px_1fr] gap-3 items-start">
            <span className={`text-[11px] font-bold uppercase tracking-wider pt-0.5 ${r.strong ? 'text-[#10788b]' : 'text-slate-400'}`}>{r.tag}</span>
            <div className="space-y-2">
              {r.items.map((it) => (
                <div key={it.label}>
                  <p className={`text-sm ${r.strong ? 'font-extrabold text-slate-900' : 'font-bold text-slate-800'}`}>{it.label}</p>
                  {!compact && <p className="text-xs text-slate-600 leading-relaxed mt-0.5">{it.why}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AnalysisScreen: React.FC<{
  analysis: Analysis | null;
  loading: boolean;
  name: string;
  onNext: () => void;
  onBack: () => void;
  onEdit: () => void;
}> = ({ analysis, loading, name, onNext, onBack, onEdit }) => {
  if (loading || !analysis) {
    return (
      <div className="py-12 sm:py-16 text-center max-w-xl mx-auto space-y-6">
        <Spinner emoji="🔍" />
        <p className="text-slate-900 font-bold text-lg animate-fade-in">Reading between the lines...</p>
        <p className="text-slate-500 text-sm">Connecting what worked, what didn't and what you have going for you.</p>
      </div>
    );
  }
  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <div className="mb-6 text-center">
        <div className="text-4xl apple-emoji mb-3">🔍</div>
        <SectionBadge>Reading between the lines</SectionBadge>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight" style={{ textWrap: 'balance' }}>
          {name ? `${name}, here's our read on your 2026` : "Here's our read on your 2026"}
        </h2>
      </div>

      <ThreeLines lines={analysis.threeLines} />

      <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-slate-50/50 mb-4">
        <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 block mb-2">What we noticed</span>
        <p className="text-sm sm:text-base text-slate-800 leading-relaxed">{analysis.noticed}</p>
        <button type="button" onClick={onEdit} className="mt-4 text-xs font-semibold text-[#10788b] hover:underline cursor-pointer">
          Not quite right? Edit your answers
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div className="p-5 sm:p-6 rounded-3xl border border-slate-200/90 bg-white">
          <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
            <span className="apple-emoji">💪</span>
            <span>Your strengths</span>
          </h3>
          <ul className="space-y-3">
            {analysis.strengths.map((st, i) => (
              <li key={i}>
                <p className="font-bold text-slate-900 text-sm">{st.title}</p>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-0.5">{st.evidence}</p>
              </li>
            ))}
          </ul>
        </div>
        {analysis.year ? (
          <div className="sm:row-span-2">
            <YearPlanCard year={analysis.year} />
          </div>
        ) : (
        <div className="p-5 sm:p-6 rounded-3xl border border-teal-200/80 bg-teal-50/30">
          <h3 className="text-base font-bold text-[#10788b] mb-3 flex items-center gap-2">
            <span className="apple-emoji">🧭</span>
            <span>Where this could take you</span>
          </h3>
          <ul className="space-y-3">
            {analysis.opportunities.map((o) => (
              <li key={o.id}>
                <p className="font-bold text-slate-900 text-sm">{o.title}</p>
                {o.basedOn && <p className="text-xs text-slate-500 mt-0.5">Builds on {o.basedOn}</p>}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-teal-200/60">You'll choose your Q1 focus next.</p>
        </div>
        )}
      </div>

      {analysis.holdBack.length > 0 && (
        <div className="p-5 sm:p-6 rounded-3xl border border-slate-200/90 bg-white mb-2">
          <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
            <span className="apple-emoji">🚧</span>
            <span>What could hold you back</span>
          </h3>
          <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
            {analysis.holdBack.map((h, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="text-[#10788b] font-bold mt-0.5 shrink-0">→</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <NavRow onBack={onBack} onNext={onNext} nextLabel="Choose your Q1 focus" />
    </div>
  );
};

// ==========================================
// ROUTE B: PDF UPLOAD + CONFIRM
// ==========================================

const PdfUploadScreen: React.FC<{ onParsed: (p: ParsedPdf) => void; onBack: () => void }> = ({ onParsed, onBack }) => {
  const [reading, setReading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setReading(true);
    const [parsed] = await Promise.all([parsePdf(file), new Promise((r) => setTimeout(r, 1200))]);
    setReading(false);
    onParsed(parsed);
  };

  if (reading) {
    return (
      <div className="py-12 sm:py-16 text-center max-w-xl mx-auto space-y-6">
        <Spinner emoji="📄" />
        <p className="text-slate-900 font-bold text-lg animate-fade-in">Reading your template...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl mx-auto py-6 sm:py-8 animate-fade-in">
      <QuestionHeader
        title="Upload your filled-in template"
        subtitle="Use the typed (fillable) YLS3 PDF. We'll read your answers and show you what we found before building anything."
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className={`w-full p-8 sm:p-10 border-2 border-dashed flex flex-col items-center text-center gap-3 ${CARD_BASE} ${CARD_OFF}`}
      >
        <span className="text-5xl apple-emoji">📄</span>
        <span className="font-bold text-slate-900 text-base">Tap to choose your PDF</span>
        <span className="text-xs text-slate-500">Typed PDFs only — handwritten or scanned copies can't be read yet.</span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <div className="text-center mt-5">
        <button
          type="button"
          onClick={() => onParsed(sampleParsedPdf())}
          className="text-xs font-semibold text-[#10788b] hover:underline cursor-pointer"
        >
          Prototype: preview with sample answers instead
        </button>
      </div>
      <p className="text-center text-xs text-slate-500 mt-3">
        Don't have the workbook yet?{' '}
        <a href={WORKBOOK_URL} download="YLS3_Workbook.pdf" className="font-semibold text-[#10788b] hover:underline">
          Download it here
        </a>
      </p>
      <div className="flex justify-start pt-8">
        <Button onClick={onBack} variant="secondary">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
      </div>
    </div>
  );
};

const CONFIRM_FIELDS: (keyof PlanAnswers)[] = [
  'name',
  'building',
  'stage',
  'industry',
  'winsStory',
  'strugglesStory',
  'surpriseStory',
  'energy',
  'hours',
  'focusRefined',
  'assumptionText',
];
const SELECT_FIELDS: Partial<Record<keyof PlanAnswers, { value: string; label: string }[]>> = {
  stage: STAGE_OPTIONS,
  energy: ENERGY_OPTIONS.map((e) => ({ value: e.value, label: `${e.value} · ${e.label}` })),
  hours: HOURS_OPTIONS,
};
const LONG_FIELDS: (keyof PlanAnswers)[] =['building', 'winsStory', 'strugglesStory', 'surpriseStory', 'focusRefined', 'assumptionText'];

const TickChips: React.FC<{ label: string; items: string[] }> = ({ label, items }) =>
  items.length ? (
    <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50">
      <span className={RECAP_LABEL + ' mb-2'}>{label}</span>
      <div className="flex flex-wrap gap-2">
        {items.map((t) => (
          <span key={t} className="inline-flex items-center px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800">
            {t}
          </span>
        ))}
      </div>
    </div>
  ) : null;

const PdfConfirmScreen: React.FC<{
  parsed: ParsedPdf;
  onConfirm: (a: Partial<PlanAnswers>) => void;
  onBack: () => void;
}> = ({ parsed, onConfirm, onBack }) => {
  const [draft, setDraft] = useState<Partial<PlanAnswers>>(parsed.answers);
  const [showAll, setShowAll] = useState(false);
  const set = (key: keyof PlanAnswers, value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const missingNow = PDF_REQUIRED_FIELDS.filter((f) => {
    const v = draft[f];
    return Array.isArray(v) ? v.length === 0 : !String(v || '').trim();
  });
  const full = { ...EMPTY_ANSWERS, ...draft } as PlanAnswers;
  const followUp = reflectOnYear(full).followUpQuestion;

  const status = (key: keyof PlanAnswers) => {
    const raw = draft[key];
    const value = typeof raw === 'string' ? raw : '';
    const missing = !value.trim() && PDF_REQUIRED_FIELDS.includes(key);
    const thin = !missing && LONG_FIELDS.includes(key) && checkCompleteness(value, '').needsNudge;
    return { value, missing, thin };
  };
  const flagged = CONFIRM_FIELDS.filter((k) => status(k).missing || status(k).thin);
  const fine = CONFIRM_FIELDS.filter((k) => !flagged.includes(k));
  const shown = showAll ? CONFIRM_FIELDS : flagged;

  const methodLabel =
    parsed.method === 'form-fields'
      ? 'Read from your PDF form fields'
      : parsed.method === 'text-match'
      ? 'Matched from your PDF text'
      : 'Prototype sample answers';

  const listChips = Object.entries(full.list || {}).map(([k, real]) => {
    const label = LIST_OPTIONS.find((o) => o.value === k)?.label || (k === 'own1' ? full.listOwnName1 : k === 'own2' ? full.listOwnName2 : k);
    return `${label} · ${REAL_OPTIONS.find((r) => r.value === real)?.short || real}`;
  });

  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <div className="mb-6 text-center">
        <div className="text-4xl apple-emoji mb-3">🔎</div>
        <SectionBadge>{methodLabel}</SectionBadge>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight" style={{ textWrap: 'balance' }}>
          Here's what we pulled from your PDF
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">
          {flagged.length ? 'Just check the answers below, then you’re good to go.' : 'Everything came through. Have a quick look, then carry on.'}
        </p>
      </div>

      <button
        type="button"
        onClick={() => setShowAll(!showAll)}
        className="w-full mb-3 p-4 rounded-2xl border border-slate-200/90 bg-white flex items-center justify-between text-left cursor-pointer hover:bg-slate-50"
      >
        <span className="text-sm font-bold text-slate-900">
          <span className="text-[#10788b] mr-1.5">✓</span>
          {fine.length} answers found
        </span>
        <span className="text-xs font-semibold text-[#10788b]">{showAll ? 'Hide' : 'Tap to check'}</span>
      </button>

      <div className="space-y-3 mb-3">
        {shown.map((key) => {
          const { value, missing, thin } = status(key);
          return (
            <div key={key} className={`p-4 rounded-2xl border ${missing ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200/90 bg-slate-50/50'}`}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className={RECAP_LABEL + ' mb-0'}>{FIELD_LABELS[key]}</span>
                {missing && <span className="text-[11px] font-semibold text-amber-700">Missing — add it here</span>}
                {thin && <span className="text-[11px] font-semibold text-[#10788b]">Could you add a bit more?</span>}
                {!missing && !thin && <span className="text-[11px] font-semibold text-slate-400">✓ Found</span>}
              </div>
              {SELECT_FIELDS[key] ? (
                <select
                  value={value}
                  onChange={(e) => set(key, e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:border-[#10788b] focus:ring-[#10788b]/20"
                >
                  <option value="">Choose one</option>
                  {SELECT_FIELDS[key]!.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : LONG_FIELDS.includes(key) ? (
                <textarea rows={2} value={value} onChange={(e) => set(key, e.target.value)} className={TEXTAREA + ' bg-white'} />
              ) : (
                <input
                  type="text"
                  value={value}
                  onChange={(e) => set(key, e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:border-[#10788b] focus:ring-[#10788b]/20"
                />
              )}
            </div>
          );
        })}
      </div>

      {showAll && (
        <div className="space-y-3 mb-3">
          <TickChips label="What worked" items={(full.wins || []).map((w) => labelOf(WIN_OPTIONS, w))} />
          <TickChips label="Where you struggled" items={(full.struggles || []).map((x) => labelOf(STRUGGLE_OPTIONS, x))} />
          <TickChips label="What turned out differently" items={full.surprise ? [labelOf(SURPRISE_OPTIONS, full.surprise)] : []} />
          <TickChips label="What you have going for you" items={(full.fuel || []).map((f) => labelOf(FUEL_OPTIONS, f))} />
          <TickChips label="Your 2027 list" items={full.listNotSure ? ['Not sure yet'] : listChips} />
          <TickChips label="Outside the business" items={(full.outside || []).map((o) => labelOf(OUTSIDE_OPTIONS, o))} />
        </div>
      )}

      {followUp && (
        <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-white mb-6 mt-3">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 block mb-1.5">
            <span className="apple-emoji mr-1">🤔</span> One question before we read between the lines
          </span>
          <p className="font-bold text-slate-900 text-sm sm:text-base mb-3">{followUp}</p>
          <textarea
            rows={2}
            value={(draft.followUpAnswer as string) || ''}
            onChange={(e) => set('followUpAnswer', e.target.value)}
            placeholder="Optional — a sentence is plenty"
            className={TEXTAREA}
          />
        </div>
      )}

      <NavRow
        onBack={onBack}
        onNext={() => onConfirm(draft)}
        disabled={missingNow.length > 0}
        nextLabel={missingNow.length > 0 ? `${missingNow.length} to fill` : 'Read between the lines'}
      />
    </div>
  );
};

// ==========================================
// REVIEW (from KCL Response Summary)
// ==========================================

const ReviewScreen: React.FC<{
  answers: PlanAnswers;
  update: (p: Partial<PlanAnswers>) => void;
  onBuild: () => void;
  onBack: () => void;
}> = ({ answers, update, onBuild, onBack }) => {
  const stage = STAGE_OPTIONS.find((s) => s.value === answers.stage);
  const chip = (emoji: string | undefined, text: string) => (
    <span
      key={text}
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
    >
      {emoji && <span className="apple-emoji">{emoji}</span>}
      <span>{text}</span>
    </span>
  );
  return (
    <div className="w-full max-w-2xl mx-auto py-6 sm:py-8 animate-fade-in">
      <div className="mb-8 text-center">
        <div className="text-4xl apple-emoji mb-3">📋</div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight" style={{ textWrap: 'balance' }}>
          Here's everything you shared
        </h2>
        <p className="text-slate-500 mt-1.5 text-sm sm:text-base">Happy with it? Let's build your Q1 roadmap.</p>
      </div>

      <div className="space-y-3 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className={RECAP_CARD}>
            <span className={RECAP_LABEL}>Stage</span>
            <p className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <span className="apple-emoji">{stage?.emoji || '💭'}</span>
              <span>{stage?.label || answers.stage || 'Not specified'}</span>
            </p>
          </div>
          <div className={RECAP_CARD}>
            <span className={RECAP_LABEL}>Industry</span>
            <p className="font-bold text-slate-900 text-sm sm:text-base truncate">{answers.industry || 'Not specified'}</p>
          </div>
        </div>
        <div className={RECAP_CARD}>
          <span className={RECAP_LABEL}>What you're building</span>
          <p className="text-sm text-slate-700 leading-relaxed">{answers.building}</p>
        </div>
        {(answers.wins.length > 0 || answers.struggles.length > 0) && (
          <div className={RECAP_CARD}>
            <span className={RECAP_LABEL + ' mb-2'}>Your 2026</span>
            <div className="flex flex-wrap gap-2">
              {answers.wins.map((w) => {
                const o = WIN_OPTIONS.find((x) => x.value === w);
                return chip(o?.emoji, o?.label || w);
              })}
              {answers.struggles.map((s) => {
                const o = STRUGGLE_OPTIONS.find((x) => x.value === s);
                return chip(o?.emoji, o?.label || s);
              })}
            </div>
          </div>
        )}
        {answers.fuel.length > 0 && (
          <div className={RECAP_CARD}>
            <span className={RECAP_LABEL + ' mb-2'}>Your fuel</span>
            <div className="flex flex-wrap gap-2">
              {answers.fuel.map((f) => {
                const o = FUEL_OPTIONS.find((x) => x.value === f);
                return chip(o?.emoji, o?.label || f);
              })}
              {answers.hours && chip('⏱️', labelOf(HOURS_OPTIONS, answers.hours))}
            </div>
          </div>
        )}
        {(Object.keys(answers.list || {}).length > 0 || answers.listNotSure) && (
          <div className={RECAP_CARD}>
            <span className={RECAP_LABEL + ' mb-2'}>Your 2027 list</span>
            <div className="flex flex-wrap gap-2">
              {answers.listNotSure && Object.keys(answers.list || {}).length === 0 && chip('🧭', 'Not sure yet')}
              {Object.entries(answers.list || {}).map(([k, real]) => {
                const o = LIST_OPTIONS.find((x) => x.value === k);
                const name = o?.label || (k === 'own1' ? answers.listOwnName1 : k === 'own2' ? answers.listOwnName2 : k) || 'My own';
                const tag = REAL_OPTIONS.find((r) => r.value === real)?.short || real;
                return chip(o?.emoji || '✏️', `${name} · ${tag}`);
              })}
            </div>
            {answers.outside.length > 0 && (
              <>
                <span className={RECAP_LABEL + ' mt-3 mb-2'}>Outside the business</span>
                <div className="flex flex-wrap gap-2">
                  {answers.outside.map((v) => {
                    const o = OUTSIDE_OPTIONS.find((x) => x.value === v);
                    return chip(o?.emoji, o?.label || v);
                  })}
                </div>
              </>
            )}
          </div>
        )}
        <div className="p-4 rounded-2xl border border-teal-200/80 bg-teal-50/30">
          <span className={RECAP_LABEL + ' text-[#10788b]'}>Your Q1 focus</span>
          <p className="font-bold text-slate-900 text-sm sm:text-base">{answers.focusRefined || 'Not set yet'}</p>
          {answers.assumptionText && (
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5">Depends on: {answers.assumptionText}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => update({ checkIn: !answers.checkIn })}
          className={`w-full p-4 flex items-center gap-4 ${CARD_BASE} ${answers.checkIn ? CARD_ON : CARD_OFF}`}
        >
          <span className="text-2xl apple-emoji shrink-0">📅</span>
          <div className="flex-grow">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">Check in with me on Monday 4th January</h3>
            <p className="text-xs text-slate-500 mt-0.5">A short nudge to start Q1 on your plan — fresh starts help.</p>
          </div>
          <Indicator on={answers.checkIn} multi />
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
        <Button onClick={onBack} variant="secondary" className="w-full sm:w-auto">
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Back</span>
        </Button>
        <Button onClick={onBuild} className="w-full sm:w-auto py-4 px-8 text-base shadow-sm">
          <span>Build My Q1 Roadmap</span>
          <span className="apple-emoji text-lg">🚀</span>
        </Button>
      </div>
    </div>
  );
};

// ==========================================
// ROADMAP (KCL story reveal structure)
// ==========================================

const ROADMAP_STEPS = ['Your 2026', 'Your Q1 focus', 'Tracking progress', 'Your first week', 'Full roadmap'];

const RoadmapScreen: React.FC<{
  roadmap: Roadmap | null;
  analysis: Analysis | null;
  loading: boolean;
  answers: PlanAnswers;
  onContinueToEmail: () => void;
  onReview: () => void;
  onReset: () => void;
}> = ({ roadmap, analysis, loading, answers, onContinueToEmail, onReview, onReset }) => {
  const [step, setStep] = useState(0);

  if (loading) {
    return (
      <div className="py-16 text-center max-w-xl mx-auto animate-fade-in">
        <LoadingAnimation userName={answers.name} />
      </div>
    );
  }
  if (!roadmap) return null;


  const Bullets: React.FC<{ items: string[]; mark?: string }> = ({ items, mark = '✓' }) => (
    <ul className="space-y-3 text-sm sm:text-base text-slate-700 leading-relaxed">
      {items.map((t, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="text-[#10788b] font-bold mt-0.5 shrink-0">{mark}</span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );

  const SlideNav: React.FC<{ nextLabel: string }> = ({ nextLabel }) => (
    <div className="flex justify-between items-center pt-4">
      <Button onClick={() => (step === 0 ? onReview() : setStep(step - 1))} variant="secondary">
        <ArrowLeftIcon className="w-4 h-4" />
        <span>Back</span>
      </Button>
      <Button onClick={() => setStep(step + 1)}>
        <span>{nextLabel}</span>
        <ArrowRightIcon className="w-4 h-4" />
      </Button>
    </div>
  );

  const FocusCard = (
    <div className="p-6 sm:p-7 rounded-3xl border border-[#10788b]/30 bg-[#10788b]/[0.04]">
      <span className="text-xs font-bold uppercase tracking-widest text-[#10788b]">By 31st March 2027</span>
      <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">{roadmap.focus}</p>
    </div>
  );
  const TestCard = (
    <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-white">
      <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
        <span className="apple-emoji">🧩</span>
        <span>What this depends on</span>
      </h3>
      <p className="text-sm sm:text-base text-slate-700 leading-relaxed mb-4">{roadmap.assumption}</p>
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1">🧪 Check it early</span>
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{roadmap.testThisJanuary}</p>
      </div>
    </div>
  );
  const MetricCard = (
    <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-white">
      <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
        <span className="apple-emoji">📊</span>
        <span>Your key number for Q1</span>
      </h3>
      <p className="font-bold text-slate-900 text-sm sm:text-base">{roadmap.metric.metric}</p>
      <p className="text-xs sm:text-sm text-slate-500 mt-1">Track this every week. If it's going up, your plan is working.</p>
      <p className="text-xs sm:text-sm text-slate-500 mt-3">
        <span className="font-semibold text-slate-700">But also keep an eye on: </span>
        {roadmap.metric.counter}
      </p>
      <p className="text-xs sm:text-sm text-slate-500 mt-3 pt-3 border-t border-slate-100">{roadmap.metric.why}</p>
    </div>
  );
  const WatchCard =
    roadmap.watchOuts.length > 0 ? (
      <div className="p-6 sm:p-7 rounded-3xl border border-teal-200/80 bg-teal-50/30">
        <h3 className="text-base font-bold text-[#10788b] mb-3 flex items-center gap-2">
          <span className="apple-emoji">👀</span>
          <span>What could hold you back</span>
        </h3>
        <Bullets items={roadmap.watchOuts} mark="→" />
      </div>
    ) : null;
  const WeekCard = (
    <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-white space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
          <span className="apple-emoji">👣</span>
          <span>First step this week</span>
          <span className="ml-auto text-[11px] font-mono font-semibold text-slate-400">{roadmap.firstStep.timeEstimate}</span>
        </h3>
        <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{roadmap.firstStep.action}</p>
      </div>
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#10788b] block mb-1">🔀 If things get in the way</span>
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{roadmap.ifThen}</p>
      </div>
      {roadmap.checkInDate && (
        <p className="text-xs sm:text-sm text-slate-500">
          <span className="apple-emoji mr-1">📅</span> We'll check in on <span className="font-semibold text-slate-700">{roadmap.checkInDate}</span>.
        </p>
      )}
    </div>
  );

  return (
    <div className="w-full max-w-3xl mx-auto space-y-6 pb-12 animate-fade-in">
      <div className="max-w-md mx-auto">
        <div className="flex items-center gap-1.5 mb-2">
          {ROADMAP_STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 cursor-pointer ${
                idx <= step ? 'bg-[#10788b]' : 'bg-slate-200 hover:bg-slate-300'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 px-0.5">
          <span>
            {step + 1} of {ROADMAP_STEPS.length} · {ROADMAP_STEPS[step]}
          </span>
          {step < 4 && (
            <button type="button" onClick={() => setStep(4)} className="text-[#10788b] font-semibold hover:underline cursor-pointer">
              View full roadmap →
            </button>
          )}
        </div>
      </div>

      {step === 0 && (
        <div key="s0" className="py-4 sm:py-6 space-y-6 animate-fade-in max-w-2xl mx-auto">
          <div className="text-center space-y-2 mb-2">
            <span className="text-5xl apple-emoji block animate-scale-pop">🔍</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {answers.name || 'Hey'}, here's your 2026 in a nutshell
            </h2>
          </div>
          {analysis ? (
            <>
              <ThreeLines lines={analysis.threeLines} />
              <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-slate-50/50">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 block mb-2">What we noticed</span>
                <p className="text-sm sm:text-base text-slate-800 leading-relaxed">{analysis.noticed}</p>
              </div>
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 block text-center -mb-3">Your strengths</span>
              <div className="flex flex-wrap justify-center gap-2">
                {analysis.strengths.map((st) => (
                  <span
                    key={st.title}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800"
                  >
                    <span className="apple-emoji">💪</span>
                    <span>{st.title}</span>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-slate-50/50">
              <Bullets items={roadmap.heard} />
            </div>
          )}
          <SlideNav nextLabel="Next" />
        </div>
      )}

      {step === 1 && (
        <div key="s1" className="py-4 sm:py-6 space-y-6 animate-fade-in max-w-2xl mx-auto">
          <div className="text-center space-y-2 mb-2">
            <span className="text-4xl apple-emoji block">🎯</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Your one bet for Q1</h2>
          </div>
          {FocusCard}
          {TestCard}
          <SlideNav nextLabel="Next" />
        </div>
      )}

      {step === 2 && (
        <div key="s2" className="py-4 sm:py-6 space-y-6 animate-fade-in max-w-2xl mx-auto">
          <div className="text-center space-y-2 mb-2">
            <span className="text-4xl apple-emoji block">📊</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">How you'll know it's working</h2>
          </div>
          {MetricCard}
          {WatchCard}
          <SlideNav nextLabel="Next" />
        </div>
      )}

      {step === 3 && (
        <div key="s3" className="py-4 sm:py-6 space-y-6 animate-fade-in max-w-2xl mx-auto">
          <div className="text-center space-y-2 mb-2">
            <span className="text-4xl apple-emoji block">👣</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Start small, start this week</h2>
          </div>
          {WeekCard}
          <SlideNav nextLabel="Next" />
        </div>
      )}

      {step === 4 && (
        <div key="s4" className="space-y-5 animate-fade-in pt-2">
          <div className="text-center space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Hey {answers.name || 'there'}, here's your Q1 roadmap! <span className="apple-emoji">🚀</span>
            </h1>
            {answers.building && (
              <p className="text-sm text-slate-500">
                Built around your <span className="font-semibold text-slate-700">{answers.industry || 'idea'}</span> journey
              </p>
            )}
          </div>
          {FocusCard}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {TestCard}
            {MetricCard}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {WeekCard}
            {WatchCard || (
              <div className="p-6 sm:p-7 rounded-3xl border border-slate-200/90 bg-slate-50/50">
                <Bullets items={roadmap.heard} />
              </div>
            )}
          </div>
          {analysis?.year && <YearPlanCard year={analysis.year} />}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <Button onClick={onReview} variant="secondary" className="flex-1 sm:flex-initial">
                <ArrowLeftIcon className="w-4 h-4" />
                <span>Review Answers</span>
              </Button>
              <Button onClick={onReset} variant="outline" className="flex-1 sm:flex-initial">
                <span>Start New</span>
              </Button>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
              <Button onClick={onContinueToEmail} className="w-full sm:w-auto py-4 px-7">
                <span className="apple-emoji text-base">📄</span>
                <span>Get My Roadmap PDF</span>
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
// GET YOUR ROADMAP: required email + consent, send answers, then download
// ==========================================

const OUTBOX_KEY = 'yls3-outbox-v1';

const listForEmail = (a: PlanAnswers) =>
  Object.entries(a.list || {})
    .map(([k, real]) => {
      const label = LIST_OPTIONS.find((o) => o.value === k)?.label || (k === 'own1' ? a.listOwnName1 : k === 'own2' ? a.listOwnName2 : k);
      return label ? `${label} (${REAL_OPTIONS.find((r) => r.value === real)?.label || real})` : '';
    })
    .filter(Boolean)
    .join('; ');

/** Builds the Web3Forms payload: every answer + the roadmap as plain text (no attachment). */
const buildSubmission = (a: PlanAnswers, roadmap: Roadmap | null, analysis: Analysis | null): Record<string, string> => ({
  access_key: WEB3FORMS_KEY,
  subject: `YLS3 roadmap: ${a.name || 'Founder'}${a.consent ? '' : ' (no consent to use for app improvements)'}`,
  from_name: 'Yenko YLS3 app',
  email: a.email,
  name: a.name,
  consent_to_improve_app: a.consent ? 'Yes' : 'No',
  check_in_4_jan: a.checkIn ? 'Yes' : 'No',
  route: a.route === 'pdf' ? 'PDF upload' : 'App',
  stage: labelOf(STAGE_OPTIONS, a.stage),
  industry: a.industry,
  building: a.building,
  wins: a.wins.map((w) => labelOf(WIN_OPTIONS, w)).join('; '),
  wins_story: a.winsStory,
  struggles: a.struggles.map((x) => labelOf(STRUGGLE_OPTIONS, x)).join('; '),
  struggles_story: a.strugglesStory,
  turned_out_differently: a.surprise ? labelOf(SURPRISE_OPTIONS, a.surprise) : '',
  turned_out_differently_story: a.surpriseStory,
  follow_up_answer: a.followUpAnswer,
  fuel: a.fuel.map((f) => labelOf(FUEL_OPTIONS, f)).join('; '),
  energy: a.energy,
  hours: labelOf(HOURS_OPTIONS, a.hours),
  list_2027: a.listNotSure ? 'Not sure yet' : listForEmail(a),
  outside_business: a.outside.map((o) => labelOf(OUTSIDE_OPTIONS, o)).join('; '),
  clarity: a.clarity,
  q1_focus: roadmap?.focus || a.focusRefined,
  depends_on: roadmap?.assumption || a.assumptionText,
  check_it_early: roadmap?.testThisJanuary || '',
  key_number: roadmap ? `${roadmap.metric.metric} (also watch: ${roadmap.metric.counter})` : '',
  first_step: roadmap?.firstStep.action || '',
  if_things_get_in_the_way: roadmap?.ifThen || '',
  what_we_noticed: analysis?.noticed || '',
  year_order: analysis?.year
    ? [
        analysis.year.grow && `Q1 grow: ${analysis.year.grow.label}`,
        analysis.year.keep.length && `Keep ticking over: ${analysis.year.keep.map((k) => k.label).join(', ')}`,
        analysis.year.q2 && `Q2: ${analysis.year.q2.label}`,
        analysis.year.q3 && `Q3: ${analysis.year.q3.label}`,
        analysis.year.background.length && `Background: ${analysis.year.background.map((k) => k.label).join(', ')}`,
        analysis.year.later.length && `Later: ${analysis.year.later.map((k) => k.label).join(', ')}`,
      ].filter(Boolean).join(' | ')
    : '',
});

const readOutbox = (): Record<string, string>[] => {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]');
  } catch {
    return [];
  }
};
const writeOutbox = (items: Record<string, string>[]) => {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
};

/** Sends everything waiting in the outbox. Anything that fails stays queued for the next try. */
const flushOutbox = async (): Promise<boolean> => {
  const pending = readOutbox();
  if (!pending.length) return true;
  const left: Record<string, string>[] = [];
  for (const item of pending) {
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(item),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) left.push(item);
    } catch {
      left.push(item);
    }
  }
  writeOutbox(left);
  return left.length === 0;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EmailScreen: React.FC<{
  answers: PlanAnswers;
  roadmap: Roadmap | null;
  analysis: Analysis | null;
  onPreviewPdf: () => void;
  onComplete: () => void;
  update: (p: Partial<PlanAnswers>) => void;
  onBack: () => void;
  onReset: () => void;
}> = ({ answers, roadmap, analysis, onPreviewPdf, onComplete, update, onBack, onReset }) => {
  const [stage, setStage] = useState<'form' | 'done'>('form');
  const [sendState, setSendState] = useState<'sending' | 'sent' | 'queued'>('sending');
  const valid = EMAIL_RE.test(answers.email.trim());

  // Keep retrying anything queued: when the connection comes back, and every 20 seconds.
  useEffect(() => {
    if (stage !== 'done' || sendState !== 'queued') return;
    const retry = async () => {
      if (await flushOutbox()) setSendState('sent');
    };
    window.addEventListener('online', retry);
    const t = setInterval(retry, 20000);
    return () => {
      window.removeEventListener('online', retry);
      clearInterval(t);
    };
  }, [stage, sendState]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    writeOutbox([...readOutbox(), buildSubmission(answers, roadmap, analysis)]);
    setStage('done');
    setSendState('sending');
    onPreviewPdf();
    const ok = await flushOutbox();
    setSendState(ok ? 'sent' : 'queued');
    onComplete(); // finished — clear the saved session on this device (the outbox is kept until sent)
  };

  if (stage === 'done') {
    return (
      <div className="w-full max-w-xl mx-auto py-8 sm:py-12 animate-fade-in text-center space-y-6">
        <div className="text-6xl apple-emoji">🎉</div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">You're locked in{answers.name ? `, ${answers.name}` : ''}!</h2>
        <p className="text-slate-600 text-base max-w-md mx-auto">
          Your roadmap is ready to download.{answers.checkIn ? " We'll check in on Monday 4th January." : ''}
        </p>
        <p className="text-xs text-slate-500">
          {sendState === 'sending' && 'Saving your answers...'}
          {sendState === 'sent' && '✓ Your answers are saved with the Yenko team.'}
          {sendState === 'queued' && "No connection right now. We'll keep trying in the background, so keep this page open for a minute if you can."}
        </p>
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button onClick={onPreviewPdf} className="w-full sm:w-auto py-4 px-7">
            <span className="apple-emoji">📄</span>
            <span>Download My Roadmap</span>
          </Button>
          <Button onClick={onReset} variant="outline" className="w-full sm:w-auto">
            <span>Start New</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl mx-auto py-8 sm:py-12 animate-fade-in text-center">
      <div className="mb-8">
        <div className="text-5xl apple-emoji mb-4">📄</div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight" style={{ textWrap: 'balance' }}>
          Get your roadmap
        </h2>
        <p className="text-slate-500 mt-2 text-sm sm:text-base max-w-md mx-auto">
          Pop in your email to download your 2-page roadmap{answers.checkIn ? ' and get your check-in on 4th January' : ''}.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 max-w-md mx-auto text-left">
        <input
          id="email-input"
          type="email"
          required
          value={answers.email}
          onChange={(e) => update({ email: e.target.value })}
          placeholder="Your email (e.g. name@gmail.com)"
          className="w-full px-5 py-4 bg-white text-slate-900 border border-slate-200/90 shadow-2xs rounded-2xl text-center focus:ring-4 focus:ring-[#10788b]/10 focus:border-[#10788b] outline-none text-base transition"
        />
        <button
          type="button"
          onClick={() => update({ consent: !answers.consent })}
          className={`w-full p-4 flex items-start gap-3 text-left ${CARD_BASE} ${answers.consent ? CARD_ON : CARD_OFF}`}
          aria-pressed={answers.consent}
        >
          <Indicator on={answers.consent} multi />
          <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            Tick this box if you'd be happy for us to use your answers to help improve the quality of the Yenko app.
          </span>
        </button>
        <Button type="submit" disabled={!valid} className="w-full py-4 text-base">
          <span>Get My Roadmap</span>
          <span className="apple-emoji">🚀</span>
        </Button>
        <p className="text-[11px] text-slate-400 text-center">
          Your answers are saved on this device and sent to the Yenko team so we can check in.
        </p>
      </form>
      <div className="flex items-center justify-between max-w-md mx-auto pt-8 mt-6 border-t border-slate-100">
        <button
          type="button"
          onClick={onBack}
          className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer inline-flex items-center gap-1.5"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          <span>Back to Roadmap</span>
        </button>
        <button type="button" onClick={onReset} className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer">
          Start New
        </button>
      </div>
    </div>
  );
};

// ==========================================
// LOADING (unchanged structure from KCL)
// ==========================================

const LoadingAnimation: React.FC<{ userName: string }> = ({ userName }) => {
  const steps = [
    { emoji: '👂', text: 'Playing back your 2026...' },
    { emoji: '🧭', text: 'Checking your plan against common founder pitfalls...' },
    { emoji: '✨', text: `Building ${userName ? `${userName}'s` : 'your'} Q1 roadmap...` },
  ];
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev)), 1150);
    return () => clearInterval(timer);
  }, [steps.length]);

  return (
    <div className="py-8 space-y-6">
      <Spinner emoji={steps[index].emoji} />
      <div className="space-y-2">
        <p key={index} className="text-slate-900 font-bold text-lg animate-fade-in">
          {steps[index].text}
        </p>
        <div className="flex items-center justify-center gap-1.5 pt-2">
          {steps.map((_, i) => (
            <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i <= index ? 'w-6 bg-[#10788b]' : 'w-2 bg-slate-200'}`} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default App;
