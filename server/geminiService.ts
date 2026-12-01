import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ComplaintRecord,
  GrievanceCluster,
  LanguageCode,
  SeverityLevel,
} from '../src/types';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please configure it in the Settings > Secrets panel to enable live multilingual Gemini NLP and semantic embeddings.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface AnalyzedComplaintOutput {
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

const DEPARTMENTS = [
  'PHE (Drinking Water)',
  'Energy (MPMKVVCL)',
  'Urban Development & Municipal',
  'PWD (Roads & Bridges)',
  'Public Health & Family Welfare',
  'Food & Civil Supplies (PDS)',
  'Revenue & Land Records',
  'School Education',
];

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

export async function embedTextsWithGemini(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = getGeminiClient();

  const vectors: number[][] = [];
  const batchSize = 12;
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: batch,
    });
    const embeddings = result.embeddings ?? [];
    for (const emb of embeddings) {
      vectors.push(emb.values ?? []);
    }
  }
  return vectors;
}

export async function analyzeMultilingualComplaint(
  rawText: string,
  hints?: { district?: string; department?: string },
): Promise<AnalyzedComplaintOutput> {
  const ai = getGeminiClient();

  const prompt = `Analyze the following citizen grievance submitted to Madhya Pradesh CM Helpline 181.
It may be written in Hindi (Devanagari), English, or Hinglish, and may contain typos or colloquial phrasing.

Citizen complaint text:
"""${rawText}"""

Optional officer hints:
- District hint: ${hints?.district || 'None provided (infer from text or default to Sehore if rural water / Bhopal if unspecified)'}
- Department hint: ${hints?.department || 'None provided (classify into exact department list)'}

Allowed departments: ${DEPARTMENTS.join(', ')}
Allowed MP districts: ${MP_DISTRICTS.join(', ')}

Tasks:
1. Detect language ('hi', 'en', or 'hi-en').
2. Normalize text (fix typos and expand abbreviations in the source language, preserving meaning).
3. Provide accurate translation: if Hindi/Hinglish -> translate to clear English; if English -> translate to clear Hindi.
4. Write a concise 1-sentence administrative AI summary in English.
5. Map to the single best matching department, category, and service from MP public service taxonomy.
6. Extract structured entities: infrastructureAsset, problemType, locationDetail, recurringSignal (boolean indicating repeat/unresolved/multiple days), and mentionedDates.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          language: {
            type: Type.STRING,
            description: "Detected language code: 'hi', 'en', or 'hi-en'",
          },
          normalizedText: {
            type: Type.STRING,
            description: 'Typo-corrected, normalized version of the complaint in original language.',
          },
          translatedText: {
            type: Type.STRING,
            description: 'English translation (if original is Hindi/Hinglish) or Hindi translation (if original is English).',
          },
          aiSummary: {
            type: Type.STRING,
            description: 'Concise 1-sentence executive summary in English.',
          },
          department: {
            type: Type.STRING,
            description: 'Best matching department from allowed departments.',
          },
          category: {
            type: Type.STRING,
            description: 'Standardized grievance category e.g. Drinking Water Supply, Electricity & Transformer, Roads & Stormwater Drainage.',
          },
          service: {
            type: Type.STRING,
            description: 'Specific public service name.',
          },
          district: {
            type: Type.STRING,
            description: 'Best matching Madhya Pradesh district from allowed districts.',
          },
          blockOrWard: {
            type: Type.STRING,
            description: 'Block, Tehsil, or Municipal Ward extracted from text, or General Block.',
          },
          villageOrLocality: {
            type: Type.STRING,
            description: 'Village, colony, or locality name extracted from text.',
          },
          severity: {
            type: Type.STRING,
            description: 'One of: Critical, High, Medium, Low',
          },
          entities: {
            type: Type.OBJECT,
            properties: {
              infrastructureAsset: { type: Type.STRING },
              problemType: { type: Type.STRING },
              locationDetail: { type: Type.STRING },
              recurringSignal: { type: Type.BOOLEAN },
              mentionedDates: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'infrastructureAsset',
              'problemType',
              'locationDetail',
              'recurringSignal',
              'mentionedDates',
            ],
          },
        },
        required: [
          'language',
          'normalizedText',
          'translatedText',
          'aiSummary',
          'department',
          'category',
          'service',
          'district',
          'blockOrWard',
          'villageOrLocality',
          'severity',
          'entities',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
    AnalyzedComplaintOutput,
    'embedding'
  >;

  // Embed English-normalized semantic representation for strong cross-lingual alignment
  const textToEmbed =
    parsed.language === 'en'
      ? `${parsed.normalizedText} ${parsed.category} ${parsed.entities.infrastructureAsset}`
      : `${parsed.translatedText} ${parsed.normalizedText} ${parsed.category}`;

  const [embedding] = await embedTextsWithGemini([textToEmbed]);

  const safeLanguage: LanguageCode =
    parsed.language === 'hi' || parsed.language === 'en' || parsed.language === 'hi-en'
      ? parsed.language
      : 'en';
  const safeSeverity: SeverityLevel =
    parsed.severity === 'Critical' ||
    parsed.severity === 'High' ||
    parsed.severity === 'Medium' ||
    parsed.severity === 'Low'
      ? parsed.severity
      : 'High';

  const matchedDept =
    DEPARTMENTS.find((d) => d.toLowerCase() === parsed.department?.toLowerCase()) ??
    hints?.department ??
    DEPARTMENTS[0];
  const matchedDistrict =
    MP_DISTRICTS.find((d) => d.toLowerCase() === parsed.district?.toLowerCase()) ??
    hints?.district ??
    'Sehore';

  return {
    ...parsed,
    language: safeLanguage,
    severity: safeSeverity,
    department: matchedDept,
    district: matchedDistrict,
    embedding: embedding ?? [],
  };
}

export interface ClusterRootCauseDiagnosis {
  rootCauseSummary: string;
  rootCauseEvidence: string[];
  recommendedAction: string;
  affectedInfrastructure: string;
}

export async function synthesizeClusterRootCause(
  cluster: GrievanceCluster,
  complaints: ComplaintRecord[],
): Promise<ClusterRootCauseDiagnosis> {
  const ai = getGeminiClient();

  const complaintBriefs = complaints
    .slice(0, 12)
    .map(
      (c, idx) =>
        `${idx + 1}. [${c.helplineRef}] (${c.district}/${c.blockOrWard}, status=${c.status}, repeat=${c.isRepeat}, lang=${c.language}): Original="${c.originalText}" | Translated="${c.translatedText}"`,
    )
    .join('\n');

  const prompt = `You are a senior public-sector root-cause intelligence analyst for Samadhan AI (Madhya Pradesh CM Helpline 181).
Inspect this recurring grievance cluster and synthesize the systemic operational/infrastructure root cause so administrators stop repeat complaints permanently.

Cluster: ${cluster.title}
Department: ${cluster.department}
District: ${cluster.district} (${cluster.blockOrWard})
Total Complaints: ${cluster.complaintCount} | Repeat Rate: ${cluster.repeatRate}% | Anomaly Z-Score: ${cluster.anomalyZScore}

Constituent Complaints:
${complaintBriefs}

Provide:
1. rootCauseSummary: Clear, evidence-grounded systemic root cause (2-3 sentences).
2. rootCauseEvidence: 3 concrete bullet observations citing specific complaints/locations.
3. recommendedAction: Specific, executable preventive engineering or administrative intervention.
4. affectedInfrastructure: Concise name of the failing public asset/workflow.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          rootCauseSummary: { type: Type.STRING },
          rootCauseEvidence: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          recommendedAction: { type: Type.STRING },
          affectedInfrastructure: { type: Type.STRING },
        },
        required: [
          'rootCauseSummary',
          'rootCauseEvidence',
          'recommendedAction',
          'affectedInfrastructure',
        ],
      },
    },
  });

  return JSON.parse((response.text ?? '{}').trim()) as ClusterRootCauseDiagnosis;
}
