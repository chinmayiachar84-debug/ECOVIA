import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type {
  BodySystemId,
  LifestyleEntry,
  SystemStatusInfo,
} from '../../shared/types.js';
import {
  getGeminiModel,
  getGeminiApiKey,
  isGeminiConfigured,
  setRuntimeGeminiConfig,
  testGeminiConnection,
} from '../agents/geminiClient.js';
import { computeSystemScores, runDigitalTwinPipeline } from '../agents/orchestrator.js';
import { generatePersonalizedReport } from '../agents/reportGenerator.js';
import { runWhatIfSimulation } from '../agents/simulatorEngine.js';
import { repository } from '../db/repository.js';
import { GoogleGenAI } from '@google/genai';

export const apiRouter = Router();

const MealItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  timing: z.enum(['morning', 'midday', 'evening', 'late_night']),
  quality: z.enum(['whole_balanced', 'high_protein', 'high_glycemic', 'ultra_processed', 'light_fasted']),
  estimatedCalories: z.number().min(0).max(4000),
  proteinGrams: z.number().min(0).max(300),
  fiberGrams: z.number().min(0).max(150),
  addedSugarGrams: z.number().min(0).max(250),
});

const CreateLifestyleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meals: z.array(MealItemSchema).max(10),
  nutritionQualityScore: z.number().min(0).max(100),
  waterIntakeMl: z.number().min(0).max(8000),
  caffeineMg: z.number().min(0).max(1200),
  lateEatingHoursBeforeSleep: z.number().min(0).max(12),
  sleepHours: z.number().min(0).max(16),
  sleepQuality: z.number().min(1).max(10),
  bedtimeConsistencyScore: z.number().min(0).max(100),
  exerciseMinutes: z.number().min(0).max(360),
  exerciseType: z.enum(['none', 'walking', 'zone2_cardio', 'hiit', 'strength', 'mobility_yoga']),
  exerciseIntensity: z.enum(['none', 'low', 'moderate', 'vigorous']),
  sedentaryHours: z.number().min(0).max(20),
  stepsEstimated: z.number().min(0).max(60000),
  stressLevel: z.number().min(1).max(10),
  cognitiveLoad: z.number().min(1).max(10),
  moodScore: z.number().min(1).max(10),
  notes: z.string().max(500).optional(),
});

const WhatIfSchema = z.object({
  horizonDays: z.union([z.literal(7), z.literal(14), z.literal(30)]),
  sleepHours: z.number().min(3).max(11),
  waterIntakeMl: z.number().min(500).max(5000),
  nutritionQualityScore: z.number().min(20).max(100),
  exerciseMinutes: z.number().min(0).max(180),
  sedentaryHours: z.number().min(1).max(16),
  stressLevel: z.number().min(1).max(10),
  caffeineMg: z.number().min(0).max(700),
});

const ReportGenerateSchema = z.object({
  period: z.enum(['daily', 'weekly']),
});

const GeminiConfigSchema = z.object({
  apiKey: z.string().max(300).nullable(),
  model: z.string().max(80).optional(),
});

const ZERO_HINTS: Record<BodySystemId, number> = {
  cardiovascular: 0,
  respiratory: 0,
  muscular: 0,
  skeletal: 0,
  digestive: 0,
  nervous: 0,
};


const FoodScanSchema = z.object({
  imageBase64: z.string().min(100).max(7_000_000),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

apiRouter.post('/food/scan', async (req, res) => {
  const parsed = FoodScanSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Please capture a clear food photo and try again.' }); return; }
  if (!isGeminiConfigured()) { res.status(503).json({ error: 'Food scanning needs a Gemini API key. Add it in Settings to enable image analysis.' }); return; }
  try {
    const ai = new GoogleGenAI({ apiKey: getGeminiApiKey() || '' });
    const model = getGeminiModel();
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [
        { inlineData: { mimeType: parsed.data.mimeType, data: parsed.data.imageBase64 } },
        { text: 'Identify the visible food and estimate one typical serving. Return ONLY valid JSON with keys foodName (string), serving (string), caloriesKcal (number), nutrients (array of objects with name, amount, unit), and note (string). Include protein, carbohydrates, fat, fiber and notable micronutrients when reasonably estimable. If food or portion is unclear, say so in note and use cautious estimates. Do not claim exact laboratory values.' }
      ] }],
      config: { responseMimeType: 'application/json', temperature: 0.2 },
    });
    const raw = response.text?.trim() || '';
    const data = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
    res.json(data);
  } catch (err) { res.status(502).json({ error: `Food scan could not be completed: ${(err as Error).message}` }); }
});

apiRouter.get('/health', async (_req, res) => {
  try {
    const entries = await repository.listLifestyleEntries(100);
    const demoCount = entries.filter((e) => e.dataSource === 'demo_baseline').length;
    const status: SystemStatusInfo = {
      status: 'online',
      databaseDriver: repository.getDriver(),
      geminiConfigured: isGeminiConfigured(),
      geminiModel: getGeminiModel(),
      totalEntries: entries.length,
      demoEntriesCount: demoCount,
      userEntriesCount: entries.length - demoCount,
      latestEntryDate: entries[0]?.date ?? null,
    };
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.get('/gemini/health', async (_req, res) => {
  const check = await testGeminiConnection();
  res.status(check.ok ? 200 : 503).json({
    ok: check.ok,
    configured: isGeminiConfigured(),
    model: check.model,
    latencyMs: check.latencyMs,
    message: check.message,
  });
});

apiRouter.get('/lifestyle', async (_req, res) => {
  try {
    const entries = await repository.listLifestyleEntries(60);
    // Deduplicate by date for trend charts, preferring user-logged ('measured') over demo baseline
    const byDate = new Map<string, LifestyleEntry>();
    for (const entry of entries) {
      const existing = byDate.get(entry.date);
      if (!existing || (entry.dataSource === 'measured' && existing.dataSource !== 'measured')) {
        byDate.set(entry.date, entry);
      }
    }
    const orderedAsc = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
    const trends = orderedAsc.map((entry) => {
      const systems = computeSystemScores(
        entry,
        ZERO_HINTS,
        entry.dataSource === 'demo_baseline' ? 'simulated' : 'estimated',
      );
      const coherence = Math.round(
        Object.values(systems).reduce((s, sys) => s + sys.vitalityIndex, 0) / 6,
      );
      return {
        date: entry.date,
        dataSource: entry.dataSource,
        sleepHours: entry.sleepHours,
        waterIntakeMl: entry.waterIntakeMl,
        exerciseMinutes: entry.exerciseMinutes,
        sedentaryHours: entry.sedentaryHours,
        stressLevel: entry.stressLevel,
        nutritionQualityScore: entry.nutritionQualityScore,
        coherence,
        cardiovascular: systems.cardiovascular.vitalityIndex,
        respiratory: systems.respiratory.vitalityIndex,
        muscular: systems.muscular.vitalityIndex,
        skeletal: systems.skeletal.vitalityIndex,
        digestive: systems.digestive.vitalityIndex,
        nervous: systems.nervous.vitalityIndex,
      };
    });

    res.json({ entries, trends });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.post('/lifestyle', async (req, res) => {
  const parsed = CreateLifestyleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid lifestyle payload', details: parsed.error.flatten() });
    return;
  }

  try {
    const input = parsed.data;
    const entry: LifestyleEntry = {
      ...input,
      id: `user-${input.date}-${crypto.randomUUID().slice(0, 6)}`,
      createdAt: new Date().toISOString(),
      dataSource: 'measured',
    };

    await repository.upsertLifestyleEntry(entry);
    const history = await repository.listLifestyleEntries(30);
    const analysis = await runDigitalTwinPipeline(entry, history);
    await repository.saveTwinAnalysis(analysis);

    res.status(201).json({ entry, analysis });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.delete('/lifestyle/:id', async (req, res) => {
  try {
    const deleted = await repository.deleteLifestyleEntry(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Entry not found' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.post('/lifestyle/reset-demo', async (_req, res) => {
  try {
    await repository.resetDemoData();
    const entries = await repository.listLifestyleEntries(30);
    const latest = entries[0];
    const analysis = await runDigitalTwinPipeline(latest, entries);
    await repository.saveTwinAnalysis(analysis);
    res.json({ ok: true, latestEntry: latest, analysis });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.get('/twin/latest', async (_req, res) => {
  try {
    const entries = await repository.listLifestyleEntries(30);
    if (entries.length === 0) {
      res.status(404).json({ error: 'No lifestyle entries available' });
      return;
    }
    const latest = entries[0];
    let analysis = await repository.getLatestAnalysisForEntry(latest.id);
    if (!analysis || (isGeminiConfigured() && analysis.executionMode !== 'gemini_live')) {
      analysis = await runDigitalTwinPipeline(latest, entries);
      await repository.saveTwinAnalysis(analysis);
    }
    res.json({ entry: latest, analysis });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.post('/twin/analyze/:entryId', async (req, res) => {
  try {
    const entry = await repository.getLifestyleEntryById(req.params.entryId);
    if (!entry) {
      res.status(404).json({ error: 'Lifestyle entry not found' });
      return;
    }
    const history = await repository.listLifestyleEntries(30);
    const analysis = await runDigitalTwinPipeline(entry, history);
    await repository.saveTwinAnalysis(analysis);
    res.json({ entry, analysis });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.get('/simulations', async (_req, res) => {
  try {
    const simulations = await repository.listSimulations(10);
    res.json({ simulations });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.post('/simulate', async (req, res) => {
  const parsed = WhatIfSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid simulation parameters', details: parsed.error.flatten() });
    return;
  }

  try {
    const entries = await repository.listLifestyleEntries(10);
    if (entries.length === 0) {
      res.status(400).json({ error: 'No baseline lifestyle entry found' });
      return;
    }
    const result = await runWhatIfSimulation(entries[0], parsed.data);
    await repository.saveSimulation(result);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.get('/reports', async (_req, res) => {
  try {
    const reports = await repository.listReports(15);
    res.json({ reports });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.post('/reports/generate', async (req, res) => {
  const parsed = ReportGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid report request' });
    return;
  }

  try {
    const entries = await repository.listLifestyleEntries(30);
    const report = await generatePersonalizedReport(parsed.data.period, entries);
    await repository.saveReport(report);
    res.status(201).json(report);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

apiRouter.post('/settings/gemini', async (req, res) => {
  const parsed = GeminiConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid configuration payload' });
    return;
  }
  setRuntimeGeminiConfig(parsed.data.apiKey, parsed.data.model);
  const check = parsed.data.apiKey ? await testGeminiConnection() : null;
  res.json({
    geminiConfigured: isGeminiConfigured(),
    geminiModel: getGeminiModel(),
    verified: check?.ok ?? false,
    verificationMessage: check?.message ?? 'Runtime Gemini key cleared. Deterministic simulation mode active.',
  });
});

apiRouter.post('/settings/gemini/test', async (_req, res) => {
  const check = await testGeminiConnection();
  res.json(check);
});
