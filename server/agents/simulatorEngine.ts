import crypto from 'node:crypto';
import type {
  BodySystemId,
  LifestyleEntry,
  WhatIfDayPoint,
  WhatIfScenarioInput,
  WhatIfSimulationResult,
} from '../../shared/types.js';
import { generateStructuredJson, isGeminiConfigured } from './geminiClient.js';
import { computeSystemScores } from './orchestrator.js';

const SYSTEM_NAMES: Record<BodySystemId, string> = {
  cardiovascular: 'Cardiovascular',
  respiratory: 'Respiratory',
  muscular: 'Muscular',
  skeletal: 'Skeletal',
  digestive: 'Digestive',
  nervous: 'Nervous',
};

const ZERO_HINTS: Record<BodySystemId, number> = {
  cardiovascular: 0,
  respiratory: 0,
  muscular: 0,
  skeletal: 0,
  digestive: 0,
  nervous: 0,
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export async function runWhatIfSimulation(
  baselineEntry: LifestyleEntry,
  scenario: WhatIfScenarioInput,
): Promise<WhatIfSimulationResult> {
  const baselineSystems = computeSystemScores(baselineEntry, ZERO_HINTS, 'simulated');

  // Construct a hypothetical modified lifestyle entry representing the What-If target
  const targetEntry: LifestyleEntry = {
    ...baselineEntry,
    sleepHours: scenario.sleepHours,
    sleepQuality: Math.min(10, Math.max(3, Math.round((scenario.sleepHours / 8) * 8.5))),
    waterIntakeMl: scenario.waterIntakeMl,
    nutritionQualityScore: scenario.nutritionQualityScore,
    exerciseMinutes: scenario.exerciseMinutes,
    exerciseIntensity:
      scenario.exerciseMinutes >= 45
        ? 'vigorous'
        : scenario.exerciseMinutes >= 20
          ? 'moderate'
          : scenario.exerciseMinutes > 0
            ? 'low'
            : 'none',
    exerciseType:
      scenario.exerciseMinutes >= 35
        ? 'zone2_cardio'
        : scenario.exerciseMinutes >= 15
          ? 'walking'
          : 'none',
    stepsEstimated: Math.round(3200 + scenario.exerciseMinutes * 125 + Math.max(0, 10 - scenario.sedentaryHours) * 450),
    sedentaryHours: scenario.sedentaryHours,
    stressLevel: scenario.stressLevel,
    caffeineMg: scenario.caffeineMg,
    lateEatingHoursBeforeSleep: scenario.nutritionQualityScore >= 75 ? 3.0 : 2.0,
  };

  const targetSystems = computeSystemScores(targetEntry, ZERO_HINTS, 'simulated');

  const systemIds: BodySystemId[] = [
    'cardiovascular',
    'respiratory',
    'muscular',
    'skeletal',
    'digestive',
    'nervous',
  ];

  const baselineCoherence = Math.round(
    systemIds.reduce((s, id) => s + baselineSystems[id].vitalityIndex, 0) / systemIds.length,
  );
  const projectedCoherence = Math.round(
    systemIds.reduce((s, id) => s + targetSystems[id].vitalityIndex, 0) / systemIds.length,
  );

  // Illustrative model curve only; these rates are not clinically validated.
  const adaptationRate: Record<BodySystemId, number> = {
    nervous: 1.6,
    digestive: 1.5,
    muscular: 1.25,
    cardiovascular: 1.05,
    respiratory: 1.0,
    skeletal: 0.75,
  };

  const trajectory: WhatIfDayPoint[] = [];
  for (let day = 0; day <= scenario.horizonDays; day++) {
    const progress = day / scenario.horizonDays;
    const sysPoint = {} as Record<BodySystemId, number>;
    let sumSim = 0;

    for (const id of systemIds) {
      const k = 1 - Math.exp(-3.0 * progress * adaptationRate[id]);
      const val = Math.round(lerp(baselineSystems[id].vitalityIndex, targetSystems[id].vitalityIndex, k));
      sysPoint[id] = val;
      sumSim += val;
    }

    trajectory.push({
      day,
      label: day === 0 ? 'Today' : `Day ${day}`,
      baselineCoherence,
      simulatedCoherence: Math.round(sumSim / systemIds.length),
      ...sysPoint,
    });
  }

  const systemDeltas = systemIds.map((id) => {
    const base = baselineSystems[id].vitalityIndex;
    const proj = targetSystems[id].vitalityIndex;
    const delta = proj - base;
    return {
      systemId: id,
      systemName: SYSTEM_NAMES[id],
      baselineScore: base,
      projectedScore: proj,
      delta,
      mechanismNote:
        delta >= 4
          ? `Projected upward adaptation (+${delta}) driven by improved habit alignment in ${SYSTEM_NAMES[id].toLowerCase()} drivers.`
          : delta <= -4
            ? `Projected strain shift (${delta}) from elevated physiological demand or reduced recovery margin.`
            : 'Minimal net deviation from current baseline trajectory.',
    };
  });

  let mode: WhatIfSimulationResult['mode'] = 'deterministic_simulation';
  let aiNarrative = '';
  let tradeoffsAndCaveats: string[] = [];

  if (isGeminiConfigured()) {
    try {
      const res = await generateStructuredJson<{
        aiNarrative: string;
        tradeoffsAndCaveats: string[];
        systemNotes: Partial<Record<BodySystemId, string>>;
      }>({
        systemInstruction: `You are the Predictive Physiological Simulation Advisor in BODYVERSE AI.
Given a user's logged lifestyle baseline and a ${scenario.horizonDays}-day What-If simulation, describe possible associations behind the modeled score changes and explain that preset curve weights are not individualized or clinically validated.
Do not claim measured physiological changes, established personal cause and effect, or adaptation timelines. NEVER diagnose diseases or guarantee medical outcomes; clearly frame outputs as educational simulations.
Return JSON with keys: aiNarrative (string), tradeoffsAndCaveats (string[]), systemNotes (object mapping systemId to concise mechanism note).`,
        userPrompt: `Baseline: sleep=${baselineEntry.sleepHours}h, water=${baselineEntry.waterIntakeMl}ml, nutrition=${baselineEntry.nutritionQualityScore}/100, exercise=${baselineEntry.exerciseMinutes}m, sedentary=${baselineEntry.sedentaryHours}h, stress=${baselineEntry.stressLevel}/10, caffeine=${baselineEntry.caffeineMg}mg.
Simulated Scenario (${scenario.horizonDays} days): sleep=${scenario.sleepHours}h, water=${scenario.waterIntakeMl}ml, nutrition=${scenario.nutritionQualityScore}/100, exercise=${scenario.exerciseMinutes}m, sedentary=${scenario.sedentaryHours}h, stress=${scenario.stressLevel}/10, caffeine=${scenario.caffeineMg}mg.
Projected Coherence: ${baselineCoherence} -> ${projectedCoherence} (${projectedCoherence - baselineCoherence >= 0 ? '+' : ''}${projectedCoherence - baselineCoherence}).
System Deltas: ${JSON.stringify(systemDeltas.map((d) => ({ system: d.systemId, base: d.baselineScore, proj: d.projectedScore, delta: d.delta })))}`,
        temperature: 0.3,
      });

      mode = 'gemini_live';
      aiNarrative = res.data.aiNarrative;
      tradeoffsAndCaveats = Array.isArray(res.data.tradeoffsAndCaveats) ? res.data.tradeoffsAndCaveats : [];
      if (res.data.systemNotes) {
        for (const item of systemDeltas) {
          const note = res.data.systemNotes[item.systemId];
          if (note) item.mechanismNote = note;
        }
      }
    } catch (err) {
      console.warn('[Simulator] Gemini narrative failed, using deterministic summary:', err);
    }
  }

  if (!aiNarrative) {
    const diff = projectedCoherence - baselineCoherence;
    const topMover = [...systemDeltas].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];
    aiNarrative =
      diff > 0
        ? `Under this rule-based scenario, the selected habits shift the estimated coherence by +${diff} points (${baselineCoherence} to ${projectedCoherence}) over ${scenario.horizonDays} days. The curve uses preset model weights; it is not an individualized biological forecast. ${topMover.systemName} has the largest modeled change (${topMover.delta >= 0 ? '+' : ''}${topMover.delta} pts).`
        : diff < 0
          ? `This rule-based scenario produces a ${diff} point decrease in the estimated coherence score (${baselineCoherence} to ${projectedCoherence}); the largest modeled change is ${topMover.systemName.toLowerCase()} (${topMover.delta} pts). This is not a forecast of physiological change.`
          : `This scenario produces a similar estimated score (${baselineCoherence}/100) over ${scenario.horizonDays} days. The result is a model output, not a measured physiological equilibrium.`;

    tradeoffsAndCaveats = [
      'The scenario assumes consistent input values; this calculation does not model actual adherence or day-to-day biological variance.',
      'The curve uses fixed relative response weights for display; actual individual adaptation timelines are not predicted or validated by this model.',
      scenario.exerciseMinutes >= 60 && scenario.sleepHours < 7
        ? 'The model applies a lower recovery score to this combination; it cannot determine an individual fatigue or recovery response.'
        : 'Individual responses may differ; this model does not account for personal or environmental factors.',
    ];
  }

  return {
    id: crypto.randomUUID(),
    generatedAt: new Date().toISOString(),
    mode,
    classification: 'simulated',
    scenario,
    baselineCoherence,
    projectedCoherence,
    coherenceDelta: projectedCoherence - baselineCoherence,
    systemDeltas,
    trajectory,
    aiNarrative,
    tradeoffsAndCaveats,
    disclaimer:
      'Illustrative trajectory from unvalidated rule-based scores and preset curve weights. Not an individualized biological forecast, clinical prognosis, or diagnosis.',
  };
}
