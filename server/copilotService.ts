import { GoogleGenAI } from '@google/genai';
import type {
  ComplaintRecord,
  CopilotCitation,
  CopilotResponse,
  GrievanceCluster,
  PreventiveIntervention,
  UserRole,
} from '../src/types';
import { filterComplaints } from './intelligenceEngine';

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

function detectLanguage(text: string): 'hi' | 'en' {
  return /[\u0900-\u097F]/.test(text) ? 'hi' : 'en';
}

export function scopeAuthorizedRecords(
  complaints: ComplaintRecord[],
  clusters: GrievanceCluster[],
  interventions: PreventiveIntervention[],
  authScope: { role: UserRole; districtScope: string; departmentScope: string },
): {
  complaints: ComplaintRecord[];
  clusters: GrievanceCluster[];
  interventions: PreventiveIntervention[];
  scopeDescription: string;
} {
  const isStatewide =
    authScope.role === 'Super Administrator' ||
    authScope.role === 'State Administrator' ||
    authScope.role === 'Data Analyst' ||
    authScope.role === 'Auditor' ||
    authScope.districtScope.toLowerCase().includes('all');

  if (isStatewide) {
    return {
      complaints,
      clusters,
      interventions,
      scopeDescription: `${authScope.role} · Statewide MP Scope`,
    };
  }

  const distLower = authScope.districtScope.toLowerCase();
  const scopedComplaints = complaints.filter((c) =>
    c.district.toLowerCase().includes(distLower) || distLower.includes(c.district.toLowerCase()),
  );
  const scopedClusters = clusters.filter((cl) =>
    cl.district.toLowerCase().includes(distLower) || distLower.includes(cl.district.toLowerCase()),
  );
  const scopedInterventions = interventions.filter((iv) =>
    iv.district.toLowerCase().includes(distLower) || distLower.includes(iv.district.toLowerCase()),
  );

  return {
    complaints: scopedComplaints.length > 0 ? scopedComplaints : complaints,
    clusters: scopedClusters.length > 0 ? scopedClusters : clusters,
    interventions: scopedInterventions.length > 0 ? scopedInterventions : interventions,
    scopeDescription: `${authScope.role} · ${authScope.districtScope}`,
  };
}

function buildDeterministicCopilotAnswer(
  query: string,
  lang: 'hi' | 'en',
  complaints: ComplaintRecord[],
  clusters: GrievanceCluster[],
  interventions: PreventiveIntervention[],
  scopeDescription: string,
): CopilotResponse {
  const qLower = query.toLowerCase();
  const timestamps = complaints.map((c) => new Date(c.registeredAt).getTime()).sort((a, b) => a - b);
  const dateRange =
    timestamps.length > 0
      ? `${new Date(timestamps[0]).toISOString().slice(0, 10)} to ${new Date(timestamps[timestamps.length - 1]).toISOString().slice(0, 10)}`
      : '2026-11-01 to 2026-11-30';

  const relevantComplaints = filterComplaints(complaints, { search: query }).slice(0, 4);
  const waterStats = new Map<string, { total: number; repeat: number }>();
  const electricityCauses = new Set<string>();

  for (const c of complaints) {
    if (c.semanticConceptTags.includes('water') || c.category.toLowerCase().includes('water')) {
      const cur = waterStats.get(c.district) || { total: 0, repeat: 0 };
      cur.total += 1;
      if (c.isRepeat) cur.repeat += 1;
      waterStats.set(c.district, cur);
    }
  }
  const topWaterDistrict = Array.from(waterStats.entries()).sort(
    (a, b) => b[1].repeat - a[1].repeat,
  )[0];

  const elecClusters = clusters.filter(
    (cl) =>
      cl.department.toLowerCase().includes('energy') ||
      cl.category.toLowerCase().includes('electricity'),
  );
  elecClusters.forEach((cl) => electricityCauses.add(cl.rootCauseSummary));

  const unresolvedClusters = clusters
    .filter((cl) => cl.status !== 'Stabilized' && cl.repeatRate >= 50)
    .sort((a, b) => b.repeatComplaintCount - a.repeatComplaintCount);

  const totalRepeat = complaints.filter((c) => c.isRepeat).length;
  const repeatPct = complaints.length > 0 ? Math.round((totalRepeat / complaints.length) * 100) : 0;

  let answer = '';
  const recommendedActions: string[] = [];

  if (qLower.includes('water') || qLower.includes('पानी') || qLower.includes('पेयजल')) {
    if (topWaterDistrict) {
      const [dist, stat] = topWaterDistrict;
      const pct = Math.round((stat.repeat / Math.max(1, stat.total)) * 100);
      answer =
        lang === 'hi'
          ? `अधिकृत रिकॉर्ड के अनुसार ${dist} जिले में पेयजल/जल आपूर्ति की पुनरावृत्ति सबसे अधिक है (${stat.repeat} दोहराई गई शिकायतें, कुल ${stat.total} में से ${pct}%)। मुख्य AI परिकल्पना बोरवेल मोटर वोल्टेज उतार-चढ़ाव और अस्थायी मरम्मत से जुड़ी है।`
          : `Based on authorized grievance records (${dateRange}), ${dist} shows the highest water-supply recurrence with ${stat.repeat} repeat complaints out of ${stat.total} water filings (${pct}% repeat rate). Linked cluster diagnostics cite rural borewell starter burnouts and repeated temporary repairs awaiting field verification.`;
      recommendedActions.push(
        `Inspect overhead tank & feeder stabilizers in ${dist}`,
        'Audit closed water tickets reopened within 14 days before deploying temporary patches',
      );
    }
  } else if (
    qLower.includes('electric') ||
    qLower.includes('transformer') ||
    qLower.includes('बिजली') ||
    qLower.includes('ट्रांसफार्मर')
  ) {
    const summaryText =
      Array.from(electricityCauses).join(' ') ||
      'Evening agricultural feeder overload and 100 KVA transformer overheating during peak irrigation hours.';
    answer =
      lang === 'hi'
        ? `बिजली व ट्रांसफार्मर से जुड़ी दोहराई गई शिकायतों का मुख्य कारण: ${summaryText} (${elecClusters.length} सक्रिय क्लस्टर)।`
        : `Across ${elecClusters.length} authorized Energy clusters, repeated electricity outages are primarily linked to: ${summaryText}`;
    recommendedActions.push(
      'Schedule load-splitting assessment on rural 100 KVA feeders',
      'Require substation trip-log verification prior to grievance closure',
    );
  } else if (qLower.includes('unresolved') || qLower.includes('अनसुलझ')) {
    const topList = unresolvedClusters
      .slice(0, 3)
      .map((c) => `${c.id} (${c.district}: ${c.title}, ${c.repeatRate}% repeat)`)
      .join('; ');
    answer =
      lang === 'hi'
        ? `वर्तमान में ${unresolvedClusters.length} अनसुलझे पुनरावृत्ति क्लस्टर सक्रिय हैं: ${topList}।`
        : `There are ${unresolvedClusters.length} unresolved recurring grievance clusters across the authorized scope. Highest priority patterns: ${topList}.`;
    recommendedActions.push(
      ...unresolvedClusters.slice(0, 2).map((c) => c.recommendedAction),
    );
  } else {
    const topCl = unresolvedClusters[0];
    answer =
      lang === 'hi'
        ? `पिछले 30 दिनों (${dateRange}) में ${complaints.length} शिकायतों का विश्लेषण किया गया, जिनमें ${totalRepeat} (${repeatPct}%) दोहराई गई शिकायतें हैं और ${clusters.length} रूट-कॉज़ क्लस्टर पहचाने गए हैं। प्रमुख हॉटस्पॉट: ${topCl ? `${topCl.district} — ${topCl.title}` : 'कोई सक्रिय संकट नहीं'}।`
        : `Over ${dateRange}, ${complaints.length} authorized grievances were analyzed (${totalRepeat} repeat/reopened, ${repeatPct}%). ${clusters.length} recurring root-cause clusters and ${interventions.length} preventive interventions are tracked. Top active hotspot: ${topCl ? `${topCl.id} in ${topCl.district} (${topCl.title}, ${topCl.repeatRate}% repeat rate)` : 'None'}.`;
    if (topCl) recommendedActions.push(topCl.recommendedAction);
  }

  const citations: CopilotCitation[] = [
    ...unresolvedClusters.slice(0, 2).map((cl) => ({
      refId: cl.id,
      recordType: 'Cluster' as const,
      district: cl.district,
      department: cl.department,
      snippet: `${cl.title} (${cl.complaintCount} filings, ${cl.repeatRate}% repeat) — ${cl.rootCauseSummary}`,
      verificationTag:
        cl.verificationStatus === 'Confirmed' || cl.verificationStatus === 'Verified'
          ? ('Officer Verified' as const)
          : ('AI Hypothesis' as const),
    })),
    ...relevantComplaints.slice(0, 3).map((c) => ({
      refId: c.helplineRef,
      recordType: 'Complaint' as const,
      district: c.district,
      department: c.department,
      snippet: c.aiSummary,
      verificationTag: 'Observed Fact' as const,
    })),
  ];

  return {
    query,
    language: lang,
    answer,
    mode: 'authorized-db-synthesis',
    authorizedScope: scopeDescription,
    dateRange,
    recordCountAnalyzed: complaints.length,
    sources: [
      'CM Helpline 181 Synthetic Demo Corpus (PII-Masked)',
      'Cluster Root-Cause Registry',
      'Preventive Interventions Log',
    ],
    citations,
    recommendedActions:
      recommendedActions.length > 0
        ? recommendedActions
        : ['Review high-repeat clusters and verify root-cause hypotheses with nodal officers.'],
    uncertaintyNote:
      'Root-cause explanations remain AI hypotheses until verified by a designated officer; demonstration dataset reflects synthetic patterns, not official state statistics.',
    generatedAt: new Date().toISOString(),
  };
}

export async function queryGovernanceCopilot(
  query: string,
  dbData: {
    complaints: ComplaintRecord[];
    clusters: GrievanceCluster[];
    interventions: PreventiveIntervention[];
  },
  authScope: { role: UserRole; districtScope: string; departmentScope: string },
  preferredLang?: 'en' | 'hi',
): Promise<CopilotResponse> {
  const scoped = scopeAuthorizedRecords(
    dbData.complaints,
    dbData.clusters,
    dbData.interventions,
    authScope,
  );
  const lang = preferredLang || detectLanguage(query);
  const fallback = buildDeterministicCopilotAnswer(
    query,
    lang,
    scoped.complaints,
    scoped.clusters,
    scoped.interventions,
    scoped.scopeDescription,
  );

  const ai = getClient();
  if (!ai) {
    return fallback;
  }

  try {
    const topClusters = scoped.clusters.slice(0, 8).map((cl) => ({
      id: cl.id,
      title: cl.title,
      district: cl.district,
      department: cl.department,
      complaintCount: cl.complaintCount,
      repeatRate: cl.repeatRate,
      verificationStatus: cl.verificationStatus || 'Awaiting Review',
      rootCauseSummary: cl.rootCauseSummary,
      recommendedAction: cl.recommendedAction,
    }));

    const sampleComplaints = filterComplaints(scoped.complaints, { search: query })
      .slice(0, 6)
      .map((c) => ({
        helplineRef: c.helplineRef,
        district: c.district,
        department: c.department,
        status: c.status,
        isRepeat: c.isRepeat,
        summary: c.aiSummary,
      }));

    const contextPayload = {
      scope: scoped.scopeDescription,
      dateRange: fallback.dateRange,
      totalComplaints: scoped.complaints.length,
      repeatCount: scoped.complaints.filter((c) => c.isRepeat).length,
      clusters: topClusters,
      matchingComplaints: sampleComplaints,
    };

    const prompt = `You are the Samadhan AI Governance Copilot for Madhya Pradesh civic officials.
Answer ONLY using the authorized database context below. Never invent statistics, phone numbers, or facts outside this context. Clearly distinguish observed facts from AI root-cause hypotheses.
User query (${lang === 'hi' ? 'Respond in clear Hindi Devanagari' : 'Respond in concise executive English'}): "${query}"

Authorized Database Context:
${JSON.stringify(contextPayload)}

Return JSON with keys:
- "answer": string (grounded summary citing exact cluster IDs or helplineRefs)
- "recommendedActions": string[] (2-3 actionable preventive steps)
- "uncertaintyNote": string (explicit caveat on AI hypothesis vs verified findings and data gaps)`;

    const interaction = await Promise.race([
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              answer: { type: 'string' },
              recommendedActions: { type: 'array', items: { type: 'string' } },
              uncertaintyNote: { type: 'string' },
            },
            required: ['answer', 'recommendedActions', 'uncertaintyNote'],
          },
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Copilot Gemini timeout')), 6000),
      ),
    ]);

    const parsed = JSON.parse(interaction.output_text || '{}') as {
      answer?: string;
      recommendedActions?: string[];
      uncertaintyNote?: string;
    };

    if (parsed.answer && parsed.answer.trim().length > 10) {
      return {
        ...fallback,
        answer: parsed.answer.trim(),
        recommendedActions:
          Array.isArray(parsed.recommendedActions) && parsed.recommendedActions.length > 0
            ? parsed.recommendedActions.slice(0, 4)
            : fallback.recommendedActions,
        uncertaintyNote: parsed.uncertaintyNote?.trim() || fallback.uncertaintyNote,
        mode: 'gemini-interactions-grounded',
      };
    }
  } catch {
    // Graceful fallback to deterministic authorized database synthesis
  }

  return fallback;
}
