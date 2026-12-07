import React, { useState } from 'react';
import { Database, KeyRound, RotateCcw, ShieldAlert, X } from 'lucide-react';
import type { SystemStatusInfo } from '@shared/types';
import { apiClient } from '../../api/client';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: SystemStatusInfo | null;
  onRefreshAll: () => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  status,
  onRefreshAll,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState(status?.geminiModel || 'gemini-3.5-flash-lite');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSaveGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiClient.saveGeminiSettings(apiKey.trim() || null, model.trim());
      await onRefreshAll();
      setFeedback(res.verificationMessage);
      setApiKey('');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestGemini = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await apiClient.testGeminiConnection();
      setFeedback(res.message);
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setTesting(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    setFeedback(null);
    try {
      await apiClient.resetDemoData();
      await onRefreshAll();
      setFeedback('Database reset to clean 14-day labeled demo baseline.');
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="settings-modal glass-panel w-full max-w-lg rounded-2xl p-6 text-slate-900 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-sky-500/15 pb-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              System & AI Orchestrator Configuration
            </h2>
            <p className="text-xs text-slate-600">
              Manage Gemini Multi-Agent runtime, database telemetry & demo data
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-violet-100 hover:text-violet-900"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-sky-500/20 bg-slate-900/60 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-slate-600">
              <Database className="h-3.5 w-3.5 text-[#00D4FF]" />
              Database Backend
            </div>
            <div className="font-mono font-semibold text-slate-900">
              {status?.databaseDriver === 'postgresql'
                ? 'PostgreSQL / Supabase'
                : 'Local SQLite (PG Schema)'}
            </div>
            <div className="mt-1 text-[11px] text-slate-600">
              {status?.userEntriesCount ?? 0} user logged · {status?.demoEntriesCount ?? 0} demo baseline
            </div>
          </div>

          <div className="rounded-xl border border-sky-500/20 bg-slate-900/60 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-slate-600">
              <KeyRound className="h-3.5 w-3.5 text-[#00D4FF]" />
              AI Pipeline Mode
            </div>
            <div className="font-mono font-semibold text-slate-900">
              {status?.geminiConfigured ? 'Gemini API Live' : 'Deterministic Simulation'}
            </div>
            <div className="mt-1 text-[11px] text-slate-600">
              Model: {status?.geminiModel ?? 'gemini-3.5-flash-lite'}
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveGemini} className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              Gemini API key (required for live food scanning)
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                status?.geminiConfigured
                  ? 'Key is configured. Enter a new key to replace it.'
                  : 'Paste your Google AI Studio Gemini API key'
              }
              className="w-full rounded-xl border border-sky-500/25 bg-[#040812] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#00D4FF] focus:outline-none"
              autoComplete="off"
            />
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              To enable food-photo analysis, add your own Gemini API key here and select <strong>Apply AI Settings</strong>. The key is held in this server's memory while it runs. Get a key from Google AI Studio. Never share it or put it in frontend code.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">Gemini Model</label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-sky-500/25 bg-[#040812] px-3 py-2 text-sm text-white focus:border-[#00D4FF] focus:outline-none"
            >
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast Multi-Agent)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resetting ? 'Resetting...' : 'Reset Demo Baseline'}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestGemini}
                disabled={testing}
                className="rounded-xl border border-[#00D4FF]/35 bg-[#00D4FF]/10 px-3 py-2 text-xs font-medium text-[#7CE7FF] hover:bg-[#00D4FF]/20 disabled:opacity-50"
              >
                {testing ? 'Testing...' : 'Test Gemini'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#00D4FF] px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-300 disabled:opacity-50"
              >
                {saving ? 'Verifying...' : 'Apply AI Settings'}
              </button>
            </div>
          </div>
        </form>

        {feedback && (
          <div className="mt-4 rounded-xl border border-sky-500/25 bg-sky-950/40 px-3 py-2 text-xs text-sky-200">
            {feedback}
          </div>
        )}

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-950/20 p-3 text-[11px] text-amber-200/90">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p>
            Educational Digital Twin Notice: BODYVERSE AI correlates self-logged lifestyle habits with
            physiological response models. It never measures internal organs directly or diagnoses medical conditions.
          </p>
        </div>
      </div>
    </div>
  );
};
