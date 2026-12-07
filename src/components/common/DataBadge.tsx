import React from 'react';
import type { DataClassification } from '@shared/types';

interface DataBadgeProps {
  type: DataClassification | 'gemini_live' | 'deterministic_simulation';
  size?: 'xs' | 'sm';
}

const BADGE_STYLES: Record<
  DataBadgeProps['type'],
  { label: string; classes: string; dot: string }
> = {
  measured: {
    label: 'USER LOGGED',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    dot: 'bg-emerald-400',
  },
  estimated: {
    label: 'ESTIMATED',
    classes: 'bg-[#00D4FF]/12 text-[#7CE7FF] border-[#00D4FF]/30',
    dot: 'bg-[#00D4FF]',
  },
  simulated: {
    label: 'SIMULATED',
    classes: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    dot: 'bg-amber-400',
  },
  demo_baseline: {
    label: 'DEMO BASELINE',
    classes: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
    dot: 'bg-slate-400',
  },
  gemini_live: {
    label: 'GEMINI AI LIVE',
    classes: 'bg-[#00D4FF]/15 text-[#7CE7FF] border-[#00D4FF]/40',
    dot: 'bg-[#00D4FF]',
  },
  deterministic_simulation: {
    label: 'SIM ENGINE',
    classes: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
    dot: 'bg-violet-400',
  },
};

export const DataBadge: React.FC<DataBadgeProps> = ({ type, size = 'xs' }) => {
  const cfg = BADGE_STYLES[type];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono uppercase tracking-wider ${
        size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${cfg.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};
