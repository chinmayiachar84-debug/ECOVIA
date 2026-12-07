import crypto from 'node:crypto';
import type {
  BodySystemId,
  DataClassification,
  LifestyleEntry,
  PersonalizedReport,
} from '../../shared/types.js';
import { generateStructuredJson, isGeminiConfigured } from './geminiClient.js';
import { computeSystemScores } from './orchestrator.js';

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

const ZERO_HINTS: Record<BodySystemId, number> = {
  cardiovascular: 0,
  respiratory: 0,
  muscular: 0,
  skeletal: 0,
  digestive: 0,
  nervous: 0,
};

const SYSTEM_NAMES: Record<BodySystemId, string> = {
  cardiovascular: 'Cardiovascular System',
  respiratory: 'Respiratory System',
  muscular: 'Muscular System',
  skeletal: 'Skeletal System',
  digestive: 'Digestive System',
  nervous: 'Nervous System',
};

export async function generatePersonalizedReport(
  period: 'daily' | 'weekly',
  entries: LifestyleEntry[],
): Promise<PersonalizedReport> {
  // Deduplicate by calendar date, preferring user-logged ('measured') entries over demo_baseline
  const byDate = new Map<string, LifestyleEntry>();
  for (const entry of entries) {
    const existing = byDate.get(entry.date);
    if (!existing || (entry.dataSource === 'measured' && existing.dataSource !== 'measured')) {
      byDate.set(entry.date, entry);
    }
  }
  const deduplicatedDesc = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));

  const slice = period === 'daily' ? deduplicatedDesc.slice(0, 1) : deduplicatedDesc.slice(0, 7);
  if (slice.length === 0) {
    throw new Error('At least one lifestyle entry is required to generate a report.');
  }

  const orderedAsc = [...slice].sort((a, b) => a.date.localeCompare(b.date));
  const startDate = orderedAsc[0].date;
  const endDate = orderedAsc[orderedAsc.length - 1].date;
  const dataSourcesIncluded = Array.from(new Set(slice.map((e) => e.dataSource))) as DataClassification[];

  const metricsSummary = {
    avgSleepHours: Number(avg(slice.map((e) => e.sleepHours)).toFixed(2)),
    avgWaterMl: Math.round(avg(slice.map((e) => e.waterIntakeMl))),
    avgExerciseMinutes: Math.round(avg(slice.map((e) => e.exerciseMinutes))),
    avgSedentaryHours: Number(avg(slice.map((e) => e.sedentaryHours)).toFixed(1)),
    avgStressLevel: Number(avg(slice.map((e) => e.stressLevel)).toFixed(1)),
    avgNutritionQuality: Math.round(avg(slice.map((e) => e.nutritionQualityScore))),
    entryCount: slice.length,
  };

  const perDaySystems = orderedAsc.map((e) => computeSystemScores(e, ZERO_HINTS, 'estimated'));
  const systemIds: BodySystemId[] = [
    'cardiovascular',
    'respiratory',
    'muscular',
    'skeletal',
    'digestive',
    'nervous',
  ];

  const computedSystemStats = systemIds.map((id) => {
    const scores = perDaySystems.map((s) => s[id].vitalityIndex);
    const avgVitality = Math.round(avg(scores));
    const first = scores[0];
    const last = scores[scores.length - 1];
    const trendDirection: 'improving' | 'stable' | 'strained' =
      scores.length > 1
        ? last - first >= 4
          ? 'improving'
          : last - first <= -4 || avgVitality < 65
            ? 'strained'
            : 'stable'
        : avgVitality >= 75
          ? 'improving'
          : avgVitality < 65
            ? 'strained'
            : 'stable';

    return {
      systemId: id,
      systemName: SYSTEM_NAMES[id],
      avgVitality,
      trendDirection,
      narrative: `${SYSTEM_NAMES[id]} averaged ${avgVitality}/100 estimated vitality (${trendDirection}) across this ${period} window.`,
    };
  });

  let mode: PersonalizedReport['mode'] = 'deterministic_simulation';
  const title =
    period === 'daily'
      ? `BODYVERSE AI Daily Lifestyle Log Summary — ${endDate}`
      : `BODYVERSE AI Weekly Lifestyle Log Summary (${startDate} to ${endDate})`;
  let executiveSummary = '';
  let topCausalPatterns: string[] = [
    `Sleep Log Pattern: Average logged sleep was ${metricsSummary.avgSleepHours}h; sleep stages and recovery were not measured.`,
    `Movement Log Pattern: Average logged exercise was ${metricsSummary.avgExerciseMinutes} min with ${metricsSummary.avgSedentaryHours}h sitting; physical effects were not measured.`,
    `Fluid-Intake Pattern: Average logged water intake was ${metricsSummary.avgWaterMl} ml; hydration status was not measured.`,
  ];
  let practicalRecommendations: PersonalizedReport['practicalRecommendations'] = [
    {
      priority: metricsSummary.avgSleepHours < 7.2 ? 'high' : 'maintenance',
      habitArea: 'Sleep & Circadian Timing',
      action: 'Continue logging sleep duration and timing if you want to compare patterns over time.',
      biologicalRationale: 'This is a habit-tracking suggestion; sleep stages and recovery were not measured.',
    },
    {
      priority: metricsSummary.avgWaterMl < 2200 ? 'high' : 'medium',
      habitArea: 'Hydration & Nutrition',
      action: 'Continue logging fluid and meal estimates if you want to compare patterns over time.',
      biologicalRationale: 'This is a habit-tracking suggestion; hydration status and glucose were not measured.',
    },
    {
      priority: metricsSummary.avgSedentaryHours >= 8 ? 'high' : 'medium',
      habitArea: 'Movement & Sedentary Time',
      action: 'If comfortable, consider brief movement breaks during long sitting periods.',
      biologicalRationale: 'This is an optional habit idea; circulation and musculoskeletal effects were not measured.',
    },
  ];

  if (isGeminiConfigured()) {
    try {
      const res = await generateStructuredJson<{
        executiveSummary: string;
      }>({
        systemInstruction: `You are the Lifestyle Data Summary Writer for BODYVERSE AI.
Generate a structured ${period} personal lifestyle-to-biology report.
Summarize only the supplied record counts, averages, and estimated scores. Do not infer internal physiological values, disease, causes, or biological outcomes. Do not include raw user notes. Do not provide biological rationales or individualized medical guidance. State that score estimates are unvalidated and internal physiology was not measured.
Return JSON with exactly one key: executiveSummary.`,
        userPrompt: `Period: ${period} (${startDate} to ${endDate}, ${slice.length} entries, sources: ${dataSourcesIncluded.join(', ')}).
Averages: ${JSON.stringify(metricsSummary)}.
System Averages: ${JSON.stringify(computedSystemStats)}.`,
        temperature: 0.3,
      });

      mode = 'gemini_live';
      executiveSummary = res.data.executiveSummary;
    } catch (err) {
      console.warn('[ReportGenerator] Gemini failed, using deterministic report builder:', err);
    }
  }

  if (!executiveSummary) {
    executiveSummary = `Across ${slice.length} logged ${slice.length === 1 ? 'day' : 'days'} (${startDate} to ${endDate}), averages were ${metricsSummary.avgSleepHours}h self-reported sleep, ${metricsSummary.avgWaterMl} ml logged fluid intake, ${metricsSummary.avgExerciseMinutes} min logged exercise, ${metricsSummary.avgSedentaryHours}h reported sedentary time, and ${metricsSummary.avgStressLevel}/10 self-reported stress. The system scores are unvalidated rule-based estimates, not measurements of internal physiology.`;
  }

  return {
    id: crypto.randomUUID(),
    period,
    startDate,
    endDate,
    generatedAt: new Date().toISOString(),
    mode,
    dataSourcesIncluded,
    title,
    executiveSummary,
    lifestyleMetricsSummary: metricsSummary,
    systemInsights: computedSystemStats,
    topCausalPatterns,
    practicalRecommendations,
    disclaimer:
      'This educational report summarizes logged habits and unvalidated rule-based estimates. It does not establish cause and effect, measure internal physiology, provide individualized medical guidance, or diagnose medical conditions.',
  };
}
