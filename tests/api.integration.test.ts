import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const projectRoot = process.cwd();
const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'bodyverse-api-test-'));
const databasePath = path.join(tempDirectory, 'integration.sqlite');

async function findAvailablePort(): Promise<number> {
  const server = net.createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const port = address.port;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return port;
}

let serverProcess: ChildProcess | null = null;
let baseUrl = '';
let startupOutput = '';

async function startBackend(): Promise<void> {
  const port = await findAvailablePort();
  baseUrl = `http://127.0.0.1:${port}`;
  startupOutput = '';
  serverProcess = spawn(
    process.execPath,
    ['--import', 'tsx', 'server/index.ts'],
    {
      cwd: projectRoot,
      env: {
        ...process.env,
        PORT: String(port),
        NODE_ENV: 'test',
        DATABASE_URL: '',
        GEMINI_API_KEY: '',
        SQLITE_PATH: databasePath,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  serverProcess.stdout?.on('data', (chunk: Buffer) => {
    startupOutput += chunk.toString();
  });
  serverProcess.stderr?.on('data', (chunk: Buffer) => {
    startupOutput += chunk.toString();
  });

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`Test backend exited before readiness:\n${startupOutput}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(`Test backend did not become ready:\n${startupOutput}`);
}

async function stopBackend(): Promise<void> {
  if (!serverProcess || serverProcess.exitCode !== null) {
    serverProcess = null;
    return;
  }
  const runningProcess = serverProcess;
  await new Promise<void>((resolve) => {
    runningProcess.once('exit', () => resolve());
    runningProcess.kill();
  });
  serverProcess = null;
}

async function request(
  route: string,
  method = 'GET',
  body?: unknown,
): Promise<{ status: number; body: any }> {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

test('all API routes, persistence across restart, and demo reset preserve user data', async (t) => {
  t.after(async () => {
    await stopBackend();
    await fs.rm(tempDirectory, { recursive: true, force: true });
  });

  await startBackend();

  const health = await request('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.databaseDriver, 'sqlite_local');
  assert.equal(health.body.demoEntriesCount, 14);
  assert.equal(health.body.userEntriesCount, 0);

  const liveHealth = await request('/api/gemini/health');
  assert.equal(liveHealth.status, 503);
  assert.equal(liveHealth.body.ok, false);
  assert.equal(liveHealth.body.configured, false);
  assert.equal(JSON.stringify(liveHealth.body).includes('AIza'), false);

  const initialHistory = await request('/api/lifestyle');
  assert.equal(initialHistory.status, 200);
  assert.equal(initialHistory.body.entries.length, 14);
  assert.equal(initialHistory.body.trends.length, 14);

  const invalidEntry = await request('/api/lifestyle', 'POST', {});
  assert.equal(invalidEntry.status, 400);

  const input = {
    date: '2099-01-01',
    meals: [{
      id: 'api-meal-1',
      label: 'Test balanced meal',
      timing: 'midday',
      quality: 'whole_balanced',
      estimatedCalories: 550,
      proteinGrams: 32,
      fiberGrams: 9,
      addedSugarGrams: 4,
    }],
    nutritionQualityScore: 82,
    waterIntakeMl: 2400,
    caffeineMg: 100,
    lateEatingHoursBeforeSleep: 3,
    sleepHours: 7.5,
    sleepQuality: 8,
    bedtimeConsistencyScore: 80,
    exerciseMinutes: 40,
    exerciseType: 'zone2_cardio',
    exerciseIntensity: 'moderate',
    sedentaryHours: 7,
    stepsEstimated: 8500,
    stressLevel: 4,
    cognitiveLoad: 5,
    moodScore: 7,
    notes: 'API integration test',
  };
  const created = await request('/api/lifestyle', 'POST', input);
  assert.equal(created.status, 201);
  assert.equal(created.body.entry.dataSource, 'measured');
  assert.equal(created.body.entry.sleepHours, input.sleepHours);
  assert.equal(created.body.analysis.agentOutputs.length, 6);
  assert.equal(created.body.analysis.executionMode, 'deterministic_simulation');
  const entryId = created.body.entry.id as string;

  const latest = await request('/api/twin/latest');
  assert.equal(latest.status, 200);
  assert.equal(latest.body.entry.id, entryId);
  assert.equal(latest.body.analysis.systems.nervous.systemId, 'nervous');

  const reanalyzed = await request(`/api/twin/analyze/${encodeURIComponent(entryId)}`, 'POST', {});
  assert.equal(reanalyzed.status, 200);
  assert.equal(reanalyzed.body.entry.id, entryId);
  assert.equal((await request('/api/twin/analyze/not-found', 'POST', {})).status, 404);

  const invalidSimulation = await request('/api/simulate', 'POST', {});
  assert.equal(invalidSimulation.status, 400);
  const scenario = {
    horizonDays: 14,
    sleepHours: 8,
    waterIntakeMl: 2800,
    nutritionQualityScore: 88,
    exerciseMinutes: 45,
    sedentaryHours: 6,
    stressLevel: 3,
    caffeineMg: 120,
  };
  const simulation1 = await request('/api/simulate', 'POST', scenario);
  const simulation2 = await request('/api/simulate', 'POST', scenario);
  assert.equal(simulation1.status, 200);
  assert.equal(simulation1.body.mode, 'deterministic_simulation');
  assert.equal(simulation1.body.projectedCoherence, simulation2.body.projectedCoherence);
  assert.deepEqual(simulation1.body.trajectory, simulation2.body.trajectory);
  assert.equal((await request('/api/simulations')).body.simulations.length, 2);

  assert.equal((await request('/api/reports/generate', 'POST', {})).status, 400);
  const dailyReport = await request('/api/reports/generate', 'POST', { period: 'daily' });
  const weeklyReport = await request('/api/reports/generate', 'POST', { period: 'weekly' });
  assert.equal(dailyReport.status, 201);
  assert.equal(dailyReport.body.dataSourcesIncluded[0], 'measured');
  assert.equal(dailyReport.body.lifestyleMetricsSummary.avgSleepHours, input.sleepHours);
  assert.equal(weeklyReport.status, 201);
  assert.equal((await request('/api/reports')).body.reports.length, 2);

  assert.equal((await request('/api/lifestyle/not-found', 'DELETE')).status, 404);
  const invalidSettings = await request('/api/settings/gemini', 'POST', {});
  assert.equal(invalidSettings.status, 400);
  const clearSettings = await request('/api/settings/gemini', 'POST', { apiKey: null });
  assert.equal(clearSettings.status, 200);
  assert.equal(clearSettings.body.geminiConfigured, false);
  const testSettings = await request('/api/settings/gemini/test', 'POST', {});
  assert.equal(testSettings.status, 200);
  assert.equal(testSettings.body.ok, false);

  await stopBackend();
  await startBackend();
  const afterRestart = await request('/api/lifestyle');
  assert.ok(afterRestart.body.entries.some((entry: { id: string }) => entry.id === entryId));
  assert.equal((await request('/api/reports')).body.reports.length, 2);
  assert.equal((await request('/api/simulations')).body.simulations.length, 2);

  const reset = await request('/api/lifestyle/reset-demo', 'POST', {});
  assert.equal(reset.status, 200);
  assert.equal(reset.body.ok, true);
  const afterReset = await request('/api/lifestyle');
  assert.ok(afterReset.body.entries.some((entry: { id: string }) => entry.id === entryId));
  assert.equal(afterReset.body.entries.filter((entry: { dataSource: string }) => entry.dataSource === 'demo_baseline').length, 14);

  assert.equal((await request(`/api/lifestyle/${encodeURIComponent(entryId)}`, 'DELETE')).status, 200);
  assert.equal((await request(`/api/lifestyle/${encodeURIComponent(entryId)}`, 'DELETE')).status, 404);
  const finalHealth = await request('/api/health');
  assert.equal(finalHealth.body.userEntriesCount, 0);
});
