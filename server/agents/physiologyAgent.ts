import type {
  AgentStructuredOutput,
  BodySystemId,
  CausalLink,
  LifestyleEntry,
} from '../../shared/types.js';
import { z } from 'zod';
import { generateStructuredJson, isGeminiConfigured } from './geminiClient.js';

export interface PhysiologySynthesisResult {
  agentOutput: AgentStructuredOutput;
  causalLinks: CausalLink[];
  systemAdjustmentHints: Record<BodySystemId, number>; // -15 to +15 fine adjustment from cross-system reasoning
}

const bodySystemIds = [
  'cardiovascular',
  'respiratory',
  'muscular',
  'skeletal',
  'digestive',
  'nervous',
] as const;
const sourceCategories = ['nutrition', 'hydration', 'sleep', 'activity', 'sedentary', 'stress'] as const;

function isExploratoryText(text: string): boolean {
  const withoutExplicitDenials = text.replace(
    /\b(?:does not|do not|did not|cannot|can't|never|not)\s+(?:directly\s+)?(?:cause|causes|caused|lead to|leads to|result in|results in|prove|proves)\b/gi,
    '',
  );
  return !/\b(?:diagnos(?:e|ed|is)|prescrib\w*|treat(?:s|ed|ing|ment)?|cure(?:s|d)?|disease|disorder)\b|\b(?:causes?|caused|leads? to|results? in|proves?)\b/i.test(
    withoutExplicitDenials,
  );
}

const generatedTextSchema = z
  .string()
  .trim()
  .min(5)
  .max(600)
  .refine(isExploratoryText, 'Text contains a clinical or causal claim.');

const physiologyResponseSchema = z
  .object({
    confidenceScore: z.number().finite().min(0).max(1),
    summary: generatedTextSchema,
    keyFindings: z.array(generatedTextSchema).min(1).max(8),
    riskSignals: z.array(generatedTextSchema).max(6),
    systemImpacts: z
      .array(
        z.object({
          systemId: z.enum(bodySystemIds),
          direction: z.enum(['positive', 'negative', 'mixed']),
          magnitude: z.number().finite().min(1).max(10),
          rationale: generatedTextSchema,
        }).strict(),
      )
      .min(1)
      .max(6),
    crossSystemCouplings: z.array(generatedTextSchema).min(1).max(6),
    systemAdjustmentHints: z
      .object({
        cardiovascular: z.number().finite().min(-12).max(12),
        respiratory: z.number().finite().min(-12).max(12),
        muscular: z.number().finite().min(-12).max(12),
        skeletal: z.number().finite().min(-12).max(12),
        digestive: z.number().finite().min(-12).max(12),
        nervous: z.number().finite().min(-12).max(12),
      })
      .strict(),
    causalLinks: z
      .array(
        z
          .object({
            sourceFactor: generatedTextSchema,
            sourceCategory: z.enum(sourceCategories),
            targetSystem: z.enum(bodySystemIds),
            secondarySystem: z.enum(bodySystemIds).optional(),
            direction: z.enum(['supportive', 'straining', 'adaptive']),
            strength: z.number().finite().min(0).max(1),
            pathwayName: generatedTextSchema,
            physiologicalMechanism: generatedTextSchema,
            observableTendency: generatedTextSchema,
            confidence: z.enum(['high', 'moderate', 'exploratory']),
          })
          .strict(),
      )
      .length(sourceCategories.length)
      .superRefine((links, ctx) => {
        const categories = new Set(links.map((link) => link.sourceCategory));
        if (categories.size !== sourceCategories.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Each logged lifestyle category must have one causal link.',
          });
        }
      }),
    recommendations: z.array(generatedTextSchema).min(1).max(6),
  })
  .strict();

type GeminiPhysiologyPayload = z.infer<typeof physiologyResponseSchema>;

const educationalCaveat =
  'This is an exploratory interpretation of logged lifestyle inputs, not a clinical measurement or proof of cause and effect.';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function mapLivePhysiologyResponse(
  data: unknown,
  model: string,
  latencyMs: number,
  entry: LifestyleEntry,
  stage1Outputs: AgentStructuredOutput[],
): PhysiologySynthesisResult {
  const payload = physiologyResponseSchema.parse(data);
  const deterministicLinks = buildDeterministicCausalLinks(entry, 'estimated');
  const sourceFactors = new Map(deterministicLinks.map((link) => [link.sourceCategory, link.sourceFactor]));
  const causalLinks: CausalLink[] = payload.causalLinks.map((link) => {
    const sourceFactor = sourceFactors.get(link.sourceCategory);
    if (!sourceFactor) {
      throw new Error(`Missing logged source for ${link.sourceCategory}.`);
    }

    return {
      id: `live-${link.sourceCategory}`,
      sourceFactor,
      sourceCategory: link.sourceCategory,
      targetSystem: link.targetSystem,
      secondarySystem: link.secondarySystem,
      direction: link.direction,
      strength: link.strength,
      pathwayName: link.pathwayName,
      physiologicalMechanism: `${link.physiologicalMechanism} ${educationalCaveat}`,
      observableTendency: `${link.observableTendency} This tendency is not measured by the app.`,
      confidence: 'exploratory',
      classification: 'estimated',
    };
  });
  const systemAdjustmentHints = payload.systemAdjustmentHints;

  return {
    agentOutput: {
      agentId: 'physiological_analysis',
      agentName: 'Physiological Analysis Agent',
      executionOrder: 2,
      mode: 'gemini_live',
      modelUsed: model,
      latencyMs,
      confidenceScore: payload.confidenceScore,
      classification: 'estimated',
      consumedInputs: stage1Outputs.map((agent) => `${agent.agentId}_structured_output`),
      summary: `${payload.summary} ${educationalCaveat}`,
      keyFindings: payload.keyFindings,
      riskSignals: payload.riskSignals,
      systemImpacts: payload.systemImpacts.map((impact) => ({
        ...impact,
        rationale: `${impact.rationale} These are exploratory estimates; system function was not measured.`,
      })),
      structuredPayload: {
        crossSystemCouplings: payload.crossSystemCouplings,
        systemAdjustmentHints,
        causalLinkCount: causalLinks.length,
      },
      recommendations: payload.recommendations.map(
        (recommendation) => `${recommendation} Optional educational idea only; not medical advice.`,
      ),
    },
    causalLinks,
    systemAdjustmentHints,
  };
}

export function buildDeterministicCausalLinks(
  entry: LifestyleEntry,
  classification: 'estimated' | 'simulated' = 'simulated',
): CausalLink[] {
  const links: CausalLink[] = [];
  const totalSugar = entry.meals.reduce((s, m) => s + m.addedSugarGrams, 0);
  const totalProtein = entry.meals.reduce((s, m) => s + m.proteinGrams, 0);

  // 1. Sleep -> Nervous & Cardiovascular
  links.push({
    id: 'link-sleep-nervous',
    sourceFactor: `${entry.sleepHours}h Sleep (${entry.sleepQuality}/10 quality)`,
    sourceCategory: 'sleep',
    targetSystem: 'nervous',
    secondarySystem: 'cardiovascular',
    direction: entry.sleepHours >= 7 ? 'supportive' : 'straining',
    strength: entry.sleepHours < 6.5 ? 0.92 : 0.78,
    pathwayName: 'Sleep & Nervous-System Context',
    physiologicalMechanism:
      entry.sleepHours >= 7
        ? 'Sleep duration is self-reported; sleep stages, autonomic activity, and blood pressure are not measured by this app.'
        : 'Shorter logged sleep is used as an exploratory input; this app does not measure sleep stages or nervous-system activity.',
    observableTendency:
      entry.sleepHours >= 7
        ? 'The log does not include resting heart rate or a direct measure of focus or stress tolerance.'
        : 'Perceived stress and daytime alertness are not measured by this pathway.',
    confidence: 'exploratory',
    classification,
  });

  // 2. Hydration -> Cardiovascular & Digestive
  links.push({
    id: 'link-hydration-cardio',
    sourceFactor: `${entry.waterIntakeMl} ml Water Intake`,
    sourceCategory: 'hydration',
    targetSystem: 'cardiovascular',
    secondarySystem: 'digestive',
    direction: entry.waterIntakeMl >= 2100 ? 'supportive' : 'straining',
    strength: entry.waterIntakeMl < 1700 ? 0.85 : 0.72,
    pathwayName: 'Fluid-Intake & Cardiovascular Context',
    physiologicalMechanism:
      entry.waterIntakeMl >= 2100
        ? 'Logged fluid intake is not a measurement of hydration status, plasma volume, or cardiovascular function.'
        : 'Lower logged fluid intake is an exploratory input; hydration status and cardiovascular effects are not measured.',
    observableTendency:
      entry.waterIntakeMl >= 2100
        ? 'Thermoregulation and digestive comfort are not directly measured in this entry.'
        : 'Perceived exertion, fatigue, and digestive motility are not measured by this pathway.',
    confidence: 'exploratory',
    classification,
  });

  // 3. Nutrition & Meal Timing -> Digestive & Muscular
  links.push({
    id: 'link-nutrition-digestive',
    sourceFactor:
      entry.lateEatingHoursBeforeSleep < 2.2
        ? `Late Meal (${entry.lateEatingHoursBeforeSleep}h pre-sleep)`
        : `Nutrition Quality ${entry.nutritionQualityScore}/100 (${totalProtein}g protein)`,
    sourceCategory: 'nutrition',
    targetSystem: 'digestive',
    secondarySystem: 'muscular',
    direction:
      entry.lateEatingHoursBeforeSleep < 2.0 || entry.nutritionQualityScore < 60
        ? 'straining'
        : 'supportive',
    strength: entry.lateEatingHoursBeforeSleep < 2.0 ? 0.84 : 0.75,
    pathwayName: 'Meal-Timing & Nutrition Context',
    physiologicalMechanism:
      entry.lateEatingHoursBeforeSleep < 2.0
        ? 'Meal timing and nutrition are logged inputs; this app does not measure digestion, glucose, or overnight recovery.'
        : `Logged estimates include ${totalSugar}g added sugar and ${totalProtein}g protein; blood glucose and muscle recovery are not measured.`,
    observableTendency:
      entry.lateEatingHoursBeforeSleep < 2.0
        ? 'Sleep depth and morning digestive function are not measured by this pathway.'
        : 'Post-meal energy and overnight muscle recovery are not measured by this pathway.',
    confidence: 'exploratory',
    classification,
  });

  // 4. Exercise -> Respiratory & Muscular
  links.push({
    id: 'link-exercise-respiratory',
    sourceFactor: `${entry.exerciseMinutes} min ${entry.exerciseType.replace('_', ' ')}`,
    sourceCategory: 'activity',
    targetSystem: 'respiratory',
    secondarySystem: 'muscular',
    direction: entry.exerciseMinutes >= 25 ? 'supportive' : 'adaptive',
    strength: entry.exerciseMinutes >= 40 ? 0.86 : 0.62,
    pathwayName: 'Activity & Respiratory Context',
    physiologicalMechanism:
      entry.exerciseMinutes >= 25
        ? 'Logged activity is an input only; this app does not measure ventilation, oxygen exchange, or training adaptation.'
        : 'Lower logged exercise duration is not a measure of respiratory function or fitness.',
    observableTendency:
      entry.exerciseMinutes >= 25
        ? 'Fitness, mood changes, and insulin sensitivity are not measured by this entry.'
        : 'Cardiorespiratory fitness and oxygen uptake are not measured by this entry.',
    confidence: 'exploratory',
    classification,
  });

  // 5. Sedentary Time -> Skeletal & Cardiovascular
  links.push({
    id: 'link-sedentary-skeletal',
    sourceFactor: `${entry.sedentaryHours}h Sedentary Time`,
    sourceCategory: 'sedentary',
    targetSystem: 'skeletal',
    secondarySystem: 'cardiovascular',
    direction: entry.sedentaryHours >= 8.5 ? 'straining' : 'supportive',
    strength: entry.sedentaryHours >= 8.5 ? 0.83 : 0.64,
    pathwayName: 'Sedentary-Time & Movement Context',
    physiologicalMechanism:
      entry.sedentaryHours >= 8.5
        ? 'Self-reported sedentary time is an exploratory input; posture, joint loading, bone changes, and venous return are not measured.'
        : 'Sedentary time alone does not establish movement patterns, joint status, or circulation.',
    observableTendency:
      entry.sedentaryHours >= 8.5
        ? 'Back or hip stiffness and circulation are not measured by this entry.'
        : 'Postural comfort and circulation are not measured by this entry.',
    confidence: 'exploratory',
    classification,
  });

  // 6. Stress & Cognitive Load -> Nervous & Respiratory/Digestive
  links.push({
    id: 'link-stress-nervous',
    sourceFactor: `Stress ${entry.stressLevel}/10 · Cognitive Load ${entry.cognitiveLoad}/10`,
    sourceCategory: 'stress',
    targetSystem: 'nervous',
    secondarySystem: 'respiratory',
    direction: entry.stressLevel >= 7 ? 'straining' : 'adaptive',
    strength: entry.stressLevel >= 7 ? 0.89 : 0.66,
    pathwayName: 'Self-Reported Stress & Nervous-System Context',
    physiologicalMechanism:
      entry.stressLevel >= 7
        ? 'Stress and cognitive load are self-reported; hormones, autonomic activity, breathing, and digestion are not measured.'
        : 'Lower self-reported stress does not establish autonomic state, breathing pattern, or digestive function.',
    observableTendency:
      entry.stressLevel >= 7
        ? 'Muscle tension, breathing pattern, and digestive function are not measured by this entry.'
        : 'Mental clarity and recovery are not directly measured by this entry.',
    confidence: 'exploratory',
    classification,
  });

  return links;
}

export async function runPhysiologicalAnalysisAgent(
  entry: LifestyleEntry,
  stage1Outputs: AgentStructuredOutput[],
): Promise<PhysiologySynthesisResult> {
  const start = Date.now();
  const deterministicLinks = buildDeterministicCausalLinks(entry, 'simulated');

  if (isGeminiConfigured()) {
    try {
      const compactAgentSummaries = stage1Outputs.map((a) => ({
        agentId: a.agentId,
        summary: a.summary,
        riskSignals: a.riskSignals,
        systemImpacts: a.systemImpacts,
        metrics: a.structuredPayload,
      }));

      const result = await generateStructuredJson<unknown>({
        systemInstruction: `You are the Physiological Analysis Agent (Stage 2) in BODYVERSE AI.
You receive structured JSON reports from 4 specialized lifestyle agents (Nutrition, Sleep & Recovery, Activity, Stress & Cognitive).
Describe possible CROSS-SYSTEM relationships across all 6 physiological systems:
cardiovascular, respiratory, muscular, skeletal, digestive, nervous.
Do not present correlations as proven individual causes, infer unmeasured internal physiology, or claim direct internal sensing. Avoid unsupported medical mechanisms and state uncertainty when appropriate. NEVER diagnose disease.
Do not generate specific physiological mechanisms or observable bodily effects. Only classify possible associations between supplied lifestyle inputs and system estimates; all pathways must remain exploratory.
Return JSON with keys:
- confidenceScore (0-1)
- summary (string)
- keyFindings (string[])
- riskSignals (string[])
- systemImpacts ({systemId, direction, magnitude 1-10, rationale}[])
- crossSystemCouplings (string[])
- systemAdjustmentHints (object with keys cardiovascular, respiratory, muscular, skeletal, digestive, nervous each integer -12 to +12)
- causalLinks (array of 6 objects with sourceFactor, sourceCategory [nutrition|hydration|sleep|activity|sedentary|stress], targetSystem, secondarySystem, direction [supportive|straining|adaptive], strength 0-1, pathwayName, physiologicalMechanism, observableTendency, confidence [high|moderate|exploratory])
- recommendations (string[])`,
        userPrompt: `Raw Entry (${entry.date}): sleep=${entry.sleepHours}h, water=${entry.waterIntakeMl}ml, nutritionScore=${entry.nutritionQualityScore}, exercise=${entry.exerciseMinutes}m ${entry.exerciseType}, sedentary=${entry.sedentaryHours}h, stress=${entry.stressLevel}/10, cognitive=${entry.cognitiveLoad}/10.
Stage 1 Agent Outputs:
${JSON.stringify(compactAgentSummaries)}`,
        temperature: 0.25,
      });

      return mapLivePhysiologyResponse(result.data, result.model, result.latencyMs, entry, stage1Outputs);
    } catch (err) {
      const detail =
        err instanceof z.ZodError
          ? err.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
          : err instanceof Error
            ? err.message
            : String(err);
      console.warn(`[Agent:physiological_analysis] Gemini call failed, using deterministic fallback: ${detail}`);
    }
  }

  // Deterministic cross-system coupling reasoning
  const compoundingStressSleep = entry.sleepHours < 6.5 && entry.stressLevel >= 7;
  const synergyMovementNutrition = entry.exerciseMinutes >= 35 && entry.nutritionQualityScore >= 75 && entry.waterIntakeMl >= 2200;

  const hints: Record<BodySystemId, number> = {
    cardiovascular: (entry.waterIntakeMl >= 2200 ? 3 : -4) + (compoundingStressSleep ? -5 : 0),
    respiratory: (entry.exerciseMinutes >= 30 ? 4 : -2) + (entry.stressLevel >= 7 ? -3 : 1),
    muscular: synergyMovementNutrition ? 5 : entry.sleepHours < 6.5 ? -4 : 0,
    skeletal: entry.sedentaryHours >= 8.5 ? -5 : 3,
    digestive: (entry.lateEatingHoursBeforeSleep < 2 ? -5 : 2) + (entry.stressLevel >= 7 ? -3 : 1),
    nervous: compoundingStressSleep ? -7 : entry.sleepHours >= 7.5 && entry.stressLevel <= 4 ? 5 : 0,
  };

  const couplings = [
    compoundingStressSleep
      ? 'Logged sleep duration and self-reported stress both fall outside this app’s selected references; associated physiological effects were not measured.'
        : 'Logged sleep and self-reported stress are within this app’s selected references; autonomic function was not measured.',
    synergyMovementNutrition
        ? 'Logged activity, nutrition score, and fluid intake meet this app’s selected references; muscle and vascular adaptation were not measured.'
        : 'The app compares logged activity, nutrition, and fluid intake; no tissue or vascular response is measured.',
  ];

  return {
    agentOutput: {
      agentId: 'physiological_analysis',
      agentName: 'Physiological Analysis Agent',
      executionOrder: 2,
      mode: 'deterministic_simulation',
      modelUsed: 'bodyverse-cross-system-engine-v1',
      latencyMs: Math.max(15, Date.now() - start),
      confidenceScore: 0.83,
      classification: 'simulated',
      consumedInputs: stage1Outputs.map((a) => `${a.agentId}_structured_output`),
      summary: compoundingStressSleep
        ? 'Logged sleep and self-reported stress fall outside this app’s selected references; this does not measure nervous, cardiovascular, or digestive function.'
        : 'This exploratory summary compares logged lifestyle inputs; it does not measure organ function or establish cause and effect.',
      keyFindings: couplings,
      riskSignals: stage1Outputs.flatMap((a) => a.riskSignals).slice(0, 4),
      systemImpacts: [
        {
          systemId: 'nervous',
          direction: compoundingStressSleep ? 'negative' : 'positive',
          magnitude: compoundingStressSleep ? 9 : 6,
          rationale: 'Exploratory estimate using logged sleep, caffeine, and cognitive-load inputs; autonomic function was not measured.',
        },
        {
          systemId: 'cardiovascular',
          direction: entry.waterIntakeMl < 1900 || compoundingStressSleep ? 'negative' : 'positive',
          magnitude: 7,
          rationale: 'Exploratory estimate using logged fluid, activity, sleep, and stress inputs; cardiovascular function was not measured.',
        },
      ],
      structuredPayload: {
        crossSystemCouplings: couplings,
        systemAdjustmentHints: hints,
        causalLinkCount: deterministicLinks.length,
      },
      recommendations: [
        'Review sleep and fluid-intake logs if useful; estimated scores are not measurements and do not predict the effect of a change.',
      ],
    },
    causalLinks: deterministicLinks,
    systemAdjustmentHints: hints,
  };
}
