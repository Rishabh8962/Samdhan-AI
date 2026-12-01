import type {
  ComplaintRecord,
  GrievanceCluster,
  LanguageCode,
  SeverityLevel,
} from '../src/types';

export interface LocalAnalyzedComplaint {
  language: LanguageCode;
  normalizedText: string;
  translatedText: string;
  aiSummary: string;
  department: string;
  category: string;
  service: string;
  district: string;
  blockOrWard: string;
  villageOrLocality: string;
  severity: SeverityLevel;
  entities: {
    infrastructureAsset: string;
    problemType: string;
    locationDetail: string;
    recurringSignal: boolean;
    mentionedDates: string[];
  };
  embedding: number[];
}

const MP_DISTRICTS = [
  'Bhopal',
  'Indore',
  'Gwalior',
  'Jabalpur',
  'Ujjain',
  'Sagar',
  'Rewa',
  'Satna',
  'Sehore',
  'Vidisha',
  'Dewas',
  'Chhindwara',
];

const HINGLISH_MARKERS = [
  'nahi',
  'mein',
  'hai',
  'rahi',
  'raha',
  'pani',
  'bijli',
  'sadak',
  'pichle',
  'bar-bar',
  'baad',
  'kharaab',
  'kharab',
  'band',
  'nala',
  'paani',
  'ho',
  'se',
];

export function detectComplaintLanguage(text: string): LanguageCode {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasLatin = /[a-zA-Z]/.test(text);
  if (hasDevanagari && !hasLatin) return 'hi';
  if (hasDevanagari && hasLatin) return 'hi-en';
  const lower = text.toLowerCase();
  const hinglishHits = HINGLISH_MARKERS.filter((m) =>
    new RegExp(`\\b${m}\\b`, 'i').test(lower),
  ).length;
  if (hinglishHits >= 2) return 'hi-en';
  return 'en';
}

export function buildLocalConceptEmbedding(text: string): number[] {
  const lower = text.toLowerCase();
  const has = (terms: string[]) => (terms.some((t) => lower.includes(t)) ? 1 : 0);

  // Matches the 12-dimensional concept embedding space in seedData.ts
  const weights = [
    has(['पानी', 'पेयजल', 'हैंडपंप', 'नल', 'बोरवेल', 'टैंकर', 'water', 'pani', 'paani', 'handpump', 'borewell', 'tanker', 'pipeline']),
    has(['बिजली', 'ट्रांसफार्मर', 'वोल्टेज', 'कटौती', 'विद्युत', 'electricity', 'bijli', 'transformer', 'voltage', 'feeder', 'outage', 'power']),
    has(['सड़क', 'गड्ढे', 'नाली', 'जलभराव', 'रोड', 'road', 'sadak', 'pothole', 'drain', 'waterlogging', 'culvert']),
    has(['अस्पताल', 'दवा', 'डॉक्टर', 'स्वास्थ्य', 'पीएचसी', 'hospital', 'doctor', 'medicine', 'vaccine', 'phc', 'chc']),
    has(['राशन', 'पीडीएस', 'अनाज', 'बायोमेट्रिक', 'ration', 'pds', 'biometric', 'wheat', 'grain']),
    has(['नामांतरण', 'खसरा', 'पटवारी', 'जमीन', 'सीमांकन', 'mutation', 'khasra', 'patwari', 'land', 'revenue']),
    has(['स्कूल', 'शिक्षक', 'विद्यालय', 'मध्याह्न', 'school', 'teacher', 'mid-day', 'scholarship']),
    has(['कचरा', 'सफाई', 'स्ट्रीट लाइट', 'सीवर', 'garbage', 'sanitation', 'street light', 'sewer', 'waste']),
    has(['गांव', 'ग्राम', 'gram', 'village', 'gaon', 'panchayat', 'rural', 'tehsil']),
    has(['वार्ड', 'कॉलोनी', 'नगर', 'ward', 'sector', 'colony', 'urban', 'municipal', 'nagar']),
    has(['नहीं', 'बंद', 'खराब', 'टूटा', 'जला', 'no ', 'outage', 'failed', 'burned', 'tripped', 'band', 'choke', 'broken']),
    has(['बार-बार', 'फिर', 'पिछले', 'पुनः', 'दोबारा', 'repeat', 'again', 'reopened', 'multiple', 'days', 'bar-bar', 'pichle']),
  ];
  const norm = Math.sqrt(weights.reduce((s, w) => s + w * w, 0)) || 1;
  return weights.map((w) => Number((w / norm).toFixed(4)));
}

export function analyzeComplaintLocally(
  rawText: string,
  hints?: { district?: string; department?: string },
): LocalAnalyzedComplaint {
  const language = detectComplaintLanguage(rawText);
  const lower = rawText.toLowerCase();

  let department = hints?.department || 'PHE (Drinking Water)';
  let category = 'Drinking Water Supply';
  let service = 'Nal Jal Yojana / Rural Piped Water';
  let infrastructureAsset = 'Local drinking water pipeline & borewell';
  let problemType = 'Water Supply Disruption';

  if (/बिजली|ट्रांसफार्मर|वोल्टेज|bijli|transformer|voltage|feeder|power|outage/.test(lower)) {
    department = hints?.department || 'Energy (MPMKVVCL)';
    category = 'Electricity & Transformer';
    service = 'Rural & Agricultural Feeder Supply';
    infrastructureAsset = '100 KVA Distribution Transformer & LT Feeder';
    problemType = 'Transformer Failure / Voltage Fluctuation';
  } else if (/सड़क|गड्ढे|नाली|जलभराव|sadak|road|pothole|drain|waterlogging|culvert/.test(lower)) {
    department = hints?.department || 'Urban Development & Municipal';
    category = 'Roads & Stormwater Drainage';
    service = 'Municipal Storm Drain & Road Maintenance';
    infrastructureAsset = 'Ward Storm Drain & Bitumen Carriageway';
    problemType = 'Drain Blockage & Road Deterioration';
  } else if (/राशन|पीडीएस|अनाज|बायोमेट्रिक|ration|pds|biometric|grain|wheat/.test(lower)) {
    department = hints?.department || 'Food & Civil Supplies (PDS)';
    category = 'PDS & Ration Distribution';
    service = 'Fair Price Shop (FPS) e-KYC & Grain Distribution';
    infrastructureAsset = 'FPS PoS Biometric Terminal & Grain Allocation';
    problemType = 'Biometric Authentication & Supply Delay';
  } else if (/अस्पताल|दवा|डॉक्टर|स्वास्थ्य|hospital|doctor|medicine|vaccine|phc|chc/.test(lower)) {
    department = hints?.department || 'Public Health & Family Welfare';
    category = 'Public Health & Medicines';
    service = 'CHC / PHC Essential Drug Supply';
    infrastructureAsset = 'Primary Health Center Cold Chain & Dispensary';
    problemType = 'Essential Medicine / Staff Shortage';
  } else if (/नामांतरण|खसरा|पटवारी|जमीन|mutation|khasra|patwari|revenue|land/.test(lower)) {
    department = hints?.department || 'Revenue & Land Records';
    category = 'Land Mutation & Records';
    service = 'RCMS Mutation & Khasra Correction';
    infrastructureAsset = 'Tehsil RCMS Mutation Queue';
    problemType = 'Mutation Disposal Delay';
  } else if (/स्कूल|शिक्षक|विद्यालय|school|teacher|mid-day/.test(lower)) {
    department = hints?.department || 'School Education';
    category = 'School Infrastructure & Faculty';
    service = 'Government Primary / High School Operations';
    infrastructureAsset = 'School Building & Teacher Roster';
    problemType = 'Teacher Shortage / Facility Deficit';
  } else if (/कचरा|सफाई|सीवर|स्ट्रीट लाइट|garbage|sanitation|sewer|street light/.test(lower)) {
    department = hints?.department || 'Urban Development & Municipal';
    category = 'Sanitation & Solid Waste';
    service = 'Door-to-Door Waste Collection & Sewer Cleaning';
    infrastructureAsset = 'Ward Sanitation Fleet & Sewer Line';
    problemType = 'Sanitation & Sewer Overflow';
  }

  const districtAliases: Record<string, string[]> = {
    Bhopal: ['bhopal', 'भोपाल'],
    Indore: ['indore', 'इंदौर'],
    Gwalior: ['gwalior', 'ग्वालियर'],
    Jabalpur: ['jabalpur', 'जबलपुर'],
    Ujjain: ['ujjain', 'उज्जैन'],
    Sagar: ['sagar', 'सागर'],
    Rewa: ['rewa', 'रीवा'],
    Satna: ['satna', 'सतना'],
    Sehore: ['sehore', 'सीहोर'],
    Vidisha: ['vidisha', 'विदिशा'],
    Dewas: ['dewas', 'देवास'],
    Chhindwara: ['chhindwara', 'छिंदवाड़ा'],
  };

  const matchedDistrict =
    hints?.district ||
    MP_DISTRICTS.find((d) =>
      (districtAliases[d] || [d.toLowerCase()]).some((alias) => lower.includes(alias)),
    ) ||
    (category === 'Drinking Water Supply' ? 'Sehore' : 'Bhopal');

  const wardMatch = rawText.match(/(?:ward|वार्ड)\s*(\d+)/i);
  const blockOrWard = wardMatch ? `Ward ${wardMatch[1]}` : 'Main Block';

  const recurringSignal =
    /बार-बार|पिछले|फिर|दोबारा|repeat|again|reopened|closed without|pichle|bar-bar|\d+\s*(?:days|din|दिनों)/i.test(
      rawText,
    );

  const dateMatches =
    rawText.match(/\b\d+\s*(?:days?|weeks?|months?|din|दिन|दिनों|हफ्ते)\b/gi) || [];

  const severity: SeverityLevel = recurringSignal
    ? /critical|5|6|7|burn|जल|आपात|complete/i.test(lower)
      ? 'Critical'
      : 'High'
    : 'Medium';

  const normalizedText = rawText.trim().replace(/\s+/g, ' ');
  const translatedText =
    language === 'en'
      ? `हिंदी सारांश (${matchedDistrict}): ${category} से संबंधित शिकायत — ${normalizedText}`
      : `[Translated from ${language === 'hi' ? 'Hindi' : 'Hinglish'}] Citizen in ${matchedDistrict} (${blockOrWard}) reports ${problemType.toLowerCase()} affecting ${infrastructureAsset.toLowerCase()}: "${normalizedText}"`;

  const aiSummary = `${problemType} reported in ${matchedDistrict} (${blockOrWard}) under ${department}${recurringSignal ? '; recurring/unresolved pattern flagged' : ''}.`;

  return {
    language,
    normalizedText,
    translatedText,
    aiSummary,
    department,
    category,
    service,
    district: matchedDistrict,
    blockOrWard,
    villageOrLocality: blockOrWard,
    severity,
    entities: {
      infrastructureAsset,
      problemType,
      locationDetail: `${blockOrWard}, ${matchedDistrict}`,
      recurringSignal,
      mentionedDates: dateMatches.length > 0 ? dateMatches : ['Recent filing'],
    },
    embedding: buildLocalConceptEmbedding(`${rawText} ${category} ${department}`),
  };
}

export function synthesizeClusterLocally(
  cluster: GrievanceCluster,
  complaints: ComplaintRecord[],
): {
  rootCauseSummary: string;
  rootCauseEvidence: string[];
  recommendedAction: string;
  affectedInfrastructure: string;
  confidenceLevel: 'High' | 'Medium' | 'Low';
  confidenceExplanation: string;
  alternativeExplanations: string[];
  missingEvidence: string[];
  verificationSteps: string[];
} {
  const topRefs = complaints
    .slice(0, 3)
    .map((c) => `${c.helplineRef} (${c.villageOrLocality}, ${c.language.toUpperCase()})`)
    .join(', ');

  return {
    rootCauseSummary: `Pattern analysis across ${complaints.length} complaints in ${cluster.district} (${cluster.blockOrWard}) indicates a recurring systemic bottleneck around ${cluster.affectedInfrastructure} (${cluster.repeatRate}% repeat rate, Z=${cluster.anomalyZScore}). Hypothesis requires field verification before official attribution.`,
    rootCauseEvidence: [
      `Observed ${complaints.length} semantically linked filings including ${topRefs || cluster.id}.`,
      `${cluster.repeatComplaintCount} of ${cluster.complaintCount} complaints were reopened or marked repeat within the cluster window.`,
      `Primary affected service: ${cluster.category} under ${cluster.department}.`,
    ],
    recommendedAction:
      cluster.recommendedAction ||
      `Dispatch ${cluster.department} inspection team to ${cluster.blockOrWard}, ${cluster.district} to audit ${cluster.affectedInfrastructure} and document maintenance verification before ticket closure.`,
    affectedInfrastructure: cluster.affectedInfrastructure,
    confidenceLevel: complaints.length >= 4 && cluster.repeatRate >= 60 ? 'High' : 'Medium',
    confidenceExplanation: `Based on ${complaints.length} linked filings with ${cluster.repeatRate}% repeat rate (bilingual local fallback synthesis).`,
    alternativeExplanations: [
      'Temporary seasonal demand spike exceeding local asset capacity rather than hardware failure.',
      'Upstream dependency interruption (e.g., power feeder scheduling affecting pumping hours).',
    ],
    missingEvidence: [
      'Timestamped field engineer maintenance log for the last 30 days.',
      'Asset inspection photo or feeder meter telemetry.',
    ],
    verificationSteps: [
      `Conduct on-site physical inspection of ${cluster.affectedInfrastructure} in ${cluster.blockOrWard}.`,
      'Cross-check previous closure notes against citizen recurrence dates.',
      'Record Officer Verification status (Confirmed / Partially Confirmed / Rejected) with field evidence.',
    ],
  };
}
