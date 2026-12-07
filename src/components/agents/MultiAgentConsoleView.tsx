import React from 'react';
import { Activity, Bot, CheckCircle2, RefreshCw, Sparkles } from 'lucide-react';
import type { AgentStructuredOutput, DigitalTwinAnalysis } from '@shared/types';

interface MultiAgentConsoleViewProps {
  analysis: DigitalTwinAnalysis;
  analyzing: boolean;
  onReanalyze: () => void;
}

const shortName = (name: string) => name
  .replace(/\s+(AI )?Agent$/i, '')
  .replace(/^Central Orchestrator$/i, 'Overall AI Review');

export const MultiAgentConsoleView: React.FC<MultiAgentConsoleViewProps> = ({
  analysis,
  analyzing,
  onReanalyze,
}) => {
  const agents = analysis.agentOutputs;
  const specialistAgents = agents.filter((agent) => agent.executionOrder === 1);
  const finalAgent = agents.find((agent) => agent.executionOrder === 3) ?? agents[agents.length - 1];

  const renderAgent = (agent: AgentStructuredOutput) => (
    <article key={agent.agentId} className="agent-simple-card">
      <div className="flex items-center gap-3">
        <span className="agent-icon"><Bot className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-slate-800">{shortName(agent.agentName)}</h3>
          <p className="mt-0.5 text-sm leading-6 text-slate-600">{agent.summary}</p>
        </div>
        <CheckCircle2 className="h-5 w-5 shrink-0 text-teal-600" aria-label="Analysis available" />
      </div>
    </article>
  );

  return (
    <main className="agent-page space-y-6">
      <section className="agent-hero">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="agent-hero-icon"><Sparkles className="h-6 w-6" /></span>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-violet-700">Your personal wellness team</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Multi-Agent AI</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                Four specialists review your lifestyle check-in. Their insights are brought together to create one clear summary.
              </p>
            </div>
          </div>
          <button
            onClick={onReanalyze}
            disabled={analyzing}
            className="agent-action inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${analyzing ? 'animate-spin' : ''}`} />
            {analyzing ? 'Reviewing check-in…' : 'Run analysis'}
          </button>
        </div>
      </section>

      <section aria-labelledby="specialists-title">
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-5 w-5 text-violet-700" />
          <h3 id="specialists-title" className="text-lg font-bold text-slate-900">Your AI specialists</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {specialistAgents.map(renderAgent)}
        </div>
        {specialistAgents.length === 0 && (
          <div className="agent-empty">Your specialist results will appear here after an analysis.</div>
        )}
      </section>

      {finalAgent && (
        <section className="agent-summary">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-700" />
            <h3 className="text-lg font-bold text-slate-900">Your combined insight</h3>
          </div>
          <p className="mt-2 text-sm leading-7 text-slate-700">{finalAgent.summary}</p>
          {finalAgent.keyFindings.length > 0 && (
            <ul className="mt-3 space-y-2">
              {finalAgent.keyFindings.slice(0, 3).map((finding, index) => (
                <li key={index} className="flex gap-2 text-sm text-slate-700">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <p className="px-1 text-xs leading-5 text-slate-500">
        AI-generated lifestyle insights are for general wellness information and are not a medical diagnosis.
      </p>
    </main>
  );
};
