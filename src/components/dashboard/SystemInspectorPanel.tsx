import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Minus,
  ShieldCheck,
} from 'lucide-react';
import type { BodySystemId, DigitalTwinAnalysis } from '@shared/types';
import { BODY_SYSTEM_ORDER, BODY_SYSTEMS_META } from '../../data/anatomyMetadata';
import { DataBadge } from '../common/DataBadge';

interface SystemInspectorPanelProps {
  analysis: DigitalTwinAnalysis;
  selectedSystem: BodySystemId | null;
  onSelectSystem: (sys: BodySystemId | null) => void;
}

export const SystemInspectorPanel: React.FC<SystemInspectorPanelProps> = ({
  analysis,
  selectedSystem,
  onSelectSystem,
}) => {
  if (selectedSystem) {
    const sys = analysis.systems[selectedSystem];
    const meta = BODY_SYSTEMS_META[selectedSystem];
    const relatedLinks = analysis.causalLinks.filter(
      (l) => l.targetSystem === selectedSystem || l.secondarySystem === selectedSystem,
    );

    return (
      <div className="glass-panel flex flex-col gap-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-sky-500/15 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: meta.accentHex }}
              />
              <h2 className="text-base font-semibold text-white">{sys.systemName}</h2>
              <DataBadge type={sys.classification} />
            </div>
            <p className="mt-1 text-xs text-slate-400">{meta.anatomicalFocus}</p>
          </div>
          <button
            onClick={() => onSelectSystem(null)}
            className="rounded-lg border border-sky-500/25 px-2.5 py-1 text-[11px] text-sky-300 hover:bg-sky-500/10"
          >
            All Systems
          </button>
        </div>

        {/* Vitality & Strain */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-sky-500/20 bg-slate-900/70 p-3">
            <div className="text-[10px] font-mono uppercase text-slate-400">Est. Vitality</div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {sys.vitalityIndex}
              <span className="text-xs font-normal text-slate-400">/100</span>
            </div>
          </div>
          <div className="rounded-xl border border-rose-500/20 bg-slate-900/70 p-3">
            <div className="text-[10px] font-mono uppercase text-slate-400">Adaptive Strain</div>
            <div className="mt-1 font-mono text-2xl font-bold text-rose-300">
              {sys.strainLoad}
              <span className="text-xs font-normal text-slate-400">%</span>
            </div>
          </div>
          <div className="rounded-xl border border-sky-500/20 bg-slate-900/70 p-3">
            <div className="text-[10px] font-mono uppercase text-slate-400">vs 7d Baseline</div>
            <div
              className={`mt-1 flex items-center gap-1 font-mono text-xl font-bold ${
                sys.trendDelta > 0
                  ? 'text-emerald-400'
                  : sys.trendDelta < 0
                    ? 'text-rose-400'
                    : 'text-slate-300'
              }`}
            >
              {sys.trendDelta > 0 ? (
                <ArrowUpRight className="h-4 w-4" />
              ) : sys.trendDelta < 0 ? (
                <ArrowDownRight className="h-4 w-4" />
              ) : (
                <Minus className="h-4 w-4" />
              )}
              {sys.trendDelta > 0 ? `+${sys.trendDelta}` : sys.trendDelta}
            </div>
          </div>
        </div>

        {/* Mechanism Summary */}
        <div className="rounded-xl border border-sky-500/20 bg-[#040814]/80 p-3.5">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#00D4FF]">
            Lifestyle-to-Biology Mechanism
          </div>
          <p className="text-xs leading-relaxed text-slate-200">{sys.mechanismSummary}</p>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{meta.physiologicalRole}</p>
        </div>

        {/* Key Habit Signals */}
        <div>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Habit Signals
          </div>
          <div className="space-y-2">
            {sys.keyHabitSignals.map((sig, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-xl border border-sky-500/15 bg-slate-900/60 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  {sig.impact === 'positive' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : sig.impact === 'strain' ? (
                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Activity className="h-4 w-4 text-sky-400" />
                  )}
                  <span className="font-medium text-white">{sig.label}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-300">{sig.detail}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Linked Causal Pathways */}
        {relatedLinks.length > 0 && (
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Connected Pathways ({relatedLinks.length})
            </div>
            <div className="space-y-2">
              {relatedLinks.map((link) => (
                <div
                  key={link.id}
                  className="rounded-xl border border-sky-500/15 bg-slate-900/50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sky-200">{link.pathwayName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                        link.direction === 'supportive'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : link.direction === 'straining'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {link.direction}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {link.physiologicalMechanism}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/50 px-3 py-2 text-[11px] text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#00D4FF]" />
          <span>{sys.disclaimer}</span>
        </div>
      </div>
    );
  }

  // Default overview when no specific system is isolated
  return (
    <div className="glass-panel flex flex-col gap-4 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-2 border-b border-sky-500/15 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#00D4FF]" />
            <h2 className="text-base font-semibold text-white">Orchestrator Intelligence Brief</h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Click any 3D organ system or card below to inspect biological mechanisms.
          </p>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-mono uppercase text-slate-400">Twin Coherence</div>
          <div className="font-mono text-2xl font-bold text-[#00D4FF]">
            {analysis.overallTwinCoherence}
            <span className="text-xs text-slate-400">/100</span>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#00D4FF]/25 bg-[#00D4FF]/[0.06] p-3.5">
        <div className="text-xs font-semibold text-white">{analysis.headlineInsight}</div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{analysis.executiveSynthesis}</p>
      </div>

      {/* 6 Selectable System Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {BODY_SYSTEM_ORDER.map((id) => {
          const sys = analysis.systems[id];
          const meta = BODY_SYSTEMS_META[id];
          const isStrained = sys.vitalityIndex < 65;

          return (
            <button
              key={id}
              onClick={() => onSelectSystem(id)}
              className="glass-panel-hover flex flex-col justify-between rounded-xl border border-sky-500/20 bg-slate-900/60 p-3 text-left"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: isStrained ? '#FF3B5C' : meta.accentHex }}
                  />
                  <span className="text-xs font-semibold text-white">{meta.shortName}</span>
                </div>
                <span
                  className={`font-mono text-sm font-bold ${
                    isStrained ? 'text-rose-400' : 'text-[#00D4FF]'
                  }`}
                >
                  {sys.vitalityIndex}
                </span>
              </div>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${sys.vitalityIndex}%`,
                    backgroundColor: isStrained ? '#FF3B5C' : meta.accentHex,
                  }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                <span>{sys.statusLabel}</span>
                <span
                  className={`font-mono ${
                    sys.trendDelta > 0
                      ? 'text-emerald-400'
                      : sys.trendDelta < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }`}
                >
                  {sys.trendDelta >= 0 ? `+${sys.trendDelta}` : sys.trendDelta} vs 7d
                </span>
              </div>
            </button>
          );
        })}
      </div>


    </div>
  );
};
