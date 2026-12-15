import type {
  ComplaintRecord,
  GrievanceCluster,
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  KnowledgeGraphResponse,
  PreventiveIntervention,
} from '../src/types';

export function buildKnowledgeGraph(
  complaints: ComplaintRecord[],
  clusters: GrievanceCluster[],
  interventions: PreventiveIntervention[],
  options?: {
    district?: string;
    clusterId?: string;
    search?: string;
  },
): KnowledgeGraphResponse {
  const nodesMap = new Map<string, KnowledgeGraphNode>();
  const edgesMap = new Map<string, KnowledgeGraphEdge>();

  const addNode = (node: KnowledgeGraphNode) => {
    if (!nodesMap.has(node.id)) {
      nodesMap.set(node.id, node);
    }
  };

  const addEdge = (edge: KnowledgeGraphEdge) => {
    if (!edgesMap.has(edge.id)) {
      edgesMap.set(edge.id, edge);
    }
  };

  let targetClusters = clusters.slice();
  if (options?.district && options.district !== 'All') {
    targetClusters = targetClusters.filter((cl) => cl.district === options.district);
  }
  if (options?.clusterId && options.clusterId !== 'All') {
    targetClusters = targetClusters.filter((cl) => cl.id === options.clusterId);
  }
  if (options?.search && options.search.trim().length > 0) {
    const q = options.search.toLowerCase().trim();
    targetClusters = targetClusters.filter(
      (cl) =>
        cl.title.toLowerCase().includes(q) ||
        cl.district.toLowerCase().includes(q) ||
        cl.department.toLowerCase().includes(q) ||
        cl.rootCauseSummary.toLowerCase().includes(q) ||
        cl.category.toLowerCase().includes(q),
    );
  }

  targetClusters = targetClusters.slice(0, 8);
  let complaintsSampled = 0;

  for (const cl of targetClusters) {
    const distNodeId = `DIST:${cl.district}`;
    const deptNodeId = `DEPT:${cl.department}`;
    const catNodeId = `CAT:${cl.category}`;
    const clNodeId = `CL:${cl.id}`;
    const rcNodeId = `RC:${cl.id}`;

    const confScore =
      cl.confidenceLevel === 'High' ? 91 : cl.confidenceLevel === 'Medium' ? 76 : 61;

    addNode({
      id: distNodeId,
      label: cl.district,
      type: 'district',
      district: cl.district,
      meta: { district: cl.district, blockOrWard: cl.blockOrWard },
    });

    addNode({
      id: deptNodeId,
      label: cl.department.split('(')[0].trim(),
      type: 'department',
      department: cl.department,
      meta: { fullName: cl.department },
    });

    addNode({
      id: catNodeId,
      label: cl.category,
      type: 'category',
      meta: { category: cl.category },
    });

    addNode({
      id: clNodeId,
      label: `${cl.id}: ${cl.title.slice(0, 34)}${cl.title.length > 34 ? '…' : ''}`,
      type: 'cluster',
      district: cl.district,
      department: cl.department,
      clusterId: cl.id,
      severity: cl.severity,
      confidenceScore: confScore,
      meta: {
        complaintCount: cl.complaintCount,
        repeatRatePct: cl.repeatRate,
        anomalyZScore: cl.anomalyZScore,
        status: cl.status,
      },
    });

    addNode({
      id: rcNodeId,
      label: `${cl.affectedInfrastructure} Hypothesis`,
      type: 'rootCause',
      district: cl.district,
      department: cl.department,
      clusterId: cl.id,
      confidenceScore: confScore,
      meta: {
        summary: cl.rootCauseSummary,
        verificationStatus: cl.verificationStatus || 'Awaiting Review',
        infrastructure: cl.affectedInfrastructure,
      },
    });

    addEdge({
      id: `${clNodeId}->${distNodeId}`,
      source: clNodeId,
      target: distNodeId,
      relationship: 'LOCATED_IN',
      evidence: `${cl.complaintCount} grievances anchored in ${cl.district} (${cl.blockOrWard}).`,
      confidenceScore: 99,
    });

    addEdge({
      id: `${clNodeId}->${deptNodeId}`,
      source: clNodeId,
      target: deptNodeId,
      relationship: 'ASSIGNED_TO',
      evidence: `Line department owner: ${cl.department}.`,
      confidenceScore: 98,
    });

    addEdge({
      id: `${clNodeId}->${catNodeId}`,
      source: clNodeId,
      target: catNodeId,
      relationship: 'BELONGS_TO_CATEGORY',
      evidence: `Classified under service category ${cl.category}.`,
      confidenceScore: 95,
    });

    addEdge({
      id: `${clNodeId}->${rcNodeId}`,
      source: clNodeId,
      target: rcNodeId,
      relationship: 'HYPOTHESIZED_CAUSE',
      evidence: cl.rootCauseEvidence[0] || cl.rootCauseSummary,
      confidenceScore: confScore,
    });

    // Link up to 3 representative citizen complaints per cluster
    const linkedComplaints = complaints.filter((c) => c.clusterId === cl.id).slice(0, 3);
    for (const c of linkedComplaints) {
      complaintsSampled++;
      const cmpNodeId = `CMP:${c.id}`;
      addNode({
        id: cmpNodeId,
        label: c.helplineRef,
        type: 'complaint',
        district: c.district,
        department: c.department,
        clusterId: cl.id,
        severity: c.severity,
        meta: {
          summary: c.aiSummary,
          status: c.status,
          repeatCount: c.repeatCount,
          language: c.language,
        },
      });
      addEdge({
        id: `${cmpNodeId}->${clNodeId}`,
        source: cmpNodeId,
        target: clNodeId,
        relationship: c.isRepeat ? 'REPEAT_MEMBER' : 'CLUSTER_MEMBER',
        evidence: `Matched via ${c.semanticConceptTags.join(', ') || c.category} (${c.repeatCount}x filing).`,
        confidenceScore: c.isRepeat ? 92 : 84,
      });
      addEdge({
        id: `${cmpNodeId}->${catNodeId}`,
        source: cmpNodeId,
        target: catNodeId,
        relationship: 'CATEGORIZED_AS',
        evidence: `${c.service} · ${c.category}`,
        confidenceScore: 94,
      });
    }

    // Link preventive interventions addressing this root cause
    const linkedIvs = interventions.filter((iv) => iv.clusterId === cl.id);
    for (const iv of linkedIvs) {
      const ivNodeId = `IV:${iv.id}`;
      addNode({
        id: ivNodeId,
        label: `${iv.id}: ${iv.title.slice(0, 30)}${iv.title.length > 30 ? '…' : ''}`,
        type: 'intervention',
        district: iv.district,
        department: iv.department,
        clusterId: cl.id,
        meta: {
          status: iv.status,
          nodalOfficer: iv.nodalOfficer,
          repeatReductionPct: iv.repeatReductionPct,
        },
      });
      addEdge({
        id: `${rcNodeId}->${ivNodeId}`,
        source: rcNodeId,
        target: ivNodeId,
        relationship: 'MITIGATED_BY',
        evidence: `Preventive action status: ${iv.status} (${iv.repeatReductionPct}% repeat drop).`,
        confidenceScore: iv.status === 'Completed' || iv.status === 'Verified' ? 95 : 80,
      });
    }
  }

  return {
    nodes: Array.from(nodesMap.values()),
    edges: Array.from(edgesMap.values()),
    stats: {
      totalNodes: nodesMap.size,
      totalEdges: edgesMap.size,
      clustersRepresented: targetClusters.length,
      complaintsSampled,
    },
  };
}
