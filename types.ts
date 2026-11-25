export enum Screen {
  Welcome = 0,
  Name = 1,
  Fork = 2,
  DegreeArea = 3,
  ContextCheck = 4,
  Blocker = 5,
  PastExperience = 6,
  Skillsets = 7,
  ScenariosIntro = 8,
  Tradeoffs = 9,
  NextHelp = 10,
  ResponseSummary = 11,
  Summary = 12,
  Email = 13,
}

export type Pathway = 'builder' | 'explorer';

export interface DegreeOption {
  value: string;
  label: string;
  emoji: string;
  subtext: string;
}

export interface Option {
  value: string;
  label: string;
  description: string;
  emoji?: string;
  insight?: string;
}

export interface TradeoffScenario {
  id: 'focusAndFuel' | 'deeperRisk' | 'shippingStyle' | 'pivotTest' | 'partnerStyle';
  title: string;
  prompt: string;
  optionA: {
    label: string;
    description: string;
    emoji: string;
    vision: number;
    execution: number;
  };
  optionB: {
    label: string;
    description: string;
    emoji: string;
    vision: number;
    execution: number;
  };
}

export interface AssessmentAnswers {
  userName: string;
  pathwayChoice: Pathway;
  degreeArea: string;
  degreeAreaCustom?: string;

  // Screen 4 Branching
  ideaStage?: string;
  ideaDescription?: string;
  domainCuriosity?: string;
  domainDescription?: string;

  // Screen 5: Blocker
  blocker?: string;
  blockerCustom?: string;

  // Screen 6
  pastExperience: string;

  // Screen 7
  skillsets: string[];
  superpower?: string;
  customSkillset?: string;

  // Screen 9: 5 Trade-offs
  focusAndFuel?: 'A' | 'B';
  deeperRisk?: 'A' | 'B';
  shippingStyle?: 'A' | 'B';
  pivotTest?: 'A' | 'B';
  partnerStyle?: 'A' | 'B';

  // Screen 10: Next Help
  nextHelpChoices?: string[];

  // Screen 8
  userEmail?: string;
}

export interface PathwayRecommendation {
  title: string;
  rationale: string;
  whyItFits?: string;
  firstStep?: string;
  resource?: string;
  researchArea?: string;
  recommendedBook?: string;
  industryExpert?: string;
}

export interface FounderSummary {
  profileName: string;
  profileKey?: 'visionaryPioneer' | 'systematicExecutor' | 'strategicInnovator' | 'growthSeeker';
  emoji: string;
  color: string;
  description: string;
  coreStrengths: string[];
  visionScore?: number;
  executionScore?: number;
  stageGreeting?: string;
  stageArchetype?: string;
  stageNarrative?: string;
  stageStrengths?: string[];
  stageOpportunities?: string[];
  stageMindful?: string[];
  nextUnlocks?: string[];
  firstStepThisWeek?: {
    action: string;
    timeEstimate: string;
  };
  stageAreas?: string[];
  classicRoutes?: PathwayRecommendation[];
  nonLinearRoutes?: PathwayRecommendation[];
  ventureAnchor?: string;
  isFallback?: boolean;
}

