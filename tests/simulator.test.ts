import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDemoBaselineEntries } from '../server/db/seed.js';
import { runWhatIfSimulation } from '../server/agents/simulatorEngine.js';

process.env.GEMINI_API_KEY = '';

test('What-If projections are repeatable and vary when scenario inputs change', async () => {
  const baseline = buildDemoBaselineEntries()[13];
  const scenario = {
    horizonDays: 14 as const,
    sleepHours: 8.1,
    waterIntakeMl: 2800,
    nutritionQualityScore: 88,
    exerciseMinutes: 45,
    sedentaryHours: 6,
    stressLevel: 3,
    caffeineMg: 120,
  };

  const first = await runWhatIfSimulation(baseline, scenario);
  const second = await runWhatIfSimulation(baseline, scenario);
  assert.equal(first.mode, 'deterministic_simulation');
  assert.equal(first.baselineCoherence, second.baselineCoherence);
  assert.equal(first.projectedCoherence, second.projectedCoherence);
  assert.equal(first.coherenceDelta, second.coherenceDelta);
  assert.deepEqual(first.systemDeltas, second.systemDeltas);
  assert.deepEqual(first.trajectory, second.trajectory);
  assert.equal(first.trajectory.length, scenario.horizonDays + 1);
  assert.equal(first.trajectory[0].simulatedCoherence, first.baselineCoherence);
  assert.equal(first.trajectory.at(-1)?.simulatedCoherence, first.projectedCoherence);

  const adverseScenario = {
    ...scenario,
    sleepHours: 4.5,
    waterIntakeMl: 800,
    nutritionQualityScore: 25,
    exerciseMinutes: 0,
    sedentaryHours: 15,
    stressLevel: 10,
    caffeineMg: 650,
  };
  const changed = await runWhatIfSimulation(baseline, adverseScenario);
  assert.notEqual(changed.projectedCoherence, first.projectedCoherence);
  assert.notDeepEqual(changed.systemDeltas, first.systemDeltas);
});
