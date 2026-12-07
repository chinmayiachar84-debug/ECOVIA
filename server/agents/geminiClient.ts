import { GoogleGenAI, type Schema } from '@google/genai';

let runtimeGeminiApiKey: string | null | undefined;
let runtimeGeminiModel: string | null = null;
let initializedClient: GoogleGenAI | null = null;
let initializedClientKey: string | null = null;

export function setRuntimeGeminiConfig(apiKey: string | null, model?: string): void {
  runtimeGeminiApiKey = apiKey?.trim() ? apiKey.trim() : null;
  if (model?.trim()) {
    runtimeGeminiModel = model.trim();
  }
  initializedClient = null;
  initializedClientKey = null;
}

export function getGeminiApiKey(): string | null {
  if (runtimeGeminiApiKey !== undefined) {
    return runtimeGeminiApiKey;
  }
  return process.env.GEMINI_API_KEY?.trim() || null;
}

export function getGeminiModel(): string {
  return runtimeGeminiModel || process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

export function initializeGeminiClient(): { configured: boolean; model: string } {
  const apiKey = getGeminiApiKey();
  const model = getGeminiModel();
  if (!apiKey) {
    initializedClient = null;
    initializedClientKey = null;
    return { configured: false, model };
  }

  if (!initializedClient || initializedClientKey !== apiKey) {
    initializedClient = new GoogleGenAI({ apiKey });
    initializedClientKey = apiKey;
  }
  return { configured: true, model };
}

function getInitializedClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  if (!initializedClient || initializedClientKey !== apiKey) {
    initializedClient = new GoogleGenAI({ apiKey });
    initializedClientKey = apiKey;
  }
  return initializedClient;
}

/**
 * Invokes Gemini with strict JSON output mode and parses the typed response.
 */
export async function generateStructuredJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
  responseSchema?: Schema;
}): Promise<{ data: T; model: string; latencyMs: number }> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const model = getGeminiModel();
  const ai = getInitializedClient();
  const start = Date.now();

  const response = await ai.models.generateContent({
    model,
    contents: params.userPrompt,
    config: {
      systemInstruction: `${params.systemInstruction}

BODYVERSE DATA AND SCIENCE GUARDRAILS:
- Distinguish self-reported lifestyle inputs, rule-based estimates, and hypothetical simulations. None are clinical measurements.
- Use only the supplied inputs and computed outputs. Do not invent symptoms, trends, biomarkers, mechanisms, or intervention effects.
- Describe physiology only as cautious general context or possible association; do not claim individual cause and effect.
- State when an internal function or outcome was not measured. Never diagnose, prescribe, or imply medical advice.`,
      temperature: params.temperature ?? 0.3,
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
    },
  });

  const latencyMs = Date.now() - start;
  const rawText = response.text?.trim() ?? '';
  if (!rawText) {
    throw new Error('Empty response from Gemini API.');
  }

  // Strip optional markdown fences if any model includes them
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned) as T;

  return { data: parsed, model, latencyMs };
}

export async function testGeminiConnection(): Promise<{
  ok: boolean;
  model: string;
  latencyMs?: number;
  message: string;
}> {
  if (!isGeminiConfigured()) {
    return {
      ok: false,
      model: getGeminiModel(),
      message: 'No GEMINI_API_KEY configured. Running deterministic physiological simulation.',
    };
  }
  try {
    const res = await generateStructuredJson<{ ok: boolean; status: string }>({
      systemInstruction: 'Return JSON {"ok": true, "status": "ready"}.',
      userPrompt: 'Connectivity ping for BODYVERSE AI.',
      temperature: 0,
    });
    return {
      ok: res.data?.ok === true && res.data?.status === 'ready',
      model: res.model,
      latencyMs: res.latencyMs,
      message:
        res.data?.ok === true && res.data?.status === 'ready'
          ? `Verified live Gemini connection (${res.model}) in ${res.latencyMs}ms.`
          : `Gemini responded, but did not satisfy the connectivity check (${res.model}).`,
    };
  } catch (err) {
    return {
      ok: false,
      model: getGeminiModel(),
      message: `Gemini verification failed: ${(err as Error).message}`,
    };
  }
}
