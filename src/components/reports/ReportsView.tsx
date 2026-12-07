import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Download,
  FileText,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { PersonalizedReport } from '@shared/types';
import { apiClient } from '../../api/client';
import { DataBadge } from '../common/DataBadge';
import { exportReportToPdf } from './pdfExporter';

interface SavedProfile {
  name: string;
  age: string;
  goal: string;
}

function readSavedProfile(): SavedProfile {
  return {
    name: localStorage.getItem('bodyverse-profile-name') || '',
    age: localStorage.getItem('bodyverse-profile-age') || '',
    goal: localStorage.getItem('bodyverse-profile-goal') || '',
  };
}

export const ReportsView: React.FC = () => {
  const [profile] = useState<SavedProfile>(readSavedProfile);
  const [reports, setReports] = useState<PersonalizedReport[]>([]);
  const [activeReport, setActiveReport] = useState<PersonalizedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<'daily' | 'weekly' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await apiClient.listReports();
      setReports(res.reports);
      if (res.reports.length > 0 && !activeReport) {
        setActiveReport(res.reports[0]);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerate = async (period: 'daily' | 'weekly') => {
    setGenerating(period);
    setError(null);
    try {
      const report = await apiClient.generateReport(period);
      setReports((prev) => [report, ...prev]);
      setActiveReport(report);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-[#00D4FF]" />
            <h2 className="text-base font-semibold text-white">
              Personalized Lifestyle Reports & PDF Export
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Generate daily or 7-day weekly lifestyle summaries with habit averages, estimated system scores, and habit-tracking ideas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void handleGenerate('daily')}
            disabled={generating !== null}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00D4FF]/40 bg-[#00D4FF]/15 px-3.5 py-2 text-xs font-semibold text-[#7CE7FF] hover:bg-[#00D4FF]/25 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {generating === 'daily' ? 'Generating Daily...' : 'Generate Daily Report'}
          </button>

          <button
            onClick={() => void handleGenerate('weekly')}
            disabled={generating !== null}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00D4FF] to-sky-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-glow-blue hover:brightness-110 disabled:opacity-50"
          >
            <Calendar className="h-3.5 w-3.5" />
            {generating === 'weekly' ? 'Generating Weekly...' : 'Generate Weekly Report'}
          </button>
        </div>
      </div>

      <section className="glass-panel rounded-2xl border border-cyan-400/20 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">Saved user profile</p>
            <h3 className="mt-1 text-xl font-bold text-white">{profile.name || 'Profile name not saved'}</h3>
          </div>
          <span className="rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-200">
            Personal details
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-950/60 p-3">
            <p className="text-xs text-slate-400">Age</p>
            <p className="mt-1 text-sm font-semibold text-white">{profile.age ? `${profile.age} years` : 'Not provided'}</p>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-3">
            <p className="text-xs text-slate-400">Wellness goal</p>
            <p className="mt-1 text-sm font-semibold text-white">{profile.goal || 'Not provided'}</p>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-3">
            <p className="text-xs text-slate-400">Profile storage</p>
            <p className="mt-1 text-sm font-semibold text-white">Saved on this device</p>
          </div>
        </div>
        {!profile.name && (
          <p className="mt-3 text-xs text-amber-200">
            No saved profile was found in this browser. Your previous profile values remain available if they were saved on this device.
          </p>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Saved Reports List */}
        <div className="glass-panel rounded-2xl p-4 xl:col-span-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Generated Reports Archive ({reports.length})
          </h3>
          {loading ? (
            <p className="text-xs text-slate-400">Loading saved reports...</p>
          ) : reports.length === 0 ? (
            <div className="rounded-xl border border-sky-500/20 bg-slate-900/50 p-4 text-xs text-slate-300">
              No reports generated yet. Click <strong>Generate Daily Report</strong> or{' '}
              <strong>Generate Weekly Report</strong> above.
            </div>
          ) : (
            <div className="max-h-[600px] space-y-2 overflow-y-auto pr-1">
              {reports.map((rep) => {
                const isSelected = activeReport?.id === rep.id;
                return (
                  <button
                    key={rep.id}
                    onClick={() => setActiveReport(rep)}
                    className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                      isSelected
                        ? 'border-[#00D4FF] bg-[#00D4FF]/15 text-white'
                        : 'border-sky-500/15 bg-slate-900/55 text-slate-300 hover:border-sky-400/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-sky-300">
                        {rep.period}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{rep.endDate}</span>
                    </div>
                    <div className="mt-1.5 font-semibold text-white">{rep.title}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      <DataBadge type={rep.mode} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Report Detail & PDF Export */}
        <div className="xl:col-span-8">
          {activeReport ? (
            <div className="glass-panel space-y-5 rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sky-500/15 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#00D4FF]/15 px-2 py-0.5 font-mono text-[10px] uppercase text-[#7CE7FF]">
                      {activeReport.period} REPORT
                    </span>
                    <DataBadge type={activeReport.mode} />
                    {activeReport.dataSourcesIncluded.map((ds) => (
                      <DataBadge key={ds} type={ds} />
                    ))}
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-white">{activeReport.title}</h3>
                  <p className="text-xs text-slate-400">
                    Window: {activeReport.startDate} to {activeReport.endDate} · Generated{' '}
                    {new Date(activeReport.generatedAt).toLocaleString()}
                  </p>
                </div>

                <button
                  onClick={() => exportReportToPdf(activeReport, profile)}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <Download className="h-4 w-4" />
                  Export PDF Report
                </button>
              </div>

              {/* Executive Summary */}
              <div className="rounded-xl border border-[#00D4FF]/25 bg-[#00D4FF]/[0.06] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00D4FF]">
                  Executive Synthesis
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                  {activeReport.executiveSummary}
                </p>
              </div>

              {/* Lifestyle Metrics Summary */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl border border-sky-500/15 bg-slate-900/60 p-3 text-center">
                  <div className="text-[10px] text-slate-400">Avg Sleep</div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {activeReport.lifestyleMetricsSummary.avgSleepHours}h
                  </div>
                </div>
                <div className="rounded-xl border border-sky-500/15 bg-slate-900/60 p-3 text-center">
                  <div className="text-[10px] text-slate-400">Avg Water</div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {activeReport.lifestyleMetricsSummary.avgWaterMl}ml
                  </div>
                </div>
                <div className="rounded-xl border border-sky-500/15 bg-slate-900/60 p-3 text-center">
                  <div className="text-[10px] text-slate-400">Nutrition</div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {activeReport.lifestyleMetricsSummary.avgNutritionQuality}/100
                  </div>
                </div>
                <div className="rounded-xl border border-sky-500/15 bg-slate-900/60 p-3 text-center">
                  <div className="text-[10px] text-slate-400">Exercise</div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {activeReport.lifestyleMetricsSummary.avgExerciseMinutes}m
                  </div>
                </div>
                <div className="rounded-xl border border-sky-500/15 bg-slate-900/60 p-3 text-center">
                  <div className="text-[10px] text-slate-400">Sedentary</div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {activeReport.lifestyleMetricsSummary.avgSedentaryHours}h
                  </div>
                </div>
                <div className="rounded-xl border border-sky-500/15 bg-slate-900/60 p-3 text-center">
                  <div className="text-[10px] text-slate-400">Stress</div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {activeReport.lifestyleMetricsSummary.avgStressLevel}/10
                  </div>
                </div>
              </div>

              {/* Body System Insights */}
              <div>
                <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Estimated System Scores
                </h4>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {activeReport.systemInsights.map((sys) => (
                    <div
                      key={sys.systemId}
                      className="rounded-xl border border-sky-500/15 bg-slate-900/60 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">{sys.systemName}</span>
                        <span className="font-mono font-bold text-[#00D4FF]">
                          {sys.avgVitality}/100 · {sys.trendDirection}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                        {sys.narrative}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Causal Patterns & Recommendations */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-sky-500/15 bg-slate-900/50 p-4">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                    Lifestyle Log Patterns
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {activeReport.topCausalPatterns.map((p, idx) => (
                      <li key={idx} className="leading-relaxed">
                        • {p}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-sky-500/15 bg-slate-900/50 p-4">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    Practical Recommendations
                  </h4>
                  <div className="space-y-2.5">
                    {activeReport.practicalRecommendations.map((rec, idx) => (
                      <div key={idx} className="text-xs">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-emerald-300">
                            {rec.priority}
                          </span>
                          <span className="font-semibold text-white">{rec.habitArea}</span>
                        </div>
                        <p className="mt-1 text-slate-200">{rec.action}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {rec.biologicalRationale}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] text-slate-400">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#00D4FF]" />
                <span>{activeReport.disclaimer}</span>
              </div>
            </div>
          ) : (
            <div className="glass-panel flex h-80 flex-col items-center justify-center rounded-2xl p-6 text-center">
              <FileText className="h-10 w-10 text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-300">
                Select an existing report or generate a new Daily / Weekly AI synthesis.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
