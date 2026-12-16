import React, { useEffect, useMemo, useRef, useState } from 'react';
import cytoscape, { type Core } from 'cytoscape';
import { Download, Loader2, Network, Search, Share2 } from 'lucide-react';
import { fetchKnowledgeGraphApi } from '../api';
import type {
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  KnowledgeGraphResponse,
  KnowledgeNodeType,
} from '../types';

interface KnowledgeGraphViewProps {
  districts: string[];
  onNavigateToCluster: (clusterId: string) => void;
}

const NODE_COLORS: Record<KnowledgeNodeType, { bg: string; border: string; label: string }> = {
  complaint: { bg: '#38bdf8', border: '#0284c7', label: 'Complaint' },
  category: { bg: '#818cf8', border: '#4f46e5', label: 'Category' },
  department: { bg: '#a78bfa', border: '#7c3aed', label: 'Department' },
  district: { bg: '#2dd4bf', border: '#0d9488', label: 'District' },
  cluster: { bg: '#f59e0b', border: '#d97706', label: 'Cluster' },
  rootCause: { bg: '#fb7185', border: '#e11d48', label: 'Root Cause' },
  intervention: { bg: '#34d399', border: '#059669', label: 'Intervention' },
};

export const KnowledgeGraphView: React.FC<KnowledgeGraphViewProps> = ({
  districts,
  onNavigateToCluster,
}) => {
  const [districtFilter, setDistrictFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [layoutMode, setLayoutMode] = useState<'cose' | 'breadthfirst' | 'circle'>('cose');
  const [enabledTypes, setEnabledTypes] = useState<Record<KnowledgeNodeType, boolean>>({
    complaint: true,
    category: true,
    department: true,
    district: true,
    cluster: true,
    rootCause: true,
    intervention: true,
  });

  const [graphData, setGraphData] = useState<KnowledgeGraphResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedNode, setSelectedNode] = useState<KnowledgeGraphNode | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<KnowledgeGraphEdge | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);

  const loadGraph = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchKnowledgeGraphApi({
        district: districtFilter,
        search: searchQuery.trim() || undefined,
      });
      setGraphData(res);
      setSelectedNode(res.nodes[0] || null);
      setSelectedEdge(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load knowledge graph.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [districtFilter]);

  const filteredElements = useMemo(() => {
    if (!graphData) return { nodes: [], edges: [] };
    const visibleNodes = graphData.nodes.filter((n) => enabledTypes[n.type]);
    const idSet = new Set(visibleNodes.map((n) => n.id));
    const visibleEdges = graphData.edges.filter(
      (e) => idSet.has(e.source) && idSet.has(e.target),
    );
    return { nodes: visibleNodes, edges: visibleEdges };
  }, [graphData, enabledTypes]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || loading) return;

    const elements = [
      ...filteredElements.nodes.map((n) => ({
        data: {
          id: n.id,
          label: n.label.length > 26 ? `${n.label.slice(0, 24)}…` : n.label,
          nodeType: n.type,
          bg: NODE_COLORS[n.type]?.bg || '#38bdf8',
          border: NODE_COLORS[n.type]?.border || '#0284c7',
        },
      })),
      ...filteredElements.edges.map((e) => ({
        data: {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.relationship,
        },
      })),
    ];

    const cy = cytoscape({
      container,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(bg)',
            'border-color': 'data(border)',
            'border-width': 2,
            label: 'data(label)',
            color: '#0f172a',
            'font-size': '10px',
            'font-weight': 600,
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'text-background-color': '#f8fafc',
            'text-background-opacity': 0.88,
            'text-background-padding': '2px',
            width: 24,
            height: 24,
          },
        },
        {
          selector: 'node:selected',
          style: {
            'border-color': '#0f172a',
            'border-width': 3,
            width: 30,
            height: 30,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 1.5,
            'line-color': '#94a3b8',
            'target-arrow-color': '#64748b',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': '8px',
            color: '#475569',
            'text-background-color': '#eef3f9',
            'text-background-opacity': 0.85,
            'text-background-padding': '1px',
            'text-rotation': 'autorotate',
          },
        },
        {
          selector: 'edge:selected',
          style: {
            width: 2.5,
            'line-color': '#0284c7',
            'target-arrow-color': '#0284c7',
            color: '#0f172a',
          },
        },
      ],
      layout: {
        name: layoutMode,
        animate: false,
        fit: true,
        padding: 28,
      },
    });

    cy.on('tap', 'node', (ev) => {
      const id = ev.target.id();
      const found = filteredElements.nodes.find((n) => n.id === id) || null;
      setSelectedNode(found);
      setSelectedEdge(null);
    });

    cy.on('tap', 'edge', (ev) => {
      const id = ev.target.id();
      const found = filteredElements.edges.find((e) => e.id === id) || null;
      setSelectedEdge(found);
      setSelectedNode(null);
    });

    cyRef.current = cy;
    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [filteredElements, layoutMode, loading]);

  const handleExportJson = () => {
    if (!graphData) return;
    const blob = new Blob([JSON.stringify(graphData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'samadhan-knowledge-graph.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    if (!cyRef.current) return;
    const dataUrl = cyRef.current.png({ full: true, bg: '#eef3f9' });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'samadhan-knowledge-graph.png';
    a.click();
  };

  return (
    <div className="space-y-6">
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 mb-1">
              <Network className="w-4 h-4" />
              Cytoscape Causal Relationship Graph
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Grievance Root-Cause Knowledge Graph
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Interactive exploration across complaints, categories, departments, districts, clusters, root-cause hypotheses, and interventions
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium neu-btn text-slate-800 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg shadow-sm"
            >
              <Share2 className="w-3.5 h-3.5" />
              Export PNG Snapshot
            </button>
          </div>
        </div>

        {/* Search, District & Layout Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-300/70 items-center">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadGraph();
            }}
            className="md:col-span-5 flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search knowledge graph nodes"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter nodes by district, asset, root cause..."
                className="w-full pl-8 pr-3 py-1.5 text-xs navy-input rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 shadow-sm"
            >
              Filter
            </button>
          </form>

          <div className="md:col-span-3">
            <select
              aria-label="Filter graph by district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs navy-input rounded-lg"
            >
              <option value="All">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4 flex items-center justify-end gap-1.5">
            {(['cose', 'breadthfirst', 'circle'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setLayoutMode(mode)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border capitalize transition-colors ${
                  layoutMode === mode
                    ? 'bg-sky-600 border-sky-600 text-white shadow-sm'
                    : 'neu-btn text-slate-700'
                }`}
              >
                {mode === 'cose' ? 'Force Graph' : mode}
              </button>
            ))}
          </div>
        </div>

        {/* Node Type Toggles */}
        <div className="flex flex-wrap gap-2">
          {(Object.keys(NODE_COLORS) as KnowledgeNodeType[]).map((t) => {
            const active = enabledTypes[t];
            return (
              <button
                key={t}
                type="button"
                onClick={() => setEnabledTypes((prev) => ({ ...prev, [t]: !prev[t] }))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors ${
                  active
                    ? 'neu-btn text-slate-900'
                    : 'bg-slate-200/70 border-slate-300 text-slate-500'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: active ? NODE_COLORS[t].bg : '#94a3b8' }}
                />
                {NODE_COLORS[t].label}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div className="bg-rose-50 border border-rose-300 rounded-xl p-4 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Graph Canvas + Inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 navy-glass rounded-2xl p-4 relative">
          {loading && (
            <div className="absolute inset-0 z-10 bg-white/75 backdrop-blur-xs flex items-center justify-center text-xs text-slate-700 gap-2 rounded-2xl">
              <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
              Building causal knowledge graph...
            </div>
          )}
          <div
            ref={containerRef}
            aria-label="Interactive Knowledge Graph Canvas"
            className="w-full h-[460px] rounded-xl neu-well"
          />
          {graphData && (
            <div className="mt-2 flex flex-wrap items-center justify-between text-[11px] text-slate-600">
              <span>
                Showing {filteredElements.nodes.length} nodes &amp; {filteredElements.edges.length} causal edges
              </span>
              <span>Click any node or edge to inspect evidence &amp; confidence</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 navy-glass rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Node &amp; Relationship Inspector
          </h3>

          {selectedEdge ? (
            <div className="space-y-3 text-xs">
              <div className="px-2.5 py-1 inline-block rounded bg-sky-100 border border-sky-300 text-sky-800 font-mono font-semibold">
                Edge: {selectedEdge.relationship}
              </div>
              <div className="text-slate-700">
                <strong className="text-slate-900">Evidence:</strong> {selectedEdge.evidence}
              </div>
              <div className="text-slate-600 font-mono">
                Confidence Score: {Math.round(selectedEdge.confidenceScore * 100)}%
              </div>
            </div>
          ) : selectedNode ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="px-2 py-0.5 rounded text-[11px] font-semibold text-slate-950"
                  style={{ backgroundColor: NODE_COLORS[selectedNode.type].bg }}
                >
                  {NODE_COLORS[selectedNode.type].label}
                </span>
                {typeof selectedNode.confidenceScore === 'number' && (
                  <span className="font-mono font-semibold text-sky-700">
                    Confidence: {Math.round(selectedNode.confidenceScore * 100)}%
                  </span>
                )}
              </div>
              <div className="text-sm font-semibold text-slate-900">{selectedNode.label}</div>
              {selectedNode.district && (
                <div className="text-slate-700">District: {selectedNode.district}</div>
              )}
              {selectedNode.department && (
                <div className="text-slate-700">Department: {selectedNode.department}</div>
              )}
              <div className="neu-well rounded-xl p-3 space-y-1">
                {Object.entries(selectedNode.meta).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 text-[11px]">
                    <span className="text-slate-600">{k}</span>
                    <span className="text-slate-900 font-mono font-medium text-right">{String(v)}</span>
                  </div>
                ))}
              </div>
              {selectedNode.clusterId && (
                <button
                  type="button"
                  onClick={() => onNavigateToCluster(selectedNode.clusterId!)}
                  className="w-full py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 shadow-sm"
                >
                  Open Linked Cluster Workbench
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              Select any node or causal edge in the graph to inspect its linked evidence and metadata.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
