import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { PersonalizedReport } from '../shared/types.js';
import { exportReportToPdf } from '../src/components/reports/pdfExporter.js';

test('PDF export writes a valid PDF without touching project files', () => {
  const originalDirectory = process.cwd();
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'bodyverse-pdf-test-'));
  const filename = 'BODYVERSE_AI_daily_2099-01-01.pdf';
  const filePath = path.join(tempDirectory, filename);
  const report: PersonalizedReport = {
    id: 'pdf-test-report',
    period: 'daily',
    startDate: '2099-01-01',
    endDate: '2099-01-01',
    generatedAt: '2099-01-01T12:00:00.000Z',
    mode: 'deterministic_simulation',
    dataSourcesIncluded: ['measured'],
    title: 'PDF Export Test',
    executiveSummary: 'A generated report summary.',
    lifestyleMetricsSummary: {
      avgSleepHours: 7,
      avgWaterMl: 2000,
      avgExerciseMinutes: 30,
      avgSedentaryHours: 7,
      avgStressLevel: 4,
      avgNutritionQuality: 80,
      entryCount: 1,
    },
    systemInsights: [],
    topCausalPatterns: [],
    practicalRecommendations: [],
    disclaimer: 'Educational only; no diagnosis.',
  };

  try {
    process.chdir(tempDirectory);
    exportReportToPdf(report);
    assert.ok(fs.existsSync(filePath), 'PDF export should create a file.');
    assert.equal(fs.readFileSync(filePath).subarray(0, 5).toString(), '%PDF-');
    assert.ok(fs.statSync(filePath).size > 500);
  } finally {
    process.chdir(originalDirectory);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    fs.rmdirSync(tempDirectory);
  }
});
