import React from 'react';
import {
  Activity,
  Bot,
  FileText,
  HeartPulse,
  LayoutDashboard,
  SlidersHorizontal,
} from 'lucide-react';

export type NavTab =
  | 'overview'
  | 'lifestyle'
  | 'agents'
  | 'simulator'
  | 'reports';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  coherenceScore?: number;
}

const NAV_ITEMS: { id: NavTab; label: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Digital Twin', subtitle: '3D Anatomy & Status', icon: LayoutDashboard },
  { id: 'lifestyle', label: 'Lifestyle Log', subtitle: 'One-minute daily check-in', icon: Activity },
  { id: 'agents', label: 'Multi-Agent AI', subtitle: '6-Agent Orchestrator', icon: Bot },
  { id: 'simulator', label: 'What-If Lab', subtitle: 'Future Trajectory Sim', icon: SlidersHorizontal },
  { id: 'reports', label: 'AI Reports', subtitle: 'Daily/Weekly + PDF', icon: FileText },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  coherenceScore,
}) => {
  return (
    <aside className="flex w-full flex-col border-b border-sky-500/15 bg-[#040813]/90 backdrop-blur-xl lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between px-5 py-4 lg:border-b lg:border-sky-500/15">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#00D4FF]/40 bg-gradient-to-br from-[#00D4FF]/20 to-[#FF3B5C]/20 shadow-glow-blue">
            <HeartPulse className="h-5 w-5 text-[#00D4FF]" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-[#FF3B5C]" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wider text-white">
              BODYVERSE <span className="text-[#00D4FF]">AI</span>
            </div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
              Human Digital Twin
            </div>
          </div>
        </div>

        {typeof coherenceScore === 'number' && (
          <div className="rounded-lg border border-[#00D4FF]/30 bg-[#00D4FF]/10 px-2.5 py-1 text-right lg:hidden">
            <div className="text-[9px] font-mono uppercase text-sky-300">Coherence</div>
            <div className="font-mono text-sm font-bold text-white">{coherenceScore}%</div>
          </div>
        )}
      </div>

      <nav className="flex gap-1.5 overflow-x-auto px-3 py-2 lg:flex-1 lg:flex-col lg:gap-1 lg:px-3 lg:py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`group flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${
                isActive
                  ? 'border border-[#00D4FF]/40 bg-gradient-to-r from-[#00D4FF]/15 to-[#00D4FF]/5 text-white shadow-glow-blue'
                  : 'border border-transparent text-slate-400 hover:border-sky-500/20 hover:bg-white/[0.04] hover:text-slate-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive ? 'text-[#00D4FF]' : 'text-slate-400 group-hover:text-sky-300'
                }`}
              />
              <div>
                <div className="text-xs font-semibold tracking-wide">{item.label}</div>
                <div className="hidden text-[10px] text-slate-400 lg:block">{item.subtitle}</div>
              </div>
            </button>
          );
        })}
      </nav>

      <div className="hidden border-t border-sky-500/15 p-4 lg:block">
        {typeof coherenceScore === 'number' && (
          <div className="mb-3 rounded-xl border border-sky-500/20 bg-slate-900/70 p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Twin Coherence</span>
              <span className="font-mono font-semibold text-[#00D4FF]">{coherenceScore}/100</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00D4FF] to-[#38BDF8] transition-all duration-500"
                style={{ width: `${coherenceScore}%` }}
              />
            </div>
          </div>
        )}
        <p className="text-[10px] leading-relaxed text-slate-500">
          Non-diagnostic physiological intelligence. Distinguishes logged habits, estimates, and simulations.
        </p>
      </div>
    </aside>
  );
};
