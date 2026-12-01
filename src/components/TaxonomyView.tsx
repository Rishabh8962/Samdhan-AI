import React, { useEffect, useState } from 'react';
import { GitFork, Loader2, Plus, ShieldAlert } from 'lucide-react';
import { createTaxonomyApi, fetchTaxonomy } from '../api';
import type { TaxonomyEntry } from '../types';

interface TaxonomyViewProps {
  canManage: boolean;
}

export const TaxonomyView: React.FC<TaxonomyViewProps> = ({ canManage }) => {
  const [entries, setEntries] = useState<TaxonomyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [deptFilter, setDeptFilter] = useState('All');
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [department, setDepartment] = useState('Public Health Engineering (PHED)');
  const [service, setService] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [complaintType, setComplaintType] = useState('');
  const [rootCausesText, setRootCausesText] = useState('');
  const [aliasesText, setAliasesText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetchTaxonomy()
      .then((res) => setEntries(res.taxonomy))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load taxonomy.'))
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    setError(null);
    try {
      const possibleRootCauses = rootCausesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const legacyAliases = aliasesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await createTaxonomyApi({
        department,
        service,
        category,
        subcategory,
        complaintType,
        possibleRootCauses: possibleRootCauses.length ? possibleRootCauses : ['Unspecified infrastructure bottleneck'],
        legacyAliases,
      });
      setEntries((prev) => [res.entry, ...prev]);
      setService('');
      setCategory('');
      setSubcategory('');
      setComplaintType('');
      setRootCausesText('');
      setAliasesText('');
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add taxonomy entry.');
    } finally {
      setSaving(false);
    }
  };

  const uniqueDepts = Array.from(new Set(entries.map((e) => e.department)));
  const visible = entries.filter((e) => (deptFilter === 'All' ? true : e.department === deptFilter));

  return (
    <div className="space-y-6">
      <section className="glass-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Configurable Grievance &amp; Root-Cause Taxonomy
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Dynamic hierarchical mapping across Department &rarr; Service &rarr; Category &rarr; Subcategory &rarr; Possible Root Causes &amp; Legacy Portal Aliases
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter taxonomy by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="All">All Departments</option>
              {uniqueDepts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            {canManage && (
              <button
                type="button"
                onClick={() => setFormOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-indigo-700 text-white rounded-lg hover:bg-indigo-800"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Taxonomy Rule
              </button>
            )}
          </div>
        </div>

        {formOpen && (
          <form onSubmit={handleAdd} className="bg-white/75 border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-900">New Hierarchical Service Mapping</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input required placeholder="Department" value={department} onChange={(e) => setDepartment(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
              <input required placeholder="Public Service" value={service} onChange={(e) => setService(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
              <input required placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
              <input required placeholder="Subcategory" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required placeholder="Complaint Type" value={complaintType} onChange={(e) => setComplaintType(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
              <input required placeholder="Possible Root Causes (comma-separated)" value={rootCausesText} onChange={(e) => setRootCausesText(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
              <input placeholder="Legacy CM181 Aliases (comma-separated)" value={aliasesText} onChange={(e) => setAliasesText(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded">Cancel</button>
              <button type="submit" disabled={saving} className="px-3.5 py-1.5 text-xs font-medium bg-indigo-700 text-white rounded hover:bg-indigo-800">
                {saving ? 'Saving...' : 'Save Mapping'}
              </button>
            </div>
          </form>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      <section className="glass-surface rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-700" />
            Loading configurable taxonomy...
          </div>
        ) : (
          <div className="divide-y divide-slate-200/70">
            {visible.map((t) => (
              <div key={t.id} className="p-4 space-y-2 hover:bg-white/40 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <GitFork className="w-3.5 h-3.5 text-indigo-700" />
                    <span className="font-mono text-indigo-700">{t.id}</span>
                    <span>{t.department}</span>
                    <span className="text-slate-400">&rarr;</span>
                    <span>{t.service}</span>
                    <span className="text-slate-400">&rarr;</span>
                    <span>{t.category} / {t.subcategory}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">{t.version}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 font-medium">Possible Root Causes: </span>
                    <span className="text-slate-800">{t.possibleRootCauses.join(' · ')}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">Legacy CM181 Aliases: </span>
                    <span className="text-slate-700 font-mono text-[11px]">
                      {t.legacyAliases.length ? t.legacyAliases.join(', ') : 'None'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
