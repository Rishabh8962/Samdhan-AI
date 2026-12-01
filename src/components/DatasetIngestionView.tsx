import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Loader2,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { fetchDatasetImports, importDatasetBatchApi } from '../api';
import type { ImportJobRecord } from '../types';

interface DatasetIngestionViewProps {
  canIngest: boolean;
  onDataMutated: () => void;
}

const SAMPLE_CSV = `helplineRef,district,department,status,phone,description
CM181-2026-99001,Bhopal,Public Health Engineering (PHED),Reopened,9826055112,Kolar Road Sector C mein 4 din se narmada pipe line band hai aur ganda pani aa raha hai.
CM181-2026-99002,Indore,Urban Development & Municipal,Open,9425011882,Ward 14 Vijay Nagar storm drain overflow causing repeated waterlogging near school gate.
CM181-2026-99003,Sagar,Energy & Power Distribution,Reopened,9893221904,Khurai feeder 100 KVA transformer tripped third time in 5 days during evening load.`;

export const DatasetIngestionView: React.FC<DatasetIngestionViewProps> = ({
  canIngest,
  onDataMutated,
}) => {
  const [fileName, setFileName] = useState('mp-cm181-batch.csv');
  const [format, setFormat] = useState<'CSV' | 'JSON'>('CSV');
  const [content, setContent] = useState(SAMPLE_CSV);
  const [colDesc, setColDesc] = useState('description');
  const [colDist, setColDist] = useState('district');
  const [colDept, setColDept] = useState('department');
  const [colRef, setColRef] = useState('helplineRef');
  const [colPhone, setColPhone] = useState('phone');
  const [colStatus, setColStatus] = useState('status');

  const [imports, setImports] = useState<ImportJobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [lastJob, setLastJob] = useState<ImportJobRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const res = await fetchDatasetImports();
      setImports(res.imports);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load import jobs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setFormat(file.name.toLowerCase().endsWith('.json') ? 'JSON' : 'CSV');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setContent(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canIngest) return;
    setImporting(true);
    setError(null);
    setLastJob(null);
    try {
      const res = await importDatasetBatchApi({
        fileName: fileName.trim() || 'batch-upload.csv',
        format,
        content,
        columnMap: {
          description: colDesc,
          district: colDist,
          department: colDept,
          helplineRef: colRef,
          phone: colPhone,
          status: colStatus,
        },
      });
      setLastJob(res.job);
      setImports((prev) => [res.job, ...prev]);
      onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch dataset import failed.');
    } finally {
      setImporting(false);
    }
  };

  const previewLines = content.trim().split(/\r?\n/).slice(0, 6);

  return (
    <div className="space-y-6">
      <section className="glass-surface rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Dataset Ingestion &amp; Batch Normalization
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Upload CSV or JSON grievance batches with flexible column mapping, automated PII redaction, duplicate skipping, and bilingual clustering
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Upload CSV / JSON File
            <input
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleFileSelect}
              className="sr-only"
            />
          </label>
        </div>

        <form onSubmit={handleImportSubmit} className="space-y-4 pt-2 border-t border-slate-200/80">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ds-fname" className="block text-[11px] font-medium text-slate-600 mb-1">
                Dataset Label / File Name
              </label>
              <input
                id="ds-fname"
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="ds-format" className="block text-[11px] font-medium text-slate-600 mb-1">
                Format
              </label>
              <select
                id="ds-format"
                value={format}
                onChange={(e) => setFormat(e.target.value as 'CSV' | 'JSON')}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
              >
                <option value="CSV">CSV (Comma-Separated)</option>
                <option value="JSON">JSON Array</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  setFormat('CSV');
                  setFileName('mp-cm181-sample.csv');
                  setContent(SAMPLE_CSV);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md hover:bg-indigo-100"
              >
                Load Bilingual Sample CSV
              </button>
            </div>
          </div>

          {/* Column Mapping */}
          <div className="bg-white/65 border border-white rounded-lg p-3.5">
            <div className="text-[11px] font-semibold text-slate-700 mb-2">
              Source Column Mapping
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div>
                <label htmlFor="map-desc" className="block text-[10px] text-slate-500">Description *</label>
                <input id="map-desc" value={colDesc} onChange={(e) => setColDesc(e.target.value)} className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded" />
              </div>
              <div>
                <label htmlFor="map-dist" className="block text-[10px] text-slate-500">District</label>
                <input id="map-dist" value={colDist} onChange={(e) => setColDist(e.target.value)} className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded" />
              </div>
              <div>
                <label htmlFor="map-dept" className="block text-[10px] text-slate-500">Department</label>
                <input id="map-dept" value={colDept} onChange={(e) => setColDept(e.target.value)} className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded" />
              </div>
              <div>
                <label htmlFor="map-ref" className="block text-[10px] text-slate-500">Ticket ID</label>
                <input id="map-ref" value={colRef} onChange={(e) => setColRef(e.target.value)} className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded" />
              </div>
              <div>
                <label htmlFor="map-phone" className="block text-[10px] text-slate-500">Phone (Masked)</label>
                <input id="map-phone" value={colPhone} onChange={(e) => setColPhone(e.target.value)} className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded" />
              </div>
              <div>
                <label htmlFor="map-status" className="block text-[10px] text-slate-500">Status</label>
                <input id="map-status" value={colStatus} onChange={(e) => setColStatus(e.target.value)} className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded" />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="ds-content" className="block text-[11px] font-medium text-slate-600 mb-1">
              Payload Content (Paste CSV / JSON or upload above)
            </label>
            <textarea
              id="ds-content"
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
            />
          </div>

          {/* Live Preview */}
          <div className="bg-slate-900/90 text-slate-200 rounded-lg p-3 text-[11px] font-mono overflow-x-auto">
            <div className="text-slate-400 mb-1">Ingestion Preview ({previewLines.length} lines shown)</div>
            {previewLines.map((line, i) => (
              <div key={i} className="truncate">{line}</div>
            ))}
          </div>

          {error && (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {lastJob && (
            <div role="status" className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-xs text-emerald-950 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                Import {lastJob.id} Completed ({lastJob.status})
              </div>
              <div>
                Accepted: <strong>{lastJob.acceptedRows}</strong> &middot; Duplicates skipped:{' '}
                <strong>{lastJob.duplicateRows}</strong> &middot; PII redacted:{' '}
                <strong>{lastJob.piiRedactedCount}</strong> &middot; Rejected:{' '}
                <strong>{lastJob.rejectedRows}</strong>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            {!canIngest && (
              <span className="text-xs text-amber-800">
                Read-only role active: switch to an Officer, Analyst, or Admin role to execute imports.
              </span>
            )}
            <button
              type="submit"
              disabled={!canIngest || importing || !content.trim()}
              className="ml-auto inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-indigo-700 text-white rounded-lg hover:bg-indigo-800 disabled:opacity-50"
            >
              {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
              {importing ? 'Normalizing & Clustering...' : 'Execute Batch Import'}
            </button>
          </div>
        </form>
      </section>

      {/* Import History */}
      <section className="glass-surface rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-indigo-700" />
          <h3 className="text-sm font-semibold text-slate-900">Import Audit History ({imports.length})</h3>
        </div>
        {loading ? (
          <div className="p-6 text-center text-xs text-slate-500">Loading import jobs...</div>
        ) : imports.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No batch imports executed yet in this session.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-4">Job ID</th>
                  <th className="py-2.5 px-4">File</th>
                  <th className="py-2.5 px-4">Imported By</th>
                  <th className="py-2.5 px-4 text-right">Accepted</th>
                  <th className="py-2.5 px-4 text-right">Duplicates</th>
                  <th className="py-2.5 px-4 text-right">PII Redacted</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {imports.map((j) => (
                  <tr key={j.id}>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{j.id}</td>
                    <td className="py-2.5 px-4">{j.fileName} ({j.format})</td>
                    <td className="py-2.5 px-4 text-slate-600">{j.importedBy}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{j.acceptedRows}/{j.totalRows}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{j.duplicateRows}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{j.piiRedactedCount}</td>
                    <td className="py-2.5 px-4 font-semibold text-emerald-700">{j.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
