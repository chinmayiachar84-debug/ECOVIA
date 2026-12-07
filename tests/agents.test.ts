import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDemoBaselineEntries } from '../server/db/seed.js';
import {
  runActivityAgent,
  runNutritionAgent,
  runSleepRecoveryAgent,
  runStressCognitiveAgent,
} from '../server/agents/domainAgents.js';
import { computeSystemScores, runDigitalTwinPipeline } from '../server/agents/orchestrator.js';
import {
  buildDeterministicCausalLinks,
  mapLivePhysiologyResponse,
  runPhysiologicalAnalysisAgent,
} from '../server/agents/physiologyAgent.js';
import { setRuntimeGeminiConfig } from '../server/agents/geminiClient.js';
import { generatePersonalizedReport } from '../server/agents/reportGenerator.js';

process.env.GEMINI_API_KEY = '';

test('six agents have distinct responsibilities and produce input-grounded outputs', async () => {
  const history = buildDemoBaselineEntries();
  const entry = history[history.length - 1];
  const outputs = await Promise.all([
    runNutritionAgent(entry, history),
    runSleepRecoveryAgent(entry, history),
    runActivityAgent(entry, history),
    runStressCognitiveAgent(entry, history),
  ]);

  assert.deepEqual(
    outputs.map((output) => output.agentId),
    ['nutrition', 'sleep_recovery', 'activity', 'stress_cognitive'],
  );
  assert.equal(new Set(outputs.map((output) => JSON.stringify(output.structuredPayload))).size, 4);
  for (const output of outputs) {
    assert.ok(output.summary.length > 30, `${output.agentId} should summarize its analysis`);
    assert.ok(output.keyFindings.length > 0, `${output.agentId} should provide findings`);
    assert.ok(output.recommendations.length > 0, `${output.agentId} should provide recommendations`);
    assert.equal(output.mode, 'deterministic_simulation');
  }
  assert.equal(outputs[0].structuredPayload.totalProteinGrams, entry.meals.reduce((sum, meal) => sum + meal.proteinGrams, 0));
  assert.equal(outputs[1].structuredPayload.sleepHours, entry.sleepHours);
  assert.equal(outputs[2].structuredPayload.exerciseMinutes, entry.exerciseMinutes);
  assert.equal(outputs[3].structuredPayload.stressLevel, entry.stressLevel);
});

test('pipeline generates six outputs, six system scores, and clearly exploratory causal links', async () => {
  const history = buildDemoBaselineEntries();
  const entry = history[history.length - 1];
  const analysis = await runDigitalTwinPipeline(entry, history);

  assert.equal(analysis.agentOutputs.length, 6);
  assert.deepEqual(
    analysis.agentOutputs.map((output) => output.agentId),
    ['nutrition', 'sleep_recovery', 'activity', 'stress_cognitive', 'physiological_analysis', 'central_orchestrator'],
  );
  assert.equal(Object.keys(analysis.systems).length, 6);
  assert.equal(analysis.causalLinks.length, 6);
  assert.ok(analysis.causalLinks.every((link) => link.classification === 'simulated' && link.confidence === 'exploratory'));
  assert.ok(
    analysis.causalLinks.every((link) =>
      /not measured|not a measurement|not a measure|does not measure|does not establish/i.test(
        link.physiologicalMechanism,
      ),
    ),
    analysis.causalLinks.map((link) => `${link.id}: ${link.physiologicalMechanism}`).join('\n'),
  );
  assert.ok(Object.values(analysis.systems).every((system) => /not measured/i.test(system.mechanismSummary)));
  assert.equal(analysis.executionMode, 'deterministic_simulation');

  const lowerRecovery = {
    ...entry,
    sleepHours: 4.5,
    sleepQuality: 3,
    stressLevel: 9,
    cognitiveLoad: 9,
  };
  const scores = computeSystemScores(lowerRecovery, {
    cardiovascular: 0,
    respiratory: 0,
    muscular: 0,
    skeletal: 0,
    digestive: 0,
    nervous: 0,
  }, 'simulated');
  assert.ok(scores.nervous.vitalityIndex < analysis.systems.nervous.vitalityIndex);
});

test('live physiology response mapping surfaces validated Gemini content', () => {
  const entry = buildDemoBaselineEntries().at(-1)!;
  const generatedCausalLinks = [
    ['sleep', 'Sleep and stress context', 'nervous'],
    ['hydration', 'Fluid-intake context', 'cardiovascular'],
    ['nutrition', 'Meal and nutrition context', 'digestive'],
    ['activity', 'Activity and movement context', 'respiratory'],
    ['sedentary', 'Sedentary-time context', 'skeletal'],
    ['stress', 'Self-reported stress context', 'nervous'],
  ] as const;
  const payload = {
    confidenceScore: 0.72,
    summary: 'The supplied sleep and stress logs show a shared pattern across the reported entries.',
    keyFindings: ['Logged sleep duration and self-reported stress can be compared over time.'],
    riskSignals: ['The logged values vary across the supplied period.'],
    systemImpacts: [{
      systemId: 'nervous',
      direction: 'mixed',
      magnitude: 2,
      rationale: 'This is a low-magnitude exploratory estimate from the supplied logs.',
    }],
    crossSystemCouplings: ['Sleep and stress entries overlap in the supplied daily records.'],
    systemAdjustmentHints: {
      cardiovascular: 1,
      respiratory: 0,
      muscular: -1,
      skeletal: 0,
      digestive: 2,
      nervous: -2,
    },
    causalLinks: generatedCausalLinks.map(([sourceCategory, pathwayName, targetSystem]) => ({
      sourceFactor: `Logged ${sourceCategory} input`,
      sourceCategory,
      targetSystem,
      direction: 'adaptive',
      strength: 0.4,
      pathwayName,
      physiologicalMechanism: `The ${sourceCategory} entries form an exploratory association in this sample.`,
      observableTendency: `The ${sourceCategory} pattern is not directly measured as a physiological outcome.`,
      confidence: 'high',
    })),
    recommendations: ['Continue logging the relevant inputs to compare patterns over time.'],
  };

  const mapped = mapLivePhysiologyResponse(payload, 'gemini-test-model', 120, entry, []);
  const deterministicLinks = buildDeterministicCausalLinks(entry, 'simulated');

  assert.equal(mapped.agentOutput.mode, 'gemini_live');
  assert.ok(mapped.agentOutput.summary.startsWith(payload.summary));
  assert.deepEqual(mapped.agentOutput.keyFindings, payload.keyFindings);
  assert.deepEqual(mapped.agentOutput.riskSignals, payload.riskSignals);
  assert.deepEqual(mapped.agentOutput.recommendations, [
    `${payload.recommendations[0]} Optional educational idea only; not medical advice.`,
  ]);
  assert.deepEqual(mapped.agentOutput.structuredPayload.crossSystemCouplings, payload.crossSystemCouplings);
  assert.deepEqual(mapped.systemAdjustmentHints, payload.systemAdjustmentHints);
  assert.equal(mapped.causalLinks.length, 6);
  assert.equal(mapped.causalLinks[0].physiologicalMechanism.startsWith(payload.causalLinks[0].physiologicalMechanism), true);
  assert.equal(mapped.causalLinks[0].sourceFactor, deterministicLinks.find((link) => link.sourceCategory === 'sleep')?.sourceFactor);
  assert.ok(mapped.causalLinks.every((link) => link.classification === 'estimated' && link.confidence === 'exploratory'));
  assert.throws(
    () => mapLivePhysiologyResponse(
      { ...payload, summary: 'Poor sleep causes cardiovascular disease.' },
      'gemini-test-model',
      120,
      entry,
      [],
    ),
    /clinical or causal claim/i,
  );
});

test('physiology agent retains deterministic output when Gemini is unavailable', async () => {
  setRuntimeGeminiConfig(null);
  const entry = buildDemoBaselineEntries().at(-1)!;
  const result = await runPhysiologicalAnalysisAgent(entry, []);

  assert.equal(result.agentOutput.mode, 'deterministic_simulation');
  assert.equal(result.causalLinks.length, 6);
  assert.ok(result.causalLinks.every((link) => link.classification === 'simulated'));
  assert.ok(result.agentOutput.summary.length > 30);
  assert.ok(result.agentOutput.keyFindings.length > 0);
  assert.ok(result.agentOutput.recommendations.length > 0);
});

test('reports calculate metrics from the supplied measured entry', async () => {
  const entry = {
    ...buildDemoBaselineEntries()[13],
    id: 'test-measured-entry',
    date: '2099-01-01',
    dataSource: 'measured' as const,
    sleepHours: 5.25,
    waterIntakeMl: 1234,
    exerciseMinutes: 17,
    sedentaryHours: 11,
    stressLevel: 9,
    nutritionQualityScore: 41,
  };
  const report = await generatePersonalizedReport('daily', [entry]);

  assert.equal(report.dataSourcesIncluded[0], 'measured');
  assert.equal(report.lifestyleMetricsSummary.entryCount, 1);
  assert.equal(report.lifestyleMetricsSummary.avgSleepHours, 5.25);
  assert.equal(report.lifestyleMetricsSummary.avgWaterMl, 1234);
  assert.equal(report.lifestyleMetricsSummary.avgExerciseMinutes, 17);
  assert.doesNotMatch(report.title, /clinical|physiological/i);
  assert.ok(report.executiveSummary.includes('1234 ml'));
  assert.ok(report.systemInsights.some((system) => system.systemId === 'nervous' && system.avgVitality < 75));
  assert.ok(report.systemInsights.every((system) => system.narrative.includes('estimated vitality')));
  assert.ok(report.topCausalPatterns.every((pattern) => /not measured/i.test(pattern)));
  assert.ok(report.practicalRecommendations.every((recommendation) => /not measured/i.test(recommendation.biologicalRationale)));
});
