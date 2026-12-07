import type {
  AgentStructuredOutput,
  BodySystemId,
  LifestyleEntry,
} from '../../shared/types.js';
import { Type, type Schema } from '@google/genai';
import { generateStructuredJson, isGeminiConfigured } from './geminiClient.js';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

interface AgentJsonPayload {
  confidenceScore: number;
  summary: string;
  keyFindings: string[];
  riskSignals: string[];
  systemImpacts: {
    systemId: BodySystemId;
    direction: 'positive' | 'negative' | 'mixed';
    magnitude: number;
    rationale: string;
  }[];
  structuredMetrics: Record<string, unknown>;
  recommendations: string[];
}

const agentResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    confidenceScore: { type: Type.NUMBER, minimum: 0, maximum: 1 },
    summary: { type: Type.STRING },
    keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
    riskSignals: { type: Type.ARRAY, items: { type: Type.STRING } },
    systemImpacts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          systemId: {
            type: Type.STRING,
            enum: ['cardiovascular', 'respiratory', 'muscular', 'skeletal', 'digestive', 'nervous'],
          },
          direction: { type: Type.STRING, enum: ['positive', 'negative', 'mixed'] },
          magnitude: { type: Type.INTEGER, minimum: 1, maximum: 10 },
          rationale: { type: Type.STRING },
        },
        required: ['systemId', 'direction', 'magnitude', 'rationale'],
      },
    },
    structuredMetrics: { type: Type.OBJECT },
    recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'confidenceScore',
    'summary',
    'keyFindings',
    'riskSignals',
    'systemImpacts',
    'structuredMetrics',
    'recommendations',
  ],
};

async function runWithGeminiOrFallback(params: {
  agentId: AgentStructuredOutput['agentId'];
  agentName: string;
  executionOrder: number;
  consumedInputs: string[];
  systemInstruction: string;
  userPrompt: string;
  fallbackBuilder: () => AgentJsonPayload;
}): Promise<AgentStructuredOutput> {
  const start = Date.now();
  let fallbackReason: string | undefined;
  if (isGeminiConfigured()) {
    try {
      const result = await generateStructuredJson<AgentJsonPayload>({
        systemInstruction: `${params.systemInstruction}
CRITICAL GUARDRAILS:
- You are modeling educational lifestyle-to-physiology relationships for a digital twin.
- NEVER diagnose diseases, prescribe medication, or claim direct internal organ measurement.
- Output ONLY valid JSON matching the exact schema requested.`,
        userPrompt: params.userPrompt,
        temperature: 0.25,
        responseSchema: agentResponseSchema,
      });

      return {
        agentId: params.agentId,
        agentName: params.agentName,
        executionOrder: params.executionOrder,
        mode: 'gemini_live',
        modelUsed: result.model,
        latencyMs: result.latencyMs,
        confidenceScore: clamp(Number(result.data.confidenceScore) || 0.82, 0.3, 0.98),
        classification: 'estimated',
        consumedInputs: params.consumedInputs,
        summary: result.data.summary,
        keyFindings: Array.isArray(result.data.keyFindings) ? result.data.keyFindings : [],
        riskSignals: Array.isArray(result.data.riskSignals) ? result.data.riskSignals : [],
        systemImpacts: Array.isArray(result.data.systemImpacts) ? result.data.systemImpacts : [],
        structuredPayload: result.data.structuredMetrics ?? {},
        recommendations: Array.isArray(result.data.recommendations) ? result.data.recommendations : [],
      };
    } catch (err) {
      fallbackReason = (err as Error).message;
      console.warn(`[Agent:${params.agentId}] Gemini call failed, using simulation fallback:`, err);
    }
  }

  const fb = params.fallbackBuilder();
  return {
    agentId: params.agentId,
    agentName: params.agentName,
    executionOrder: params.executionOrder,
    mode: 'deterministic_simulation',
    modelUsed: 'bodyverse-physiology-sim-v1',
    latencyMs: Math.max(12, Date.now() - start),
    confidenceScore: fb.confidenceScore,
    classification: 'simulated',
    consumedInputs: params.consumedInputs,
    summary: fb.summary,
    keyFindings: fb.keyFindings,
    riskSignals: fb.riskSignals,
    systemImpacts: fb.systemImpacts,
    structuredPayload: {
      ...fb.structuredMetrics,
      ...(fallbackReason ? { fallbackReason } : {}),
    },
    recommendations: fb.recommendations,
  };
}

export async function runNutritionAgent(
  entry: LifestyleEntry,
  history: LifestyleEntry[],
): Promise<AgentStructuredOutput> {
  const totalCalories = entry.meals.reduce((s, m) => s + m.estimatedCalories, 0);
  const totalProtein = entry.meals.reduce((s, m) => s + m.proteinGrams, 0);
  const totalFiber = entry.meals.reduce((s, m) => s + m.fiberGrams, 0);
  const totalSugar = entry.meals.reduce((s, m) => s + m.addedSugarGrams, 0);
  const avgWater7d = avg(history.slice(0, 7).map((h) => h.waterIntakeMl));

  return runWithGeminiOrFallback({
    agentId: 'nutrition',
    agentName: 'Nutrition & Hydration Agent',
    executionOrder: 1,
    consumedInputs: [
      'meals',
      'nutritionQualityScore',
      'waterIntakeMl',
      'caffeineMg',
      'lateEatingHoursBeforeSleep',
    ],
    systemInstruction: `You are the Nutrition & Hydration Specialist Agent in BODYVERSE AI.
Analyze logged meal composition, fiber/protein estimates, fluid intake, caffeine amount, and pre-sleep meal timing as lifestyle inputs only.
Do not infer hydration status, circulating volume, blood viscosity, glucose levels, or internal organ function from these entries. Describe possible general associations without claiming an individual physiological effect.
Return JSON with keys: confidenceScore (0-1), summary, keyFindings (string[]), riskSignals (string[]), systemImpacts ({systemId, direction, magnitude 1-10, rationale}[]), structuredMetrics (object), recommendations (string[]).`,
    userPrompt: `Current entry (${entry.date}):
- Nutrition quality score: ${entry.nutritionQualityScore}/100
- Meals: ${JSON.stringify(entry.meals)}
- Totals: ${totalCalories} kcal, ${totalProtein}g protein, ${totalFiber}g fiber, ${totalSugar}g added sugar
- Water intake: ${entry.waterIntakeMl} ml (7d avg: ${Math.round(avgWater7d)} ml)
- Caffeine: ${entry.caffeineMg} mg
- Gap between last meal and sleep: ${entry.lateEatingHoursBeforeSleep} hours`,
    fallbackBuilder: () => {
      const hydrationRatio = clamp(entry.waterIntakeMl / 2500, 0.35, 1.25);
      const glycemicStrain = totalSugar > 30 ? 'elevated' : totalSugar > 18 ? 'moderate' : 'low';
      const lateMealPenalty = entry.lateEatingHoursBeforeSleep < 2.0;

      const findings = [
        `Estimated intake: ${totalCalories} kcal with ${totalProtein}g protein and ${totalFiber}g dietary fiber.`,
        `Hydration reached ${entry.waterIntakeMl} ml (${Math.round(hydrationRatio * 100)}% of a 2.5 L reference target; 7-day avg ${Math.round(avgWater7d)} ml).`,
        `Glycemic strain index is ${glycemicStrain} (${totalSugar}g estimated added sugar across logged meals).`,
      ];

      const risks: string[] = [];
      if (entry.waterIntakeMl < 1800) {
        risks.push(`Logged fluid intake (${entry.waterIntakeMl} ml) is below the app's reference target; this entry alone cannot establish hydration status.`);
      }
      if (lateMealPenalty) {
        risks.push(`The final logged meal was ${entry.lateEatingHoursBeforeSleep}h before sleep; meal timing effects vary and are not measured here.`);
      }
      if (totalFiber < 20) {
        risks.push(`Logged fiber is ${totalFiber}g; digestion and post-meal glucose were not measured.`);
      }
      if (entry.caffeineMg > 250) {
        risks.push(`The logged caffeine amount is ${entry.caffeineMg} mg; individual responses and timing are not measured.`);
      }

      return {
        confidenceScore: 0.84,
        summary:
          entry.nutritionQualityScore >= 75 && entry.waterIntakeMl >= 2200
            ? 'The logged nutrition and fluid-intake estimates meet this app’s selected reference ranges; resulting physiology was not measured.'
            : 'Some logged nutrition or timing estimates fall outside this app’s selected ranges; this does not establish a physiological effect.',
        keyFindings: findings,
        riskSignals: risks,
        systemImpacts: [
          {
            systemId: 'digestive',
            direction: lateMealPenalty || entry.nutritionQualityScore < 60 ? 'negative' : 'positive',
            magnitude: lateMealPenalty ? 8 : 6,
            rationale: lateMealPenalty
              ? 'A short interval between the logged final meal and bedtime is an input for discussion, not a measurement of digestion or sleep effects.'
              : 'Logged fiber and meal timing are lifestyle context; gastrointestinal motility was not measured.',
          },
          {
            systemId: 'cardiovascular',
            direction: entry.waterIntakeMl < 1900 ? 'negative' : 'positive',
            magnitude: entry.waterIntakeMl < 1900 ? 7 : 5,
            rationale: `Logged fluid intake was ${entry.waterIntakeMl} ml; this is not a measurement of hydration status, blood volume, or cardiovascular function.`,
          },
          {
            systemId: 'muscular',
            direction: totalProtein >= 85 ? 'positive' : 'mixed',
            magnitude: 6,
            rationale:
              totalProtein >= 85
                ? `${totalProtein}g protein provides amino acid availability for myofibrillar repair.`
                : `Moderate protein (${totalProtein}g) limits post-activity muscular remodeling capacity.`,
          },
        ],
        structuredMetrics: {
          totalCalories,
          totalProteinGrams: totalProtein,
          totalFiberGrams: totalFiber,
          totalAddedSugarGrams: totalSugar,
          hydrationAdequacyPct: Math.round(hydrationRatio * 100),
          glycemicStrain,
          lateDigestionOverlap: lateMealPenalty,
        },
        recommendations: [
          entry.waterIntakeMl < 2300
            ? 'If appropriate for you, consider whether your fluid intake should change; this app cannot determine your hydration needs.'
            : 'Continue logging fluid intake if you want to compare it with this app reference.',
          lateMealPenalty
            ? 'Consider logging meal timing alongside sleep quality; this app cannot determine whether timing affected your sleep.'
            : 'Continue tracking meal and sleep timing if useful; no sleep effect is measured here.',
        ],
      };
    },
  });
}

export async function runSleepRecoveryAgent(
  entry: LifestyleEntry,
  history: LifestyleEntry[],
): Promise<AgentStructuredOutput> {
  const avgSleep7d = avg(history.slice(0, 7).map((h) => h.sleepHours));
  const sleepHoursBelowReference3d = Number(
    Math.max(0, 7.5 * 3 - history.slice(0, 3).reduce((s, h) => s + h.sleepHours, 0)).toFixed(1),
  );

  return runWithGeminiOrFallback({
    agentId: 'sleep_recovery',
    agentName: 'Sleep & Recovery Agent',
    executionOrder: 1,
    consumedInputs: ['sleepHours', 'sleepQuality', 'bedtimeConsistencyScore', 'caffeineMg', 'lateEatingHoursBeforeSleep'],
    systemInstruction: `You are the Sleep & Recovery Specialist Agent in BODYVERSE AI.
Summarize self-reported sleep duration, quality, timing consistency, and caffeine as lifestyle context. Do not infer sleep stages, circadian phase, hormones, autonomic activity, or recovery from these entries.
Return JSON with keys: confidenceScore (0-1), summary, keyFindings (string[]), riskSignals (string[]), systemImpacts ({systemId, direction, magnitude 1-10, rationale}[]), structuredMetrics (object), recommendations (string[]).`,
    userPrompt: `Current entry (${entry.date}):
- Sleep duration: ${entry.sleepHours}h (7d avg: ${avgSleep7d.toFixed(1)}h)
- Self-reported sleep quality: ${entry.sleepQuality}/10
- Bedtime consistency: ${entry.bedtimeConsistencyScore}/100
- App comparison: logged sleep is ${sleepHoursBelowReference3d}h below its 7.5h reference across 3 days; this is not a physiological sleep-debt measure.
- Caffeine: ${entry.caffeineMg} mg; last meal before sleep: ${entry.lateEatingHoursBeforeSleep}h`,
    fallbackBuilder: () => {
      const adequate = entry.sleepHours >= 7.0 && entry.sleepQuality >= 7;
      const findings = [
        `Logged ${entry.sleepHours}h sleep at ${entry.sleepQuality}/10 subjective quality (7d avg ${avgSleep7d.toFixed(1)}h).`,
        `Circadian bedtime consistency score is ${entry.bedtimeConsistencyScore}/100.`,
        `App comparison: logged sleep was ${sleepHoursBelowReference3d}h below its selected 7.5h reference across three days; this is not a physiological sleep-debt measure.`,
      ];

      const risks: string[] = [];
      if (entry.sleepHours < 6.5) {
        risks.push(`Logged sleep was ${entry.sleepHours}h; sleep stages and next-day nervous-system activity were not measured.`);
      }
      if (sleepHoursBelowReference3d > 2.5) {
        risks.push(`Logged sleep over three days is ${sleepHoursBelowReference3d}h below the app's 7.5h reference; this estimate does not measure cognitive or muscular function.`);
      }
      if (entry.bedtimeConsistencyScore < 70) {
        risks.push('The logged bedtime-consistency score is low relative to the app reference; internal circadian timing was not measured.');
      }

      return {
        confidenceScore: 0.86,
        summary: adequate
          ? 'The logged sleep duration and quality meet this app’s selected reference ranges; recovery was not measured.'
          : 'Some logged sleep values fall outside this app’s selected ranges; this does not establish a physiological effect.',
        keyFindings: findings,
        riskSignals: risks,
        systemImpacts: [
          {
            systemId: 'nervous',
            direction: entry.sleepHours >= 7 ? 'positive' : 'negative',
            magnitude: entry.sleepHours < 6.5 ? 9 : 6,
            rationale:
              entry.sleepHours < 6.5
                ? `The logged sleep duration (${entry.sleepHours}h) is below this app's reference range; nervous-system effects were not measured.`
                : 'The logged sleep duration meets this app reference; nervous-system recovery was not measured.',
          },
          {
            systemId: 'muscular',
            direction: entry.sleepHours >= 7 ? 'positive' : 'negative',
            magnitude: 7,
            rationale:
              entry.sleepHours >= 7
                ? 'The logged sleep duration meets this app reference; muscle recovery and hormone levels were not measured.'
                : `The logged sleep duration (${entry.sleepHours}h) is below this app reference; muscle recovery was not measured.`,
          },
          {
            systemId: 'cardiovascular',
            direction: entry.sleepHours >= 7 && entry.lateEatingHoursBeforeSleep >= 2.5 ? 'positive' : 'negative',
            magnitude: 6,
            rationale: 'Sleep duration and quality are self-reported; blood pressure and resting heart-rate recovery were not measured.',
          },
        ],
        structuredMetrics: {
          sleepHours: entry.sleepHours,
          avgSleep7d: Number(avgSleep7d.toFixed(2)),
          sleepHoursBelowAppReference3d: sleepHoursBelowReference3d,
          circadianAlignmentPct: entry.bedtimeConsistencyScore,
          sleepInputsComparedToReference: adequate ? 'meets_app_reference' : 'below_app_reference',
        },
        recommendations: [
          entry.sleepHours < 7.2
            ? 'If useful, consider a consistent wind-down routine; the sleep-debt figure is an app estimate, not a clinical measure.'
            : 'Continue logging sleep timing if you want to compare consistency; circadian timing is not measured.',
          entry.caffeineMg > 200
            ? 'Consider whether caffeine timing is relevant to your routine; this app does not measure its effect on your sleep.'
            : 'Continue logging caffeine and sleep if you want to observe personal patterns; this app does not establish causation.',
        ],
      };
    },
  });
}

export async function runActivityAgent(
  entry: LifestyleEntry,
  history: LifestyleEntry[],
): Promise<AgentStructuredOutput> {
  const avgExercise7d = avg(history.slice(0, 7).map((h) => h.exerciseMinutes));
  const avgSedentary7d = avg(history.slice(0, 7).map((h) => h.sedentaryHours));

  return runWithGeminiOrFallback({
    agentId: 'activity',
    agentName: 'Activity & Biomechanics Agent',
    executionOrder: 1,
    consumedInputs: ['exerciseMinutes', 'exerciseType', 'exerciseIntensity', 'sedentaryHours', 'stepsEstimated'],
    systemInstruction: `You are the Activity & Biomechanics Specialist Agent in BODYVERSE AI.
Summarize logged activity type, duration, intensity, steps, and sedentary time as lifestyle context. Do not infer cardiovascular, respiratory, muscular, or skeletal measurements from these entries.
Return JSON with keys: confidenceScore (0-1), summary, keyFindings (string[]), riskSignals (string[]), systemImpacts ({systemId, direction, magnitude 1-10, rationale}[]), structuredMetrics (object), recommendations (string[]).`,
    userPrompt: `Current entry (${entry.date}):
- Exercise: ${entry.exerciseMinutes} min of ${entry.exerciseType} (${entry.exerciseIntensity} intensity)
- Estimated steps: ${entry.stepsEstimated}
- Sedentary time: ${entry.sedentaryHours} hours (7d avg: ${avgSedentary7d.toFixed(1)}h; 7d avg exercise: ${Math.round(avgExercise7d)} min)`,
    fallbackBuilder: () => {
      const highSedentary = entry.sedentaryHours >= 8.5;
      const activeDose = entry.exerciseMinutes >= 30;
      const skeletalLoadPositive = entry.exerciseType === 'strength' || entry.exerciseType === 'hiit' || entry.stepsEstimated >= 7500;

      const findings = [
        `Logged ${entry.exerciseMinutes} min of ${entry.exerciseType.replace('_', ' ')} (${entry.exerciseIntensity}) and ~${entry.stepsEstimated.toLocaleString()} steps.`,
        `Sedentary duration is ${entry.sedentaryHours}h (7d avg ${avgSedentary7d.toFixed(1)}h).`,
        skeletalLoadPositive
          ? 'Logged activity included a movement type the app classifies as weight-bearing or resistance; bone response was not measured.'
          : 'Logged activity did not meet the app’s selected movement reference; skeletal loading was not measured.',
      ];

      const risks: string[] = [];
      if (highSedentary) {
        risks.push(`Logged sedentary time was ${entry.sedentaryHours}h; posture, joint loading, and circulation were not measured.`);
      }
      if (entry.exerciseMinutes < 20) {
        risks.push(`Logged exercise was ${entry.exerciseMinutes} minutes; fitness and glucose use were not measured.`);
      }

      return {
        confidenceScore: 0.85,
        summary:
          activeDose && !highSedentary
            ? 'Logged movement meets this app’s selected activity references; fitness and skeletal or muscular adaptation were not measured.'
            : highSedentary
              ? 'Logged sedentary time exceeds this app reference; this does not measure circulation, posture, or spinal loading.'
              : 'Logged movement falls below one or more app references; mobility and system adaptation were not measured.',
        keyFindings: findings,
        riskSignals: risks,
        systemImpacts: [
          {
            systemId: 'muscular',
            direction: activeDose ? 'positive' : 'mixed',
            magnitude: entry.exerciseIntensity === 'vigorous' ? 8 : 6,
            rationale: activeDose
              ? 'Logged activity duration meets the app reference; muscle recruitment and adaptation were not measured.'
              : 'Logged activity is below the app reference; muscle response was not measured.',
          },
          {
            systemId: 'skeletal',
            direction: highSedentary && !skeletalLoadPositive ? 'negative' : 'positive',
            magnitude: highSedentary ? 7 : 6,
            rationale: highSedentary
              ? 'Logged sedentary time exceeds the app reference; spinal loading and bone turnover were not measured.'
              : 'Logged movement type is classified by the app as weight-bearing; bone response was not measured.',
          },
          {
            systemId: 'respiratory',
            direction: activeDose ? 'positive' : 'mixed',
            magnitude: entry.exerciseType === 'zone2_cardio' || entry.exerciseType === 'hiit' ? 8 : 5,
            rationale: 'Aerobic ventilatory demand expands alveolar recruitment and oxygen extraction efficiency.',
          },
        ],
        structuredMetrics: {
          exerciseMinutes: entry.exerciseMinutes,
          sedentaryHours: entry.sedentaryHours,
          movementToSedentaryRatio: Number((entry.exerciseMinutes / Math.max(1, entry.sedentaryHours * 60)).toFixed(3)),
          osteogenicStimulus: skeletalLoadPositive ? 'adequate' : 'low',
        },
        recommendations: [
          highSedentary
            ? 'Insert 3-minute standing or walking decompression breaks every 45–60 minutes of desk work.'
            : 'Keep alternating seated focus blocks with light postural resets.',
          entry.exerciseType !== 'strength'
            ? 'Include 20–30 minutes of resistance loading 2–3x/week to support muscular and skeletal density.'
            : 'Follow resistance work with adequate protein and sleep to complete tissue remodeling.',
        ],
      };
    },
  });
}

export async function runStressCognitiveAgent(
  entry: LifestyleEntry,
  history: LifestyleEntry[],
): Promise<AgentStructuredOutput> {
  const avgStress7d = avg(history.slice(0, 7).map((h) => h.stressLevel));

  return runWithGeminiOrFallback({
    agentId: 'stress_cognitive',
    agentName: 'Stress & Cognitive Agent',
    executionOrder: 1,
    consumedInputs: ['stressLevel', 'cognitiveLoad', 'moodScore', 'caffeineMg', 'sleepHours'],
    systemInstruction: `You are the Stress & Cognitive Specialist Agent in BODYVERSE AI.
Summarize self-reported stress, cognitive load, mood, caffeine, and sleep as lifestyle context. Do not infer hormone levels, autonomic activity, breathing patterns, cardiovascular tone, or digestive function.
Return JSON with keys: confidenceScore (0-1), summary, keyFindings (string[]), riskSignals (string[]), systemImpacts ({systemId, direction, magnitude 1-10, rationale}[]), structuredMetrics (object), recommendations (string[]).`,
    userPrompt: `Current entry (${entry.date}):
- Self-reported stress: ${entry.stressLevel}/10 (7d avg: ${avgStress7d.toFixed(1)}/10)
- Cognitive load: ${entry.cognitiveLoad}/10
- Mood score: ${entry.moodScore}/10
- Context: Sleep ${entry.sleepHours}h, Caffeine ${entry.caffeineMg} mg`,
    fallbackBuilder: () => {
      const highStress = entry.stressLevel >= 7 || entry.cognitiveLoad >= 8;
      const stressCognitiveInputScore = Math.round(
        ((entry.stressLevel * 0.55 + entry.cognitiveLoad * 0.45) / 10) * 100,
      );

      const findings = [
        `Self-reported stress is ${entry.stressLevel}/10 with ${entry.cognitiveLoad}/10 cognitive load (7d stress avg ${avgStress7d.toFixed(1)}/10).`,
        `App-weighted stress and cognitive-load input score is ${stressCognitiveInputScore}/100; self-reported mood is ${entry.moodScore}/10.`,
      ];

      const risks: string[] = [];
      if (highStress) {
        risks.push(`Self-reported stress (${entry.stressLevel}/10) or cognitive load (${entry.cognitiveLoad}/10) is high relative to this app reference; related physiology was not measured.`);
      }
      if (highStress && entry.sleepHours < 7) {
        risks.push('Higher self-reported stress and shorter logged sleep co-occur in these inputs; hormone levels and vascular or muscular effects were not measured.');
      }

      return {
        confidenceScore: 0.82,
        summary: highStress
          ? 'Self-reported stress or cognitive load is high relative to this app reference; autonomic state was not measured.'
          : 'Self-reported stress and cognitive load meet this app’s selected ranges; this does not measure autonomic function.',
        keyFindings: findings,
        riskSignals: risks,
        systemImpacts: [
          {
            systemId: 'nervous',
            direction: highStress ? 'negative' : 'positive',
            magnitude: highStress ? 9 : 6,
            rationale: highStress
              ? 'Stress and cognitive load are self-reported; hormone and autonomic activity were not measured.'
              : 'Stress and cognitive load meet the app reference; autonomic activity was not measured.',
          },
          {
            systemId: 'respiratory',
            direction: highStress ? 'negative' : 'mixed',
            magnitude: highStress ? 6 : 4,
            rationale: highStress
              ? 'Breathing rate and pattern are not measured by this app.'
              : 'Breathing rate and pattern are not measured by this app.',
          },
          {
            systemId: 'digestive',
            direction: highStress ? 'negative' : 'positive',
            magnitude: highStress ? 6 : 4,
            rationale: 'Stress and mood are self-reported context; digestive blood flow and enzyme activity were not measured.',
          },
        ],
        structuredMetrics: {
          stressLevel: entry.stressLevel,
          cognitiveLoad: entry.cognitiveLoad,
          moodScore: entry.moodScore,
          stressCognitiveInputScore,
          stressInputsComparedToReference: highStress ? 'above_app_reference' : 'within_app_reference',
        },
        recommendations: [
          highStress
            ? 'If comfortable, consider a brief relaxation break; this app cannot measure or guarantee a physiological effect.'
            : 'Continue noting stress and mood if useful; this app does not measure cognitive fatigue.',
        ],
      };
    },
  });
}
