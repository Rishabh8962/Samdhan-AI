import type {
  ComplaintRecord,
  DepartmentScorecardsResponse,
  DistrictRiskIndicator,
  ForecastPoint,
  GrievanceCluster,
  PredictiveAnalyticsResponse,
  PreventiveIntervention,
  PublicTransparencyResponse,
  WhatIfSimulationRequest,
  WhatIfSimulationResponse,
} from '../src/types';
import {
  analyzeResolutionQualityBatch,
  MP_DISTRICT_COORDS,
  REFERENCE_DATE_MS,
} from './intelligenceEngine';

export function buildPredictiveAnalytics(
  complaints: ComplaintRecord[],
  clusters: GrievanceCluster[],
  horizonDays = 14,
): PredictiveAnalyticsResponse {
  const safeHorizon = Math.max(7, Math.min(30, horizonDays));
  const dailyBuckets: Array<{ date: string; count: number }> = [];

  for (let i = 20; i >= 0; i--) {
    const dt = new Date(REFERENCE_DATE_MS - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const count = complaints.filter((c) => c.registeredAt.slice(0, 10) === dt).length;
    dailyBuckets.push({ date: dt, count });
  }

  const counts = dailyBuckets.map((b) => b.count);
  const mean = counts.reduce((s, v) => s + v, 0) / Math.max(1, counts.length);
  const stdDev = Math.sqrt(
    counts.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / Math.max(1, counts.length),
  );
  const recentAvg = counts.slice(-7).reduce((s, v) => s + v, 0) / 7;
  const priorAvg = counts.slice(0, 7).reduce((s, v) => s + v, 0) / 7;
  const dailySlope = Number(((recentAvg - priorAvg) / 14).toFixed(2));

  const forecastSeries: ForecastPoint[] = [];

  // Recent 10 actual days for continuity
  dailyBuckets.slice(-10).forEach((b) => {
    forecastSeries.push({
      period: b.date.slice(5),
      actual: b.count,
      projected: b.count,
      lower80: b.count,
      upper80: b.count,
      lower95: b.count,
      upper95: b.count,
      isForecast: false,
    });
  });

  // Forecast horizon days
  for (let step = 1; step <= safeHorizon; step++) {
    const dt = new Date(REFERENCE_DATE_MS + step * 24 * 60 * 60 * 1000).toISOString().slice(5, 10);
    const seasonalPulse = Math.sin((step / 7) * Math.PI) * Math.max(0.8, stdDev * 0.25);
    const baseProj = Math.max(2, Math.round(recentAvg + dailySlope * step + seasonalPulse));
    const spread80 = Math.max(2, Math.round(stdDev * 0.9 * Math.sqrt(1 + step / 10)));
    const spread95 = Math.max(3, Math.round(stdDev * 1.45 * Math.sqrt(1 + step / 10)));
    forecastSeries.push({
      period: dt,
      projected: baseProj,
      lower80: Math.max(0, baseProj - spread80),
      upper80: baseProj + spread80,
      lower95: Math.max(0, baseProj - spread95),
      upper95: baseProj + spread95,
      isForecast: true,
    });
  }

  const districtRisks: DistrictRiskIndicator[] = MP_DISTRICT_COORDS.map((coord) => {
    const rows = complaints.filter((c) => c.district === coord.district);
    const repeatCount = rows.filter((c) => c.isRepeat).length;
    const repeatRatePct = rows.length > 0 ? Math.round((repeatCount / rows.length) * 100) : 0;
    const distClusters = clusters.filter((cl) => cl.district === coord.district);
    const maxZ = distClusters.reduce((m, cl) => Math.max(m, cl.anomalyZScore), 0);
    const factor = 0.48 * (safeHorizon / 14) * (1 + Math.min(0.4, maxZ * 0.08));
    const projectedNext14dCount = Math.max(2, Math.round(rows.length * factor));

    let riskTier: DistrictRiskIndicator['riskTier'] = 'Low';
    if (maxZ >= 2.2 || (repeatRatePct >= 70 && rows.length >= 25)) riskTier = 'Critical';
    else if (maxZ >= 1.5 || repeatRatePct >= 55) riskTier = 'Elevated';
    else if (rows.length >= 10) riskTier = 'Moderate';

    const topCl = distClusters.sort((a, b) => b.complaintCount - a.complaintCount)[0];
    return {
      district: coord.district,
      region: coord.region,
      current30dCount: rows.length,
      projectedNext14dCount,
      repeatRatePct,
      anomalyZScore: Number(maxZ.toFixed(2)),
      riskTier,
      primaryDriver: topCl ? topCl.category : rows[0]?.category || 'General Civic Services',
      estimatedConfidencePct: rows.length >= 25 ? 78 : 64,
    };
  }).sort((a, b) => b.anomalyZScore - a.anomalyZScore || b.repeatRatePct - a.repeatRatePct);

  const emergingIssues = clusters
    .slice()
    .sort((a, b) => b.anomalyZScore - a.anomalyZScore)
    .slice(0, 4)
    .map((cl) => {
      const weeks = cl.weeklyTrend;
      const last = weeks[weeks.length - 1]?.count ?? 4;
      const prev = weeks[weeks.length - 2]?.count ?? 2;
      const velocityChangePct =
        prev > 0 ? Math.round(((last - prev) / prev) * 100) : 45;
      return {
        id: cl.id,
        title: cl.title,
        district: cl.district,
        department: cl.department,
        velocityChangePct,
        zScore: cl.anomalyZScore,
        signalType: cl.isAnomaly ? 'Z-Score Surge Anomaly' : 'Sustained Repeat Velocity',
      };
    });

  return {
    estimationDisclaimer:
      'STATISTICAL ESTIMATE ONLY: Forecasts and confidence bands are heuristic projections derived from historical demo-corpus velocity and seasonal weights. They are decision-support signals, not guaranteed outcomes.',
    methodology:
      'Weighted 7-day vs 14-day linear velocity slope + empirical variance spread (80% & 95% intervals) + rolling 4-week Z-score cluster anomaly detection.',
    horizonDays: safeHorizon,
    forecastSeries,
    seasonalPatterns: [
      {
        season: 'Rabi Irrigation Peak (Nov – Feb)',
        months: 'Nov–Feb',
        dominantCategories: ['Electricity & Transformer', 'Drinking Water Supply'],
        relativeLoadIndex: 128,
        explanation:
          'Rural feeder overload during evening irrigation cycles increases 100 KVA transformer trips and groundwater pump starter burnouts.',
      },
      {
        season: 'Summer Water Scarcity (Mar – Jun)',
        months: 'Mar–Jun',
        dominantCategories: ['Drinking Water Supply', 'Tanker & Borewell Dispatch'],
        relativeLoadIndex: 145,
        explanation:
          'Declining water tables trigger recurring handpump, pipeline tail-end pressure, and tanker dispatch grievances.',
      },
      {
        season: 'Monsoon Urban Runoff (Jul – Sep)',
        months: 'Jul–Sep',
        dominantCategories: ['Roads & Drainage', 'Urban Sanitation'],
        relativeLoadIndex: 136,
        explanation:
          'Blocked storm drains and waterlogging repeatedly damage temporary road patchworks across municipal wards.',
      },
    ],
    emergingIssues,
    districtRisks,
  };
}

export function runWhatIfSimulation(
  req: WhatIfSimulationRequest,
  complaints: ComplaintRecord[],
  clusters: GrievanceCluster[],
): WhatIfSimulationResponse {
  const scoped = complaints.filter((c) => {
    if (req.district && req.district !== 'All' && c.district !== req.district) return false;
    if (req.department && req.department !== 'All' && c.department !== req.department) return false;
    return true;
  });

  const activeSet = scoped.length > 0 ? scoped : complaints;
  const baselineWeeklyComplaints = Math.max(4, Math.round(activeSet.length / 4));
  const baselineRepeatCount = activeSet.filter((c) => c.isRepeat).length;
  const baselineRepeatRatePct = Math.round((baselineRepeatCount / Math.max(1, activeSet.length)) * 100);

  const clampedIntensity = Math.max(10, Math.min(100, req.intensityPct || 50));
  const weeks = Math.max(2, Math.min(12, Math.round((req.horizonDays || 28) / 7)));

  let scenarioTitle = '';
  let expectedDeltaPct = 0;
  let assumptions: string[] = [];

  if (req.scenario === 'increase_maintenance') {
    scenarioTitle = 'Increase Preventive Maintenance Crew Allocation';
    expectedDeltaPct = -Math.round(14 + (clampedIntensity / 100) * 28);
    assumptions = [
      `+${clampedIntensity}% proactive field crew capacity directed to top recurring assets`,
      'Temporary patch-only closures replaced by verified permanent component replacement',
      'Assumes 1–2 week mobilization lag before sustained drop stabilizes',
    ];
  } else if (req.scenario === 'schedule_inspection') {
    scenarioTitle = 'Mandatory Pre-Closure Quality Inspection Protocol';
    expectedDeltaPct = -Math.round(10 + (clampedIntensity / 100) * 22);
    assumptions = [
      `${clampedIntensity}% of high-repeat closures undergo automated verification + officer evidence check`,
      'Targets premature closures that historically reopen within 14 days',
      'No new hardware capital expenditure modeled in this scenario',
    ];
  } else if (req.scenario === 'delay_intervention') {
    scenarioTitle = 'Delay Preventive Intervention by 14 Days';
    expectedDeltaPct = Math.round(12 + (clampedIntensity / 100) * 24);
    assumptions = [
      'Current unresolved root-cause clusters remain unmitigated during peak service load',
      'Compounding repeat filings estimated from historical Z-score surge elasticity',
      'Demonstrates cost of inaction versus preventive maintenance',
    ];
  } else {
    const topCl = clusters
      .filter((cl) => (req.district === 'All' || cl.district === req.district))
      .sort((a, b) => b.complaintCount - a.complaintCount)[0];
    scenarioTitle = topCl
      ? `Resolve Top Recurring Cluster (${topCl.id}: ${topCl.district})`
      : 'Resolve Top Recurring Infrastructure Failure';
    expectedDeltaPct = -Math.round(18 + (clampedIntensity / 100) * 26);
    assumptions = [
      `Eliminates primary bottleneck on ${topCl?.affectedInfrastructure || 'targeted service asset'}`,
      `Scoped impact proportional to ${topCl?.complaintCount || 15} linked complaints in cluster`,
      'Assumes adjacent feeder/pipeline infrastructure remains stable',
    ];
  }

  const simulatedWeeklyComplaints = Math.max(
    1,
    Math.round(baselineWeeklyComplaints * (1 + expectedDeltaPct / 100)),
  );
  const simulatedRepeatRatePct = Math.max(
    8,
    Math.min(95, Math.round(baselineRepeatRatePct * (1 + (expectedDeltaPct * 0.75) / 100))),
  );
  const estimatedPreventedComplaints = (baselineWeeklyComplaints - simulatedWeeklyComplaints) * weeks;

  const optimisticPct = expectedDeltaPct - 8;
  const conservativePct = expectedDeltaPct + 7;

  const comparisonSeries = Array.from({ length: weeks }, (_, idx) => {
    const ramp = Math.min(1, (idx + 1) / Math.max(2, Math.ceil(weeks / 2)));
    const baseline = Math.round(baselineWeeklyComplaints * (1 + (idx % 2 === 0 ? 0.04 : -0.02)));
    const simulated = Math.max(
      1,
      Math.round(baseline * (1 + (expectedDeltaPct * ramp) / 100)),
    );
    const spread = Math.max(2, Math.round(baseline * 0.12));
    return {
      week: `Week ${idx + 1}`,
      baseline,
      simulated,
      lowerBound: Math.max(0, simulated - spread),
      upperBound: simulated + spread,
    };
  });

  return {
    simulationDisclaimer:
      'SIMULATED PROJECTION: Outcomes below are heuristic what-if scenario estimates modeled over synthetic demonstration baselines and should not be treated as guaranteed departmental outcomes.',
    scenario: req.scenario,
    scenarioTitle,
    scopeLabel: `${req.district === 'All' ? 'All MP Districts' : req.district} · ${
      req.department === 'All' ? 'All Departments' : req.department
    }`,
    assumptions,
    baselineWeeklyComplaints,
    simulatedWeeklyComplaints,
    baselineRepeatRatePct,
    simulatedRepeatRatePct,
    estimatedPreventedComplaints,
    uncertaintyBounds: {
      optimisticPct,
      expectedPct: expectedDeltaPct,
      conservativePct,
    },
    comparisonSeries,
  };
}

export function buildDepartmentScorecards(
  complaints: ComplaintRecord[],
  clusters: GrievanceCluster[],
  interventions: PreventiveIntervention[],
): DepartmentScorecardsResponse {
  const resQuality = analyzeResolutionQualityBatch(complaints);
  const departments = Array.from(new Set(complaints.map((c) => c.department))).sort();

  const scorecards = departments.map((dept) => {
    const rows = complaints.filter((c) => c.department === dept);
    const repeatComplaints = rows.filter((c) => c.isRepeat).length;
    const resolvedCount = rows.filter((c) => c.status === 'Resolved').length;

    const deptAssessments = resQuality.assessments.filter((a) => a.department === dept);
    const resolutionQualityAvgScore =
      deptAssessments.length > 0
        ? Number(
            (
              deptAssessments.reduce((s, a) => s + a.score, 0) / deptAssessments.length
            ).toFixed(1),
          )
        : 68;
    const ineffectiveClosuresCount = deptAssessments.filter(
      (a) => a.flag === 'Potentially Ineffective',
    ).length;

    const deptClusters = clusters.filter((cl) => cl.department === dept);
    const verifiedClustersCount = deptClusters.filter(
      (cl) => cl.verificationStatus === 'Confirmed' || cl.verificationStatus === 'Verified',
    ).length;

    const deptInterventions = interventions.filter((iv) => iv.department === dept);
    const completedIvs = deptInterventions.filter((iv) =>
      ['Completed', 'Monitoring', 'Verified'].includes(iv.status),
    );
    const avgRepeatReductionPct =
      completedIvs.length > 0
        ? Math.round(
            completedIvs.reduce((s, iv) => s + iv.repeatReductionPct, 0) / completedIvs.length,
          )
        : 0;
    const postInterventionRecurrencePct =
      completedIvs.length > 0 ? Math.max(4, 100 - avgRepeatReductionPct) : 0;

    // Historical comparison: first half vs recent half of timeframe
    const midMs = REFERENCE_DATE_MS - 14 * 24 * 60 * 60 * 1000;
    const priorRows = rows.filter((r) => new Date(r.registeredAt).getTime() < midMs);
    const recentRows = rows.filter((r) => new Date(r.registeredAt).getTime() >= midMs);
    const priorWindowPct =
      priorRows.length > 0
        ? Math.round((priorRows.filter((r) => r.isRepeat).length / priorRows.length) * 100)
        : 0;
    const currentWindowPct =
      recentRows.length > 0
        ? Math.round((recentRows.filter((r) => r.isRepeat).length / recentRows.length) * 100)
        : 0;

    return {
      department: dept,
      shortName: dept.split('(')[0].trim(),
      totalGrievances: rows.length,
      repeatComplaints,
      repeatComplaintPct:
        rows.length > 0 ? Number(((repeatComplaints / rows.length) * 100).toFixed(1)) : 0,
      resolvedPct: rows.length > 0 ? Math.round((resolvedCount / rows.length) * 100) : 0,
      resolutionQualityAvgScore,
      ineffectiveClosuresCount,
      recurringClustersCount: deptClusters.length,
      verifiedClustersCount,
      interventionsTotal: deptInterventions.length,
      interventionsCompleted: completedIvs.length,
      interventionCompletionPct:
        deptInterventions.length > 0
          ? Math.round((completedIvs.length / deptInterventions.length) * 100)
          : 0,
      postInterventionRecurrencePct,
      avgRepeatReductionPct,
      historicalComparison: {
        priorWindowPct,
        currentWindowPct,
        deltaPct: currentWindowPct - priorWindowPct,
      },
    };
  });

  return {
    methodologyNote:
      'Transparent formula: Repeat % = (Repeat + Reopened Filings / Total Analyzed) × 100; Resolution Quality = Weighted Reopening (35%), 14-day Local Recurrence (30%), Closure Specificity (20%), Inspection Evidence (15%).',
    dataLimitationsNote:
      'Department indicators surface systemic bottlenecks for preventive support and resource allocation — NOT punitive or individual officer rankings. Figures reflect synthetic demonstration data.',
    scorecards: scorecards.sort((a, b) => b.totalGrievances - a.totalGrievances),
  };
}

/**
 * STRICT ZERO-PII PUBLIC TRANSPARENCY PAYLOAD
 * Never returns citizen text, phone masks, citizen hashes, officer accounts, or audit trails.
 */
export function buildPublicTransparencyData(
  complaints: ComplaintRecord[],
  clusters: GrievanceCluster[],
  interventions: PreventiveIntervention[],
): PublicTransparencyResponse {
  const verifiedRootCauses = clusters.filter(
    (c) => c.verificationStatus === 'Confirmed' || c.verificationStatus === 'Verified',
  ).length;
  const activePreventiveActions = interventions.filter((i) =>
    ['Approved', 'Action Planned', 'In Progress'].includes(i.status),
  ).length;
  const completedList = interventions.filter((i) =>
    ['Completed', 'Monitoring', 'Verified'].includes(i.status),
  );
  const avgReduction =
    completedList.length > 0
      ? Math.round(
          completedList.reduce((s, i) => s + i.repeatReductionPct, 0) / completedList.length,
        )
      : 0;

  const districtAggregates = MP_DISTRICT_COORDS.map((coord) => {
    const rows = complaints.filter((c) => c.district === coord.district);
    const rep = rows.filter((c) => c.isRepeat).length;
    const catCounts: Record<string, number> = {};
    rows.forEach((r) => {
      catCounts[r.category] = (catCounts[r.category] || 0) + 1;
    });
    const topIssueCategory =
      Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Civic Services';

    return {
      district: coord.district,
      region: coord.region,
      totalGrievances: rows.length,
      repeatRatePct: rows.length > 0 ? Math.round((rep / rows.length) * 100) : 0,
      activeClusters: clusters.filter((cl) => cl.district === coord.district).length,
      topIssueCategory,
    };
  }).sort((a, b) => b.totalGrievances - a.totalGrievances);

  const catTotals = new Map<string, number>();
  complaints.forEach((c) => {
    catTotals.set(c.category, (catTotals.get(c.category) || 0) + 1);
  });
  const totalCount = Math.max(1, complaints.length);
  const categoryBreakdown = Array.from(catTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([category, count]) => ({
      category,
      count,
      sharePct: Number(((count / totalCount) * 100).toFixed(1)),
    }));

  const monthlyTrend: Array<{ label: string; total: number; repeat: number }> = [];
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(REFERENCE_DATE_MS - i * 24 * 60 * 60 * 1000);
    const key = dt.toISOString().slice(0, 10);
    const rows = complaints.filter((c) => c.registeredAt.slice(0, 10) === key);
    monthlyTrend.push({
      label: dt.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
      total: rows.length,
      repeat: rows.filter((r) => r.isRepeat).length,
    });
  }

  return {
    portalDisclaimer:
      'PUBLIC TRANSPARENCY DEMONSTRATION PORTAL: Displays aggregated civic service statistics over synthetic Madhya Pradesh demonstration data. Not an official Government of Madhya Pradesh portal.',
    privacyGuarantee:
      'Strict Anonymization Enforced: Individual complaint narratives, phone numbers, hashes, officer identities, and internal audit logs are never exposed on public endpoints.',
    methodologyNote:
      'District counts represent 30-day rolling aggregates; repeat rates count complaints reopened or linked to recurring service failures.',
    generatedAt: new Date().toISOString(),
    statewideSummary: {
      totalAggregatedGrievances: complaints.length,
      districtsCovered: MP_DISTRICT_COORDS.length,
      recurringClustersMonitored: clusters.length,
      verifiedRootCauses,
      activePreventiveActions,
      completedInterventions: completedList.length,
      avgPostInterventionReductionPct: avgReduction,
    },
    districtAggregates,
    categoryBreakdown,
    monthlyTrend,
  };
}

export function publicTransparencyToCsv(data: PublicTransparencyResponse): string {
  const headers = ['district', 'region', 'totalGrievances', 'repeatRatePct', 'activeClusters', 'topIssueCategory'];
  const rows = data.districtAggregates.map((d) =>
    [d.district, d.region, d.totalGrievances, d.repeatRatePct, d.activeClusters, `"${d.topIssueCategory.replace(/"/g, '""')}"`].join(','),
  );
  return [headers.join(','), ...rows].join('\n');
}
