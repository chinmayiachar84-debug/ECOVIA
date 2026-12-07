import type {
  CreateLifestyleEntryInput,
  DataClassification,
  DigitalTwinAnalysis,
  LifestyleEntry,
  PersonalizedReport,
  SystemStatusInfo,
  WhatIfScenarioInput,
  WhatIfSimulationResult,
} from '@shared/types';

export interface LifestyleTrendPoint {
  date: string;
  dataSource: DataClassification;
  sleepHours: number;
  waterIntakeMl: number;
  exerciseMinutes: number;
  sedentaryHours: number;
  stressLevel: number;
  nutritionQualityScore: number;
  coherence: number;
  cardiovascular: number;
  respiratory: number;
  muscular: number;
  skeletal: number;
  digestive: number;
  nervous: number;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error((errBody as { error?: string }).error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export interface FoodScanResult { foodName: string; serving: string; caloriesKcal: number; nutrients: { name: string; amount: number; unit: string }[]; note: string; }

export const apiClient = {
  scanFood(imageBase64: string, mimeType: 'image/jpeg' | 'image/png' | 'image/webp'): Promise<FoodScanResult> {
    return requestJson('/api/food/scan', { method: 'POST', body: JSON.stringify({ imageBase64, mimeType }) });
  },
  getHealth(): Promise<SystemStatusInfo> {
    return requestJson('/api/health');
  },

  getLifestyleHistory(): Promise<{ entries: LifestyleEntry[]; trends: LifestyleTrendPoint[] }> {
    return requestJson('/api/lifestyle');
  },

  createLifestyleEntry(
    payload: CreateLifestyleEntryInput,
  ): Promise<{ entry: LifestyleEntry; analysis: DigitalTwinAnalysis }> {
    return requestJson('/api/lifestyle', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteLifestyleEntry(id: string): Promise<{ deleted: boolean }> {
    return requestJson(`/api/lifestyle/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  resetDemoData(): Promise<{ ok: boolean; latestEntry: LifestyleEntry; analysis: DigitalTwinAnalysis }> {
    return requestJson('/api/lifestyle/reset-demo', { method: 'POST' });
  },

  getLatestTwin(): Promise<{ entry: LifestyleEntry; analysis: DigitalTwinAnalysis }> {
    return requestJson('/api/twin/latest');
  },

  analyzeEntry(entryId: string): Promise<{ entry: LifestyleEntry; analysis: DigitalTwinAnalysis }> {
    return requestJson(`/api/twin/analyze/${encodeURIComponent(entryId)}`, { method: 'POST' });
  },

  listSimulations(): Promise<{ simulations: WhatIfSimulationResult[] }> {
    return requestJson('/api/simulations');
  },

  runSimulation(scenario: WhatIfScenarioInput): Promise<WhatIfSimulationResult> {
    return requestJson('/api/simulate', {
      method: 'POST',
      body: JSON.stringify(scenario),
    });
  },

  listReports(): Promise<{ reports: PersonalizedReport[] }> {
    return requestJson('/api/reports');
  },

  generateReport(period: 'daily' | 'weekly'): Promise<PersonalizedReport> {
    return requestJson('/api/reports/generate', {
      method: 'POST',
      body: JSON.stringify({ period }),
    });
  },

  saveGeminiSettings(
    apiKey: string | null,
    model?: string,
  ): Promise<{
    geminiConfigured: boolean;
    geminiModel: string;
    verified: boolean;
    verificationMessage: string;
  }> {
    return requestJson('/api/settings/gemini', {
      method: 'POST',
      body: JSON.stringify({ apiKey, model }),
    });
  },

  testGeminiConnection(): Promise<{
    ok: boolean;
    model: string;
    latencyMs?: number;
    message: string;
  }> {
    return requestJson('/api/settings/gemini/test', {
      method: 'POST',
    });
  },
};
