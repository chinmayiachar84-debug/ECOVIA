import React, { useCallback, useEffect, useState } from 'react';
import type {
  BodySystemId,
  CreateLifestyleEntryInput,
  DigitalTwinAnalysis,
  SystemStatusInfo,
} from '@shared/types';
import { apiClient } from './api/client';
import { MultiAgentConsoleView } from './components/agents/MultiAgentConsoleView';
import { SettingsModal } from './components/common/SettingsModal';
import { OverviewDashboard } from './components/dashboard/OverviewDashboard';
import { Sidebar, type NavTab } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { LifestyleTrackerView } from './components/lifestyle/LifestyleTrackerView';
import { ReportsView } from './components/reports/ReportsView';
import { WhatIfSimulatorView } from './components/simulator/WhatIfSimulatorView';

const TAB_HEADERS: Record<NavTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Human Digital Twin Dashboard',
    subtitle: 'Interactive 3D physiological systems driven by multi-agent lifestyle analysis',
  },
  lifestyle: {
    title: 'Lifestyle Input & Telemetry Log',
    subtitle: 'A simple one-minute daily check-in for your personal Digital Twin',
  },
  agents: {
    title: 'Multi-Agent AI Orchestrator',
    subtitle: 'A simple summary from your personal AI wellness specialists',
  },
  simulator: {
    title: 'AI What-If Habit Simulator',
    subtitle: 'Simulate 7, 14, and 30-day physiological trajectories from lifestyle changes',
  },
  reports: {
    title: 'Personalized AI Reports & PDF Export',
    subtitle: 'Daily and weekly biological syntheses with practical recommendations',
  },
};

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedSystem, setSelectedSystem] = useState<BodySystemId | null>(null);
  const [status, setStatus] = useState<SystemStatusInfo | null>(null);
  const [activeEntry, setActiveEntry] = useState<LifestyleEntry | null>(null);
  const [analysis, setAnalysis] = useState<DigitalTwinAnalysis | null>(null);

  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, twinRes] = await Promise.all([
        apiClient.getHealth(),
        apiClient.getLatestTwin(),
      ]);
      setStatus(healthRes);
      setActiveEntry(twinRes.entry);
      setAnalysis(twinRes.analysis);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleReanalyze = async () => {
    if (!activeEntry) return;
    setAnalyzing(true);
    setError(null);
    try {
      const res = await apiClient.analyzeEntry(activeEntry.id);
      setActiveEntry(res.entry);
      setAnalysis(res.analysis);
      const healthRes = await apiClient.getHealth();
      setStatus(healthRes);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCreateEntry = async (input: CreateLifestyleEntryInput) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.createLifestyleEntry(input);
      const healthRes = await apiClient.getHealth();
      setStatus(healthRes);
      setActiveEntry(res.entry);
      setAnalysis(res.analysis);
    } catch (err) {
      setError((err as Error).message);
      throw err;
    } finally {
      setSubmitting(false);
    }
  };

  const header = TAB_HEADERS[activeTab];

  return (
    <div className="bg-cyber-grid flex min-h-screen flex-col text-slate-100 lg:flex-row">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        coherenceScore={analysis?.overallTwinCoherence}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          title={header.title}
          subtitle={header.subtitle}
          status={status}
          analysis={analysis}
          analyzing={analyzing}
          onReanalyze={() => void handleReanalyze()}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="glass-panel flex h-96 flex-col items-center justify-center rounded-2xl p-8 text-center">
              <div className="h-12 w-12 animate-spin rounded-full border-2 border-[#00D4FF] border-t-transparent" />
              <div className="mt-4 text-sm font-semibold text-white">
                Initializing BODYVERSE AI Digital Twin...
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Connecting database telemetry and orchestrating 6 physiological AI agents
              </p>
            </div>
          ) : !activeEntry || !analysis ? (
            <div className="glass-panel flex h-96 flex-col items-center justify-center rounded-2xl p-8 text-center">
              <div className="text-sm font-semibold text-white">Digital Twin data is unavailable.</div>
              <p className="mt-2 text-xs text-slate-400">
                Check that the backend and database are running, then retry loading the dashboard.
              </p>
              <button
                onClick={() => void loadAll()}
                className="mt-4 rounded-lg bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewDashboard
                  latestEntry={activeEntry}
                  analysis={analysis}
                  selectedSystem={selectedSystem}
                  onSelectSystem={setSelectedSystem}
                  onNavigateToLog={() => setActiveTab('lifestyle')}
                />
              )}

              {activeTab === 'lifestyle' && (
                <LifestyleTrackerView
                  onSubmitEntry={handleCreateEntry}
                  submitting={submitting}
                />
              )}

              {activeTab === 'agents' && (
                <MultiAgentConsoleView
                  analysis={analysis}
                  analyzing={analyzing}
                  onReanalyze={() => void handleReanalyze()}
                />
              )}

              {activeTab === 'simulator' && (
                <WhatIfSimulatorView baselineEntry={activeEntry} />
              )}

              {activeTab === 'reports' && <ReportsView />}
            </>
          )}
        </main>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        status={status}
        onRefreshAll={loadAll}
      />
    </div>
  );
};
