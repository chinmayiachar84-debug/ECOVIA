import React, { useState } from 'react';
import { ArrowRight, GitBranch, ShieldCheck } from 'lucide-react';
import type { BodySystemId, DigitalTwinAnalysis } from '@shared/types';
import { BODY_SYSTEM_ORDER, BODY_SYSTEMS_META } from '../../data/anatomyMetadata';
import { DataBadge } from '../common/DataBadge';

interface PhysiologicalCausalGraphProps {
  analysis: DigitalTwinAnalysis;
  onInspectSystemIn3D: (system: BodySystemId) => void;
}

export const PhysiologicalCausalGraph: React.FC<PhysiologicalCausalGraphProps> = ({
  analysis,
  onInspectSystemIn3D,
}) => {
  const [filterSystem, setFilterSystem] = useState<BodySystemId | 'all'>('all');

  const filteredLinks =
    filterSystem === 'all'
      ? analysis.causalLinks
      : analysis.causalLinks.filter(
          (l) => l.targetSystem === filterSystem || l.secondarySystem === filterSystem,
        );

  return (
    <div className="space-y-5">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-[#00D4FF]" />
            <h2 className="text-base font-semibold text-white">
              Lifestyle-to-Biology Cause & Effect Engine
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Illustrative, rule-based associations between logged habits and physiological systems—not proof of causation or a clinical assessment.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setFilterSystem('all')}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              filterSystem === 'all'
                ? 'border-[#00D4FF] bg-[#00D4FF]/20 text-white'
                : 'border-sky-500/20 bg-slate-900/60 text-slate-300 hover:text-white'
            }`}
          >
            All Systems ({analysis.causalLinks.length})
          </button>
          {BODY_SYSTEM_ORDER.map((id) => (
            <button
              key={id}
              onClick={() => setFilterSystem(id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                filterSystem === id
                  ? 'border-[#00D4FF] bg-[#00D4FF]/20 text-white'
                  : 'border-sky-500/20 bg-slate-900/60 text-slate-300 hover:text-white'
              }`}
            >
              {BODY_SYSTEMS_META[id].shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Causal Pathway Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filteredLinks.map((link) => {
          const primaryMeta = BODY_SYSTEMS_META[link.targetSystem];
          const secondaryMeta = link.secondarySystem
            ? BODY_SYSTEMS_META[link.secondarySystem]
            : null;

          return (
            <div
              key={link.id}
              className="glass-panel glass-panel-hover flex flex-col justify-between rounded-2xl p-5"
            >
              <div>
                {/* Cause -> Pathway -> Target System Flow */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-sky-500/30 bg-[#040814] px-2.5 py-1 font-mono text-[11px] text-sky-200">
                    {link.sourceFactor}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-500" />
                  <button
                    onClick={() => onInspectSystemIn3D(link.targetSystem)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-white hover:border-[#00D4FF]"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: primaryMeta.accentHex }}
                    />
                    {primaryMeta.shortName}
                  </button>
                  {secondaryMeta && (
                    <>
                      <span className="text-xs text-slate-500">+</span>
                      <button
                        onClick={() => onInspectSystemIn3D(secondaryMeta.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/20 bg-slate-900/60 px-2 py-1 text-[11px] text-slate-300 hover:border-[#00D4FF] hover:text-white"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: secondaryMeta.accentHex }}
                        />
                        {secondaryMeta.shortName}
                      </button>
                    </>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">{link.pathwayName}</h3>
                  <div className="flex items-center gap-1.5">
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
                    <DataBadge type={link.classification} />
                  </div>
                </div>

                <div className="mt-3 space-y-2 text-xs">
                  <div className="rounded-xl border border-sky-500/15 bg-[#040814]/70 p-3">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#00D4FF]">
                      Biological Mechanism
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-200">
                      {link.physiologicalMechanism}
                    </p>
                  </div>

                  <div className="rounded-xl border border-sky-500/15 bg-slate-900/50 p-3">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      Observable Tendency
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-300">
                      {link.observableTendency}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-sky-500/10 pt-2.5 text-[11px] text-slate-400">
                <span>
                  Rule-Based Weight:{' '}
                  <strong className="font-mono text-sky-300">
                    {Math.round(link.strength * 100)}%
                  </strong>{' '}
                  · Confidence: <span className="capitalize text-slate-200">{link.confidence}</span>
                </span>
                <button
                  onClick={() => onInspectSystemIn3D(link.targetSystem)}
                  className="font-medium text-[#00D4FF] hover:underline"
                >
                  View in 3D Twin →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="glass-panel flex items-center gap-2.5 rounded-xl p-3.5 text-xs text-slate-300">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#00D4FF]" />
        <span>{analysis.nonDiagnosticNotice}</span>
      </div>
    </div>
  );
};
