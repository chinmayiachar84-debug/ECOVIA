export type BodySystemId =
  | 'cardiovascular'
  | 'respiratory'
  | 'muscular'
  | 'skeletal'
  | 'digestive'
  | 'nervous';

export type DataClassification = 'measured' | 'estimated' | 'simulated' | 'demo_baseline';

export type AgentRoleId =
  | 'nutrition'
  | 'sleep_recovery'
  | 'activity'
  | 'stress_cognitive'
  | 'physiological_analysis'
  | 'central_orchestrator';

export type MealQuality = 'whole_balanced' | 'high_protein' | 'high_glycemic' | 'ultra_processed' | 'light_fasted';
export type ExerciseType = 'none' | 'walking' | 'zone2_cardio' | 'hiit' | 'strength' | 'mobility_yoga';
export type ExerciseIntensity = 'none' | 'low' | 'moderate' | 'vigorous';

export interface MealLogItem {
  id: string;
  label: string;
  timing: 'morning' | 'midday' | 'evening' | 'late_night';
  quality: MealQuality;
  estimatedCalories: number;
  proteinGrams: number;
  fiberGrams: number;
  addedSugarGrams: number;
}

export interface LifestyleEntry {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  dataSource: DataClassification;
  // Food & Hydration
  meals: MealLogItem[];
  nutritionQualityScore: number; // 0-100 user/logged estimate
  waterIntakeMl: number; // self-measured / logged ml
  caffeineMg: number;
  lateEatingHoursBeforeSleep: number;
  // Sleep
  sleepHours: number; // logged hours
  sleepQuality: number; // 1-10 self-reported
  bedtimeConsistencyScore: number; // 0-100
  // Activity & Sedentary
  exerciseMinutes: number;
  exerciseType: ExerciseType;
  exerciseIntensity: ExerciseIntensity;
  sedentaryHours: number;
  stepsEstimated: number;
  // Stress & Cognitive
  stressLevel: number; // 1-10 self-reported
  cognitiveLoad: number; // 1-10 self-reported
  moodScore: number; // 1-10 self-reported
  notes?: string;
}

export interface CreateLifestyleEntryInput {
  date: string;
  meals: MealLogItem[];
  nutritionQualityScore: number;
  waterIntakeMl: number;
  caffeineMg: number;
  lateEatingHoursBeforeSleep: number;
  sleepHours: number;
  sleepQuality: number;
  bedtimeConsistencyScore: number;
  exerciseMinutes: number;
  exerciseType: ExerciseType;
  exerciseIntensity: ExerciseIntensity;
  sedentaryHours: number;
  stepsEstimated: number;
  stressLevel: number;
  cognitiveLoad: number;
  moodScore: number;
  notes?: string;
}

export interface SystemStateEstimate {
  systemId: BodySystemId;
  systemName: string;
  vitalityIndex: number; // 0-100 estimated readiness/balance (NOT a clinical diagnostic score)
  strainLoad: number; // 0-100 estimated physiological load
  trendDelta: number; // delta vs 7-day baseline
  statusLabel: 'Optimal Balance' | 'Adaptive Load' | 'Elevated Strain' | 'Recovery Needed';
  classification: 'estimated' | 'simulated';
  primaryDrivers: string[];
  mechanismSummary: string;
  keyHabitSignals: {
    label: string;
    impact: 'positive' | 'neutral' | 'strain';
    detail: string;
  }[];
  disclaimer: string;
}

export interface CausalLink {
  id: string;
  sourceFactor: string;
  sourceCategory: 'nutrition' | 'hydration' | 'sleep' | 'activity' | 'sedentary' | 'stress';
  targetSystem: BodySystemId;
  secondarySystem?: BodySystemId;
  direction: 'supportive' | 'straining' | 'adaptive';
  strength: number; // 0-1
  pathwayName: string;
  physiologicalMechanism: string;
  observableTendency: string;
  confidence: 'high' | 'moderate' | 'exploratory';
  classification: 'estimated' | 'simulated';
}

export interface AgentStructuredOutput {
  agentId: AgentRoleId;
  agentName: string;
  executionOrder: number;
  mode: 'gemini_live' | 'deterministic_simulation';
  modelUsed: string;
  latencyMs: number;
  confidenceScore: number; // 0-1
  classification: 'estimated' | 'simulated';
  consumedInputs: string[];
  summary: string;
  keyFindings: string[];
  riskSignals: string[];
  systemImpacts: {
    systemId: BodySystemId;
    direction: 'positive' | 'negative' | 'mixed';
    magnitude: number; // 1-10
    rationale: string;
  }[];
  structuredPayload: Record<string, unknown>;
  recommendations: string[];
}

export interface DigitalTwinAnalysis {
  id: string;
  entryId: string;
  date: string;
  generatedAt: string;
  executionMode: 'gemini_live' | 'deterministic_simulation';
  dataSourceLabel: DataClassification;
  overallTwinCoherence: number; // 0-100 holistic lifestyle-physiology harmony index
  headlineInsight: string;
  executiveSynthesis: string;
  nonDiagnosticNotice: string;
  systems: Record<BodySystemId, SystemStateEstimate>;
  causalLinks: CausalLink[];
  agentOutputs: AgentStructuredOutput[];
  priorityActions: {
    title: string;
    targetSystems: BodySystemId[];
    timeframe: 'today' | 'next_48h' | 'this_week';
    expectedEffect: string;
  }[];
}

export interface WhatIfScenarioInput {
  horizonDays: 7 | 14 | 30;
  sleepHours: number;
  waterIntakeMl: number;
  nutritionQualityScore: number;
  exerciseMinutes: number;
  sedentaryHours: number;
  stressLevel: number;
  caffeineMg: number;
}

export interface WhatIfDayPoint {
  day: number;
  label: string;
  baselineCoherence: number;
  simulatedCoherence: number;
  cardiovascular: number;
  respiratory: number;
  muscular: number;
  skeletal: number;
  digestive: number;
  nervous: number;
}

export interface WhatIfSimulationResult {
  id: string;
  generatedAt: string;
  mode: 'gemini_live' | 'deterministic_simulation';
  classification: 'simulated';
  scenario: WhatIfScenarioInput;
  baselineCoherence: number;
  projectedCoherence: number;
  coherenceDelta: number;
  systemDeltas: {
    systemId: BodySystemId;
    systemName: string;
    baselineScore: number;
    projectedScore: number;
    delta: number;
    mechanismNote: string;
  }[];
  trajectory: WhatIfDayPoint[];
  aiNarrative: string;
  tradeoffsAndCaveats: string[];
  disclaimer: string;
}

export interface PersonalizedReport {
  id: string;
  period: 'daily' | 'weekly';
  startDate: string;
  endDate: string;
  generatedAt: string;
  mode: 'gemini_live' | 'deterministic_simulation';
  dataSourcesIncluded: DataClassification[];
  title: string;
  executiveSummary: string;
  lifestyleMetricsSummary: {
    avgSleepHours: number;
    avgWaterMl: number;
    avgExerciseMinutes: number;
    avgSedentaryHours: number;
    avgStressLevel: number;
    avgNutritionQuality: number;
    entryCount: number;
  };
  systemInsights: {
    systemId: BodySystemId;
    systemName: string;
    avgVitality: number;
    trendDirection: 'improving' | 'stable' | 'strained';
    narrative: string;
  }[];
  topCausalPatterns: string[];
  practicalRecommendations: {
    priority: 'high' | 'medium' | 'maintenance';
    habitArea: string;
    action: string;
    biologicalRationale: string;
  }[];
  disclaimer: string;
}

export interface SystemStatusInfo {
  status: 'online';
  databaseDriver: 'postgresql' | 'sqlite_local';
  geminiConfigured: boolean;
  geminiModel: string;
  totalEntries: number;
  demoEntriesCount: number;
  userEntriesCount: number;
  latestEntryDate: string | null;
}
