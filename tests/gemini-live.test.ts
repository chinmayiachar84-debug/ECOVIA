import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateStructuredJson,
  getGeminiApiKey,
  getGeminiModel,
  isGeminiConfigured,
  setRuntimeGeminiConfig,
  testGeminiConnection,
} from '../server/agents/geminiClient.js';
import { buildDemoBaselineEntries } from '../server/db/seed.js';
import { runDigitalTwinPipeline } from '../server/agents/orchestrator.js';

const projectEnvPath = path.resolve(process.cwd(), '.env');
const serverEnvPath = path.resolve(process.cwd(), 'server/.env');

if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
}
if (!process.env.GEMINI_API_KEY?.trim() && fs.existsSync(projectEnvPath)) {
  dotenv.config({ path: projectEnvPath });
}

test('Gemini live connectivity returns genuine structured JSON', async () => {
  const configuredKey = getGeminiApiKey();
  assert.equal(
    isGeminiConfigured(),
    true,
    'GEMINI_API_KEY is missing or blank. Set it in server/.env or the project-root .env, then restart and rerun this test.',
  );

  const healthCheck = await testGeminiConnection();
  assert.equal(healthCheck.ok, true, healthCheck.message);

  const result = await generateStructuredJson<{ ok: boolean; status: string }>({
    systemInstruction: 'Return only valid JSON with exactly these keys: ok and status.',
    userPrompt: 'Verify live Gemini connectivity. Return ok=true and status="ready".',
    temperature: 0,
  });

  assert.equal(result.model, getGeminiModel());
  assert.equal(result.data.ok, true);
  assert.equal(result.data.status, 'ready');
  assert.ok(result.latencyMs >= 0);

  const history = buildDemoBaselineEntries();
  const analysis = await runDigitalTwinPipeline(history[history.length - 1], history);
  assert.equal(analysis.agentOutputs.length, 6);
  assert.ok(
    analysis.agentOutputs.every((agent) => agent.mode === 'gemini_live'),
    `Expected all six agents to use Gemini live; got ${analysis.agentOutputs.map((agent) => `${agent.agentId}:${agent.mode}`).join(', ')}`,
  );
  assert.equal(new Set(analysis.agentOutputs.map((agent) => agent.agentId)).size, 6);
  assert.ok(analysis.agentOutputs.every((agent) => agent.summary.length > 20));
  assert.equal(new Set(analysis.agentOutputs.map((agent) => agent.summary)).size, 6);
  assert.ok(analysis.agentOutputs.every((agent) => agent.keyFindings.length > 0));

  const physiologyOutput = analysis.agentOutputs.find(
    (agent) => agent.agentId === 'physiological_analysis',
  );
  assert.ok(physiologyOutput);
  assert.ok(!physiologyOutput.summary.startsWith('This stage combined the specialist summaries'));
  assert.ok(physiologyOutput.recommendations.length > 0);
  assert.ok(
    Array.isArray(physiologyOutput.structuredPayload.crossSystemCouplings) &&
      physiologyOutput.structuredPayload.crossSystemCouplings.length > 0,
  );
  assert.ok(
    analysis.causalLinks.every(
      (link) => link.classification === 'estimated' && link.confidence === 'exploratory',
    ),
  );

  setRuntimeGeminiConfig(null);
  assert.equal(isGeminiConfigured(), false, 'Explicitly clearing the runtime key must not reactivate the .env key.');
  if (configuredKey) setRuntimeGeminiConfig(configuredKey);
});
