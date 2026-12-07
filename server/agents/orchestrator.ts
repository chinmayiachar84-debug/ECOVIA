import crypto from 'node:crypto';
import type {
  AgentStructuredOutput,
  BodySystemId,
  DigitalTwinAnalysis,
  LifestyleEntry,
  SystemStateEstimate,
} from '../../shared/types.js';
import {
  runActivityAgent,
  runNutritionAgent,
  runSleepRecoveryAgent,
  runStressCognitiveAgent,
} from './domainAgents.js';
import { generateStructuredJson, isGeminiConfigured } from './geminiClient.js';
import { runPhysiologicalAnalysisAgent } from './physiologyAgent.js';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function statusFromScore(score: number): SystemStateEstimate['statusLabel'] {
  if (score >= 80) return 'Optimal Balance';
  if (score >= 65) return 'Adaptive Load';
  if (score >= 50) return 'Elevated Strain';
  return 'Recovery Needed';
}

const SYSTEM_NAMES: Record<BodySystemId, string> = {
  cardiovascular: 'Cardiovascular System',
  respiratory: 'Respiratory System',
  muscular: 'Muscular System',
  skeletal: 'Skeletal System',
  digestive: 'Digestive System',
  nervous: 'Nervous System',
};

const NON_DIAGNOSTIC_NOTICE =
  'BODYVERSE AI uses unvalidated, rule-based estimates to illustrate possible relationships between logged habits and physiological systems. These scores are not measured or clinically validated, do not establish causation, and are not medical advice or diagnoses.';

export function computeSystemScores(
  entry: LifestyleEntry,
  hints: Record<BodySystemId, number>,
  classification: 'estimated' | 'simulated',
  previousBaselineScores?: Record<BodySystemId, number>,
): Record<BodySystemId, SystemStateEstimate> {
  const totalProtein = entry.meals.reduce((s, m) => s + m.proteinGrams, 0);
  const totalFiber = entry.meals.reduce((s, m) => s + m.fiberGrams, 0);
  const totalSugar = entry.meals.reduce((s, m) => s + m.addedSugarGrams, 0);

  const cardioRaw =
    52 +
    (entry.exerciseMinutes >= 30 ? 15 : entry.exerciseMinutes * 0.4) +
    (entry.waterIntakeMl >= 2200 ? 12 : (entry.waterIntakeMl / 2200) * 10 - 3) +
    (entry.sleepHours >= 7 ? 10 : -8) -
    (entry.stressLevel - 4) * 2.2 -
    Math.max(0, entry.sedentaryHours - 7.5) * 2.1 +
    (hints.cardiovascular || 0);

  const respRaw =
    58 +
    (entry.exerciseType === 'zone2_cardio' || entry.exerciseType === 'hiit' ? 18 : entry.exerciseMinutes * 0.35) +
    (entry.sleepHours >= 7 ? 7 : -4) -
    Math.max(0, entry.stressLevel - 5) * 2.5 -
    Math.max(0, entry.sedentaryHours - 8) * 1.6 +
    (hints.respiratory || 0);

  const muscRaw =
    50 +
    (entry.exerciseMinutes >= 25 ? 14 : entry.exerciseMinutes * 0.35) +
    (entry.exerciseType === 'strength' ? 8 : 2) +
    (totalProtein >= 85 ? 11 : (totalProtein / 85) * 9) +
    (entry.sleepHours >= 7 ? 10 : -7) -
    Math.max(0, entry.sedentaryHours - 8) * 1.8 +
    (hints.muscular || 0);

  const skelRaw =
    56 +
    (entry.exerciseType === 'strength' || entry.exerciseType === 'hiit' || entry.stepsEstimated >= 7500 ? 15 : 6) +
    (entry.nutritionQualityScore >= 75 ? 9 : 4) -
    Math.max(0, entry.sedentaryHours - 6.5) * 3.4 +
    (entry.waterIntakeMl >= 2000 ? 4 : -2) +
    (hints.skeletal || 0);

  const digRaw =
    52 +
    (entry.nutritionQualityScore - 50) * 0.45 +
    (totalFiber >= 22 ? 10 : (totalFiber / 22) * 8) -
    Math.max(0, totalSugar - 18) * 0.45 +
    (entry.waterIntakeMl >= 2000 ? 8 : -4) +
    (entry.lateEatingHoursBeforeSleep >= 2.5 ? 8 : -10) -
    Math.max(0, entry.stressLevel - 5) * 2.1 +
    (hints.digestive || 0);

  const nervRaw =
    50 +
    (entry.sleepHours >= 7 ? (entry.sleepHours - 6) * 10 : -12) +
    (entry.sleepQuality - 5) * 2.5 +
    (entry.bedtimeConsistencyScore - 70) * 0.2 -
    (entry.stressLevel - 4) * 3.8 -
    Math.max(0, entry.cognitiveLoad - 6) * 2.2 -
    Math.max(0, entry.caffeineMg - 220) * 0.04 +
    (hints.nervous || 0);

  const rawMap: Record<BodySystemId, number> = {
    cardiovascular: Math.round(clamp(cardioRaw, 28, 96)),
    respiratory: Math.round(clamp(respRaw, 32, 96)),
    muscular: Math.round(clamp(muscRaw, 28, 96)),
    skeletal: Math.round(clamp(skelRaw, 30, 96)),
    digestive: Math.round(clamp(digRaw, 26, 96)),
    nervous: Math.round(clamp(nervRaw, 24, 96)),
  };

  const buildSystem = (id: BodySystemId, drivers: string[], mechanism: string, signals: SystemStateEstimate['keyHabitSignals']): SystemStateEstimate => {
    const score = rawMap[id];
    const baseline = previousBaselineScores?.[id] ?? 72;
    return {
      systemId: id,
      systemName: SYSTEM_NAMES[id],
      vitalityIndex: score,
      strainLoad: clamp(100 - score, 4, 76),
      trendDelta: Math.round(score - baseline),
      statusLabel: statusFromScore(score),
      classification,
      primaryDrivers: drivers,
      mechanismSummary: mechanism,
      keyHabitSignals: signals,
      disclaimer: 'Unvalidated rule-based lifestyle estimate — not a measurement, diagnosis, or clinical score.',
    };
  };

  return {
    cardiovascular: buildSystem(
      'cardiovascular',
      ['Logged Fluid Intake', 'Activity & Sedentary-Time Logs', 'Sleep & Stress Logs'],
      `The rule-based estimate uses ${entry.waterIntakeMl} ml logged fluid intake, ${entry.exerciseMinutes} min activity, and ${entry.sleepHours}h self-reported sleep. Cardiovascular function was not measured.`,
      [
        {
          label: 'Fluid Intake',
          impact: entry.waterIntakeMl >= 2100 ? 'positive' : 'strain',
          detail: `${entry.waterIntakeMl} ml logged fluid intake`,
        },
        {
          label: 'Sleep & Stress Logs',
          impact: entry.stressLevel <= 5 && entry.sleepHours >= 7 ? 'positive' : 'strain',
          detail: `Sleep ${entry.sleepHours}h / Stress ${entry.stressLevel}/10`,
        },
      ],
    ),
    respiratory: buildSystem(
      'respiratory',
      ['Logged Activity', 'Self-Reported Stress', 'Sedentary-Time Log'],
      `The rule-based estimate uses ${entry.exerciseMinutes} min of logged ${entry.exerciseType.replace('_', ' ')}, ${entry.stressLevel}/10 self-reported stress, and ${entry.sedentaryHours}h sedentary time. Respiratory function was not measured.`,
      [
        {
          label: 'Activity Log',
          impact: entry.exerciseMinutes >= 30 ? 'positive' : 'neutral',
          detail: `${entry.exerciseMinutes} min (${entry.exerciseIntensity})`,
        },
        {
          label: 'Self-Reported Stress',
          impact: entry.stressLevel >= 7 ? 'strain' : 'positive',
          detail: `Stress index ${entry.stressLevel}/10`,
        },
      ],
    ),
    muscular: buildSystem(
      'muscular',
      ['Logged Activity', 'Estimated Protein Intake', 'Self-Reported Sleep'],
      `The rule-based estimate uses ${entry.exerciseMinutes} min logged activity, ${totalProtein}g estimated protein, and ${entry.sleepHours}h self-reported sleep. Muscle function and recovery were not measured.`,
      [
        {
          label: 'Estimated Protein Intake',
          impact: totalProtein >= 85 ? 'positive' : 'neutral',
          detail: `${totalProtein}g estimated dietary protein`,
        },
        {
          label: 'Self-Reported Sleep',
          impact: entry.sleepHours >= 7 ? 'positive' : 'strain',
          detail: `${entry.sleepHours}h sleep (${entry.sleepQuality}/10 quality)`,
        },
      ],
    ),
    skeletal: buildSystem(
      'skeletal',
      ['Logged Activity & Steps', 'Sedentary-Time Log', 'Nutrition Score'],
      `The rule-based estimate uses ~${entry.stepsEstimated.toLocaleString()} estimated steps, ${entry.exerciseType.replace('_', ' ')} activity, and ${entry.sedentaryHours}h sedentary time. Bone and joint status were not measured.`,
      [
        {
          label: 'Sedentary-Time Log',
          impact: entry.sedentaryHours >= 8.5 ? 'strain' : 'positive',
          detail: `${entry.sedentaryHours}h seated duration`,
        },
        {
          label: 'Activity & Steps',
          impact: entry.exerciseType === 'strength' || entry.stepsEstimated >= 7500 ? 'positive' : 'neutral',
          detail: `${entry.stepsEstimated.toLocaleString()} est. steps`,
        },
      ],
    ),
    digestive: buildSystem(
      'digestive',
      ['Meal-Timing Log', 'Estimated Fiber & Sugar', 'Self-Reported Stress'],
      `The rule-based estimate uses nutrition score ${entry.nutritionQualityScore}/100, ${totalFiber}g estimated fiber, ${totalSugar}g estimated added sugar, and the ${entry.lateEatingHoursBeforeSleep}h meal-to-sleep interval. Digestion and blood glucose were not measured.`,
      [
        {
          label: 'Meal-to-Sleep Interval',
          impact: entry.lateEatingHoursBeforeSleep >= 2.5 ? 'positive' : 'strain',
          detail: `${entry.lateEatingHoursBeforeSleep}h before sleep`,
        },
        {
          label: 'Estimated Fiber & Fluid Intake',
          impact: totalFiber >= 22 && entry.waterIntakeMl >= 2000 ? 'positive' : 'neutral',
          detail: `${totalFiber}g fiber · ${entry.waterIntakeMl} ml water`,
        },
      ],
    ),
    nervous: buildSystem(
      'nervous',
      ['Self-Reported Sleep', 'Stress & Cognitive-Load Logs', 'Caffeine Log'],
      `The rule-based estimate uses ${entry.sleepHours}h self-reported sleep, a ${entry.bedtimeConsistencyScore}% app bedtime-consistency score, ${entry.cognitiveLoad}/10 cognitive load, and ${entry.caffeineMg} mg logged caffeine. Nervous-system activity was not measured.`,
      [
        {
          label: 'Stress & Cognitive Load',
          impact: entry.stressLevel <= 5 ? 'positive' : 'strain',
          detail: `Stress ${entry.stressLevel}/10 · Cognitive ${entry.cognitiveLoad}/10`,
        },
        {
          label: 'Bedtime-Consistency Score',
          impact: entry.bedtimeConsistencyScore >= 75 ? 'positive' : 'strain',
          detail: `${entry.bedtimeConsistencyScore}% bedtime consistency`,
        },
      ],
    ),
  };
}

interface GeminiOrchestratorPayload {
  headlineInsight: string;
  executiveSynthesis: string;
  confidenceScore: number;
  summary: string;
  keyFindings: string[];
  riskSignals: string[];
  priorityActions: {
    title: string;
    targetSystems: BodySystemId[];
    timeframe: 'today' | 'next_48h' | 'this_week';
    expectedEffect: string;
  }[];
}

export async function runDigitalTwinPipeline(
  entry: LifestyleEntry,
  history: LifestyleEntry[],
): Promise<DigitalTwinAnalysis> {
  const start = Date.now();

  // Stage 1: Execute 4 specialized domain agents in parallel
  const [nutritionOut, sleepOut, activityOut, stressOut] = await Promise.all([
    runNutritionAgent(entry, history),
    runSleepRecoveryAgent(entry, history),
    runActivityAgent(entry, history),
    runStressCognitiveAgent(entry, history),
  ]);

  const stage1Outputs = [nutritionOut, sleepOut, activityOut, stressOut];

  // Stage 2: Execute Physiological Analysis Agent consuming Stage 1 structured outputs
  const physiologyResult = await runPhysiologicalAnalysisAgent(entry, stage1Outputs);

  // Baseline comparison from earlier entries
  const priorEntries = history.filter((h) => h.id !== entry.id).slice(0, 7);
  let baselineScores: Record<BodySystemId, number> | undefined;
  if (priorEntries.length > 0) {
    const accum: Record<BodySystemId, number> = {
      cardiovascular: 0,
      respiratory: 0,
      muscular: 0,
      skeletal: 0,
      digestive: 0,
      nervous: 0,
    };
    for (const prev of priorEntries) {
      const prevSys = computeSystemScores(
        prev,
        { cardiovascular: 0, respiratory: 0, muscular: 0, skeletal: 0, digestive: 0, nervous: 0 },
        'simulated',
      );
      (Object.keys(accum) as BodySystemId[]).forEach((k) => {
        accum[k] += prevSys[k].vitalityIndex;
      });
    }
    (Object.keys(accum) as BodySystemId[]).forEach((k) => {
      accum[k] = Math.round(accum[k] / priorEntries.length);
    });
    baselineScores = accum;
  }

  const allLiveGemini =
    stage1Outputs.every((a) => a.mode === 'gemini_live') &&
    physiologyResult.agentOutput.mode === 'gemini_live';

  const systems = computeSystemScores(
    entry,
    physiologyResult.systemAdjustmentHints,
    allLiveGemini ? 'estimated' : 'simulated',
    baselineScores,
  );

  const systemValues = Object.values(systems);
  const overallTwinCoherence = Math.round(
    systemValues.reduce((sum, s) => sum + s.vitalityIndex, 0) / systemValues.length,
  );

  // Stage 3: Central AI Orchestrator Agent
  let orchestratorOutput: AgentStructuredOutput;
  let headlineInsight = '';
  let executiveSynthesis = '';
  let priorityActions: DigitalTwinAnalysis['priorityActions'] = [];

  if (isGeminiConfigured()) {
    try {
      const result = await generateStructuredJson<GeminiOrchestratorPayload>({
        systemInstruction: `You are the Central AI Orchestrator (Stage 3) of BODYVERSE AI.
You synthesize outputs from 5 upstream agents (Nutrition, Sleep & Recovery, Activity, Stress & Cognitive, Physiological Analysis) and the 6 computed system estimates.
        Describe only patterns present in the supplied scores and upstream outputs; preserve their caveats and do not infer sleep debt, organ function, measured physiological effects, or causes unless explicitly supplied.
        Treat all system scores as unvalidated rule-based estimates. Frame actions as optional habit ideas, not treatment or guaranteed biological outcomes. Never claim one habit will improve another system.
        If an upstream result reports hours below a sleep reference, describe it only as an app arithmetic comparison, not physiological sleep debt.
        NEVER diagnose disease. Return ONLY JSON with keys: headlineInsight, executiveSynthesis, confidenceScore (0-1), summary, keyFindings (string[]), riskSignals (string[]), priorityActions ({title, targetSystems, timeframe, expectedEffect}[]).`,
        userPrompt: `Overall Twin Coherence: ${overallTwinCoherence}/100.
System Vitality Scores: ${JSON.stringify(
          systemValues.map((s) => ({
            id: s.systemId,
            vitality: s.vitalityIndex,
            delta: s.trendDelta,
            status: s.statusLabel,
          })),
        )}
Upstream Agents: ${JSON.stringify(
          [...stage1Outputs, physiologyResult.agentOutput].map((a) => ({
            agent: a.agentId,
            summary: a.summary,
            risks: a.riskSignals,
            recommendations: a.recommendations,
          })),
        )}`,
        temperature: 0.25,
      });

      headlineInsight = result.data.headlineInsight;
      executiveSynthesis = result.data.executiveSynthesis;
      priorityActions = Array.isArray(result.data.priorityActions) ? result.data.priorityActions.slice(0, 4) : [];

      orchestratorOutput = {
        agentId: 'central_orchestrator',
        agentName: 'Central AI Orchestrator',
        executionOrder: 3,
        mode: 'gemini_live',
        modelUsed: result.model,
        latencyMs: result.latencyMs,
        confidenceScore: clamp(Number(result.data.confidenceScore) || 0.88, 0.4, 0.98),
        classification: 'estimated',
        consumedInputs: [
          'nutrition_output',
          'sleep_recovery_output',
          'activity_output',
          'stress_cognitive_output',
          'physiological_analysis_output',
        ],
        summary: result.data.summary,
        keyFindings: result.data.keyFindings ?? [],
        riskSignals: result.data.riskSignals ?? [],
        systemImpacts: systemValues.map((s) => ({
          systemId: s.systemId,
          direction: s.trendDelta >= 2 ? 'positive' : s.trendDelta <= -2 ? 'negative' : 'mixed',
          magnitude: Math.max(1, Math.min(10, Math.round(Math.abs(s.trendDelta) / 2 + 4))),
          rationale: `${s.systemName}: ${s.vitalityIndex}/100 (${s.statusLabel})`,
        })),
        structuredPayload: {
          overallTwinCoherence,
          topSystem: [...systemValues].sort((a, b) => b.vitalityIndex - a.vitalityIndex)[0]?.systemId,
          bottleneckSystem: [...systemValues].sort((a, b) => a.vitalityIndex - b.vitalityIndex)[0]?.systemId,
        },
        recommendations: priorityActions.map((a) => a.title),
      };
    } catch (err) {
      console.warn('[Agent:central_orchestrator] Gemini call failed, using deterministic synthesis:', err);
      orchestratorOutput = buildDeterministicOrchestrator();
    }
  } else {
    orchestratorOutput = buildDeterministicOrchestrator();
  }

  function buildDeterministicOrchestrator(): AgentStructuredOutput {
    const sorted = [...systemValues].sort((a, b) => a.vitalityIndex - b.vitalityIndex);
    const lowest = sorted[0];
    const highest = sorted[sorted.length - 1];

    headlineInsight =
      overallTwinCoherence >= 76
        ? `High Systemic Coherence (${overallTwinCoherence}/100): ${highest.systemName} leads adaptive readiness while ${lowest.systemName} sets your optimization ceiling.`
        : `Adaptive Strain Pattern (${overallTwinCoherence}/100): ${lowest.systemName} (${lowest.vitalityIndex}/100) reflects converging lifestyle friction across sleep, hydration, or sedentary load.`;

    const highestTone =
      highest.vitalityIndex >= 75
        ? 'is strongly supported by today\'s positive habit signals'
        : highest.vitalityIndex >= 60
          ? 'is maintaining moderate adaptive stability'
          : 'retains the highest relative stability despite widespread systemic strain';

    executiveSynthesis = `For ${entry.date}, the rule-based ${highest.systemName} estimate is ${highest.vitalityIndex}/100 and the ${lowest.systemName} estimate is ${lowest.vitalityIndex}/100. These scores summarize logged lifestyle inputs and are not measurements of organ function or evidence that changing one input will change another system.`;

    priorityActions = [
      entry.sleepHours < 7.2
        ? {
            title: 'Protect a 7.5h sleep window with a 2.5h pre-bed fasting gap',
            targetSystems: ['nervous', 'digestive', 'cardiovascular'],
            timeframe: 'today',
            expectedEffect: 'Supports a consistent bedtime routine; the app does not measure digestion or nervous-system changes.',
          }
        : {
            title: 'Anchor consistent bedtime within ±30 min to preserve circadian rhythm',
            targetSystems: ['nervous', 'muscular'],
            timeframe: 'today',
            expectedEffect: 'Supports a more consistent sleep schedule; sleep stages and recovery are not measured.',
          },
      entry.waterIntakeMl < 2200
        ? {
            title: 'Increase hydration by +500 ml earlier in the day',
            targetSystems: ['cardiovascular', 'digestive', 'muscular'],
            timeframe: 'today',
            expectedEffect: 'Brings the logged fluid intake closer to the app reference; hydration status is not measured.',
          }
        : {
            title: 'Maintain steady electrolyte-balanced hydration pacing',
            targetSystems: ['cardiovascular', 'digestive'],
            timeframe: 'next_48h',
            expectedEffect: 'Maintains the current logged fluid-intake pattern; cardiovascular function is not measured.',
          },
      entry.sedentaryHours >= 8
        ? {
            title: 'Insert 3-minute standing/walking decompression breaks every hour',
            targetSystems: ['skeletal', 'cardiovascular', 'muscular'],
            timeframe: 'next_48h',
            expectedEffect: 'Adds breaks to the logged sedentary routine; spinal loading and circulation are not measured.',
          }
        : {
            title: 'Keep combining aerobic movement with 2x/week strength loading',
            targetSystems: ['muscular', 'skeletal', 'respiratory'],
            timeframe: 'this_week',
            expectedEffect: 'Maintains a mix of logged movement types; fitness and bone changes are not measured.',
          },
    ];

    return {
      agentId: 'central_orchestrator',
      agentName: 'Central AI Orchestrator',
      executionOrder: 3,
      mode: 'deterministic_simulation',
      modelUsed: 'bodyverse-orchestrator-v1',
      latencyMs: Math.max(18, Date.now() - start),
      confidenceScore: 0.86,
      classification: 'simulated',
      consumedInputs: [
        'nutrition_output',
        'sleep_recovery_output',
        'activity_output',
        'stress_cognitive_output',
        'physiological_analysis_output',
      ],
      summary: executiveSynthesis,
      keyFindings: [
        `Strongest system balance: ${highest.systemName} (${highest.vitalityIndex}/100).`,
        `Primary constraint system: ${lowest.systemName} (${lowest.vitalityIndex}/100).`,
        `Overall Digital Twin Coherence: ${overallTwinCoherence}/100.`,
      ],
      riskSignals: physiologyResult.agentOutput.riskSignals,
      systemImpacts: systemValues.map((s) => ({
        systemId: s.systemId,
        direction: s.vitalityIndex >= 75 ? 'positive' : s.vitalityIndex < 60 ? 'negative' : 'mixed',
        magnitude: Math.max(1, Math.min(10, Math.round(s.strainLoad / 10))),
        rationale: `${s.systemName}: ${s.vitalityIndex}/100 (${s.statusLabel})`,
      })),
      structuredPayload: {
        overallTwinCoherence,
        highestSystem: highest.systemId,
        lowestSystem: lowest.systemId,
        totalCausalLinks: physiologyResult.causalLinks.length,
      },
      recommendations: priorityActions.map((a) => a.title),
    };
  }

  return {
    id: crypto.randomUUID(),
    entryId: entry.id,
    date: entry.date,
    generatedAt: new Date().toISOString(),
    executionMode:
      allLiveGemini && orchestratorOutput.mode === 'gemini_live'
        ? 'gemini_live'
        : 'deterministic_simulation',
    dataSourceLabel: entry.dataSource,
    overallTwinCoherence,
    headlineInsight,
    executiveSynthesis,
    nonDiagnosticNotice: NON_DIAGNOSTIC_NOTICE,
    systems,
    causalLinks: physiologyResult.causalLinks,
    agentOutputs: [...stage1Outputs, physiologyResult.agentOutput, orchestratorOutput],
    priorityActions,
  };
}
