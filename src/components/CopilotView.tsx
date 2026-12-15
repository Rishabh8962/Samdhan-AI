import React from 'react';
import { Bot, ShieldCheck } from 'lucide-react';
import { CopilotPanel } from './CopilotPanel';

interface CopilotViewProps {
  onNavigateToCluster: (clusterId: string) => void;
}

export const CopilotView: React.FC<CopilotViewProps> = ({ onNavigateToCluster }) => {
  return (
    <div className="space-y-6">
      <section className="navy-glass rounded-xl p-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-300 mb-1">
            <Bot className="w-4 h-4" />
            Samadhan AI 2.0 Bilingual Assistant
          </div>
          <h2 className="text-lg font-semibold text-slate-100">
            AI Governance Copilot &amp; Multilingual Voice Assistant
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Ask operational questions in Hindi or English over authorized district complaints, root-cause hypotheses, and preventive interventions
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 text-[11px] text-slate-300">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          RBAC-Scoped &amp; Citation-Backed
        </div>
      </section>

      <section className="navy-glass rounded-xl p-6">
        <CopilotPanel onNavigateToCluster={onNavigateToCluster} />
      </section>
    </div>
  );
};
