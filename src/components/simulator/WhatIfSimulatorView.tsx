import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Play, SlidersHorizontal, Sparkles } from 'lucide-react';
import type {
  LifestyleEntry,
  WhatIfScenarioInput,
  WhatIfSimulationResult,
} from '@shared/types';
import { apiClient } from '../../api/client';
import { DataBadge } from '../common/DataBadge';

interface WhatIfSimulatorViewProps {
  baselineEntry: LifestyleEntry;
}

function buildDefaultScenario(baselineEntry: LifestyleEntry): WhatIfScenarioInput {
  return {
    horizonDays: 14,
    sleepHours: Math.min(8.5, Number((baselineEntry.sleepHours + 0.8).toFixed(1))),
    waterIntakeMl: Math.min(3500, Math.round((baselineEntry.waterIntakeMl + 500) / 100) * 100),
    nutritionQualityScore: Math.min(95, Math.round(baselineEntry.nutritionQualityScore + 8)),
    exerciseMinutes: Math.min(75, Math.round((baselineEntry.exerciseMinutes + 15) / 5) * 5),
    sedentaryHours: Math.max(4.5, Math.round((baselineEntry.sedentaryHours - 1.5) * 2) / 2),
    stressLevel: Math.max(2, Math.round(baselineEntry.stressLevel - 1)),
    caffeineMg: Math.max(80, Math.round((baselineEntry.caffeineMg - 40) / 20) * 20),
  };
}

export const WhatIfSimulatorView: React.FC<WhatIfSimulatorViewProps> = ({
  baselineEntry,
}) => {
  const [scenario, setScenario] = useState<WhatIfScenarioInput>(() =>
    buildDefaultScenario(baselineEntry),
  );

  const [result, setResult] = useState<WhatIfSimulationResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSim = async (targetScenario: WhatIfScenarioInput) => {
    setRunning(true);
    setError(null);
    try {
      const res = await apiClient.runSimulation(targetScenario);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run the simulation.');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    const nextScenario = buildDefaultScenario(baselineEntry);
    setScenario(nextScenario);
    void (async () => {
      await runSim(nextScenario);
    })();
    // Re-run simulation whenever the active baseline lifestyle entry changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baselineEntry.id]);

  const applyTemplate = (kind: 'sleep_hydrate' | 'desk_crunch' | 'peak_balance') => {
    let next: WhatIfScenarioInput;
    if (kind === 'sleep_hydrate') {
      next = {
        ...scenario,
        sleepHours: 8.2,
        waterIntakeMl: 2800,
        nutritionQualityScore: 86,
        caffeineMg: 120,
      };
    } else if (kind === 'desk_crunch') {
      next = {
        ...scenario,
        sleepHours: 5.5,
        waterIntakeMl: 1300,
        nutritionQualityScore: 52,
        exerciseMinutes: 10,
        sedentaryHours: 11,
        stressLevel: 8,
        caffeineMg: 340,
      };
    } else {
      next = {
        horizonDays: scenario.horizonDays,
        sleepHours: 8.0,
        waterIntakeMl: 2900,
        nutritionQualityScore: 92,
        exerciseMinutes: 50,
        sedentaryHours: 5.5,
        stressLevel: 3,
        caffeineMg: 110,
      };
    }
    setScenario(next);
    void runSim(next);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-[#00D4FF]" />
            <h2 className="text-base font-semibold text-white">
              Explore a Lifestyle Change
            </h2>
            <DataBadge type="simulated" size="sm" />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Adjust a few habits and see an illustrative estimate of how your wellness indicators may change.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => applyTemplate('sleep_hydrate')}
            className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
          >
            +Sleep & Hydration
          </button>
          <button
            onClick={() => applyTemplate('desk_crunch')}
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
          >
            Desk Crunch Stress
          </button>
          <button
            onClick={() => applyTemplate('peak_balance')}
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
          >
            Peak Coherence
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Controls */}
        <div className="glass-panel space-y-4 rounded-2xl p-5 xl:col-span-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Change your daily habits
            </span>
            <div className="flex gap-1">
              {([7, 14, 30] as const).map((days) => (
                <button
                  key={days}
                  onClick={() => setScenario((s) => ({ ...s, horizonDays: days }))}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] ${
                    scenario.horizonDays === days
                      ? 'bg-[#00D4FF] font-bold text-slate-950'
                      : 'border border-sky-500/20 text-slate-300'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Sleep Duration</span>
                <span className="font-mono text-[#00D4FF]">{scenario.sleepHours}h</span>
              </div>
              <input
                type="range"
                min={4.5}
                max={9.5}
                step={0.1}
                value={scenario.sleepHours}
                onChange={(e) => setScenario((s) => ({ ...s, sleepHours: Number(e.target.value) }))}
                className="mt-1 w-full accent-[#00D4FF]"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Daily Hydration</span>
                <span className="font-mono text-[#00D4FF]">{scenario.waterIntakeMl} ml</span>
              </div>
              <input
                type="range"
                min={800}
                max={4000}
                step={100}
                value={scenario.waterIntakeMl}
                onChange={(e) =>
                  setScenario((s) => ({ ...s, waterIntakeMl: Number(e.target.value) }))
                }
                className="mt-1 w-full accent-[#00D4FF]"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Nutrition Quality</span>
                <span className="font-mono text-[#00D4FF]">{scenario.nutritionQualityScore}/100</span>
              </div>
              <input
                type="range"
                min={30}
                max={100}
                value={scenario.nutritionQualityScore}
                onChange={(e) =>
                  setScenario((s) => ({ ...s, nutritionQualityScore: Number(e.target.value) }))
                }
                className="mt-1 w-full accent-[#00D4FF]"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Daily Exercise</span>
                <span className="font-mono text-[#00D4FF]">{scenario.exerciseMinutes} min</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={5}
                value={scenario.exerciseMinutes}
                onChange={(e) =>
                  setScenario((s) => ({ ...s, exerciseMinutes: Number(e.target.value) }))
                }
                className="mt-1 w-full accent-[#00D4FF]"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Sedentary Sitting</span>
                <span className="font-mono text-amber-300">{scenario.sedentaryHours}h</span>
              </div>
              <input
                type="range"
                min={2}
                max={14}
                step={0.5}
                value={scenario.sedentaryHours}
                onChange={(e) =>
                  setScenario((s) => ({ ...s, sedentaryHours: Number(e.target.value) }))
                }
                className="mt-1 w-full accent-[#FF3B5C]"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Stress Load</span>
                <span className="font-mono text-rose-300">{scenario.stressLevel}/10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={scenario.stressLevel}
                onChange={(e) =>
                  setScenario((s) => ({ ...s, stressLevel: Number(e.target.value) }))
                }
                className="mt-1 w-full accent-[#FF3B5C]"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Caffeine Load</span>
                <span className="font-mono text-slate-200">{scenario.caffeineMg} mg</span>
              </div>
              <input
                type="range"
                min={0}
                max={500}
                step={20}
                value={scenario.caffeineMg}
                onChange={(e) =>
                  setScenario((s) => ({ ...s, caffeineMg: Number(e.target.value) }))
                }
                className="mt-1 w-full accent-sky-400"
              />
            </div>
          </div>

          <button
            onClick={() => void runSim(scenario)}
            disabled={running}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00D4FF] to-sky-400 py-2.5 text-xs font-bold text-slate-950 shadow-glow-blue transition hover:brightness-110 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Simulating Trajectory...' : 'Run What-If Simulation'}
          </button>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}
        </div>

        {/* Simulation Output */}
        <div className="space-y-5 xl:col-span-8">
          {result && (
            <>
              <div className="glass-panel rounded-2xl p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#00D4FF]" />
                      <h3 className="text-sm font-semibold text-white">
                        {result.scenario.horizonDays}-Day Projected Trajectory
                      </h3>
                      <DataBadge type={result.mode} />
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{result.aiNarrative}</p>
                  </div>

                  <div className="rounded-xl border border-sky-500/25 bg-slate-900/70 px-4 py-2 text-right">
                    <div className="text-[10px] font-mono uppercase text-slate-400">
                      Coherence Shift
                    </div>
                    <div className="font-mono text-xl font-bold text-white">
                      {result.baselineCoherence} → {result.projectedCoherence}{' '}
                      <span
                        className={
                          result.coherenceDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }
                      >
                        ({result.coherenceDelta >= 0 ? `+${result.coherenceDelta}` : result.coherenceDelta})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={result.trajectory}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(56,189,248,0.1)" />
                      <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                      <YAxis domain={[30, 100]} tick={{ fill: '#94A3B8', fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#070E1D',
                          border: '1px solid rgba(0,212,255,0.3)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="monotone"
                        dataKey="baselineCoherence"
                        name="Current Baseline"
                        stroke="#64748B"
                        strokeDasharray="5 5"
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="simulatedCoherence"
                        name="Simulated Coherence"
                        stroke="#00D4FF"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="nervous"
                        name="Nervous"
                        stroke="#22D3EE"
                        strokeWidth={1.6}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="cardiovascular"
                        name="Cardiovascular"
                        stroke="#FF3B5C"
                        strokeWidth={1.6}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="muscular"
                        name="Muscular"
                        stroke="#34D399"
                        strokeWidth={1.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Per-System Projected Deltas */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {result.systemDeltas.map((sd) => (
                  <div
                    key={sd.systemId}
                    className="glass-panel rounded-xl p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{sd.systemName}</span>
                      <span
                        className={`font-mono font-bold ${
                          sd.delta > 0
                            ? 'text-emerald-400'
                            : sd.delta < 0
                              ? 'text-rose-400'
                              : 'text-slate-300'
                        }`}
                      >
                        {sd.delta >= 0 ? `+${sd.delta}` : sd.delta} pts
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">
                      {sd.baselineScore} → <span className="text-white">{sd.projectedScore}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                      {sd.mechanismNote}
                    </p>
                  </div>
                ))}
              </div>


            </>
          )}
        </div>
      </div>
    </div>
  );
};
