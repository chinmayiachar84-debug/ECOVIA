import React from 'react';
import { RefreshCw, Settings, Sparkles } from 'lucide-react';
import type { DigitalTwinAnalysis, SystemStatusInfo } from '@shared/types';
import { DataBadge } from '../common/DataBadge';

interface TopBarProps {
  title: string;
  subtitle: string;
  status: SystemStatusInfo | null;
  analysis: DigitalTwinAnalysis | null;
  analyzing: boolean;
  onReanalyze: () => void;
  onOpenSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  subtitle,
  status,
  analysis,
  analyzing,
  onReanalyze,
  onOpenSettings,
}) => {
  return (
    <header className="app-topbar flex flex-wrap items-center justify-between gap-3 border-b border-sky-500/15 bg-[#050A14]/75 px-5 py-3.5 backdrop-blur-md">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-lg font-semibold tracking-tight text-white sm:text-xl">{title}</h1>
          {analysis && <DataBadge type={analysis.dataSourceLabel} />}
          {analysis && <DataBadge type={analysis.executionMode} />}
        </div>
        <p className="text-xs text-slate-400">{subtitle}</p>
      </div>

      <div className="flex items-center gap-2.5">
        {status && (
          <div className="hidden items-center gap-2 rounded-xl border border-sky-500/20 bg-slate-900/60 px-3 py-1.5 text-[11px] text-slate-300 md:flex">
            <span
              className={`h-2 w-2 rounded-full ${
                status.geminiConfigured ? 'bg-[#00D4FF] shadow-glow-blue' : 'bg-amber-400'
              }`}
            />
            <span>
              {status.geminiConfigured ? `Gemini (${status.geminiModel})` : 'Sim Fallback Active'}
            </span>
            <span className="text-slate-600">|</span>
            <span className="font-mono text-slate-400">
              {status.databaseDriver === 'postgresql' ? 'PG/Supabase' : 'SQLite DB'}
            </span>
          </div>
        )}

        <button
          onClick={onReanalyze}
          disabled={analyzing || !analysis}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#00D4FF]/35 bg-[#00D4FF]/10 px-3 py-1.5 text-xs font-medium text-[#7CE7FF] transition hover:bg-[#00D4FF]/20 disabled:opacity-50"
        >
          {analyzing ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {analyzing ? 'Orchestrating 6 Agents...' : 'Re-Run Multi-Agent Scan'}
        </button>

        <button
          onClick={onOpenSettings}
          className="settings-icon-button rounded-xl border border-violet-300/60 bg-violet-100 p-2 text-violet-800 shadow-sm transition hover:border-violet-500 hover:bg-violet-200 hover:text-violet-950"
          title="System & Gemini Settings"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
