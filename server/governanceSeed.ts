import type {
  AuditLogEntry,
  ComplaintRecord,
  ComplaintStatus,
  LanguageCode,
  SeverityLevel,
  TaxonomyEntry,
  UserAccount,
} from '../src/types';
import { extractSemanticConceptTags, maskPII } from './intelligenceEngine';

function buildVec(weights: number[]): number[] {
  const norm = Math.sqrt(weights.reduce((s, w) => s + w * w, 0)) || 1;
  return weights.map((w) => Number((w / norm).toFixed(4)));
}

const SYNTHETIC_TEMPLATES: Array<{
  district: string;
  blockOrWard: string;
  villageOrLocality: string;
  department: string;
  category: string;
  service: string;
  clusterId: string;
  hiText: string;
  enText: string;
  hinglishText: string;
  asset: string;
  problem: string;
  vec: number[];
}> = [
  {
    district: 'Sehore',
    blockOrWard: 'Ichhawar',
    villageOrLocality: 'Kheri',
    department: 'PHE (Drinking Water)',
    category: 'Drinking Water Supply',
    service: 'Nal Jal Yojana / Rural Piped Water',
    clusterId: 'CL-001',
    hiText: 'नल जल योजना की सप्लाई पिछले चार दिन से बंद है, बोरवेल मोटर वोल्टेज कम होने से फिर खराब हो गई।',
    enText: 'Rural piped water supply has stopped for four days as the borewell submersible motor failed again due to low voltage.',
    hinglishText: 'Nal jal supply pichle 4 din se band hai, low voltage se motor fir jal gayi hai.',
    asset: 'Overhead tank submersible pump',
    problem: 'Voltage-Induced Pump Failure',
    vec: buildVec([0.95, 0.25, 0, 0, 0, 0, 0, 0, 0.85, 0, 0.8, 0.9]),
  },
  {
    district: 'Sagar',
    blockOrWard: 'Khurai',
    villageOrLocality: 'Barodiya',
    department: 'Energy (MPMKVVCL)',
    category: 'Electricity & Transformer',
    service: 'Agricultural Feeder & Distribution Transformer',
    clusterId: 'CL-002',
    hiText: 'शाम 6 बजे के बाद 100 केवीए ट्रांसफार्मर बार-बार ट्रिप हो जाता है और वोल्टेज 140 से कम रहता है।',
    enText: 'The 100 KVA village transformer trips repeatedly every evening during irrigation hours with severe under-voltage.',
    hinglishText: 'Khurai feeder mein sham ko 100 KVA transformer bar-bar trip ho raha hai, voltage bahut kam hai.',
    asset: '100 KVA Distribution Transformer',
    problem: 'Evening Feeder Overload & Tripping',
    vec: buildVec([0, 0.95, 0, 0, 0, 0, 0, 0, 0.85, 0, 0.85, 0.9]),
  },
  {
    district: 'Indore',
    blockOrWard: 'Ward 14 (Vijay Nagar)',
    villageOrLocality: 'Scheme 78 Sector B',
    department: 'Urban Development & Municipal',
    category: 'Roads & Stormwater Drainage',
    service: 'Stormwater Culvert & Road Maintenance',
    clusterId: 'CL-003',
    hiText: 'वार्ड 14 की मुख्य नाली चोक होने से सड़क पर गंदा पानी भर रहा है और पैचवर्क फिर उखड़ गया है।',
    enText: 'Blocked stormwater box culvert in Ward 14 is overflowing onto the service lane and washing out recent asphalt patchwork.',
    hinglishText: 'Ward 14 mein storm drain choke hone se road par waterlogging ho rahi hai aur patch work fir toot gaya.',
    asset: 'Stormwater Box Culvert & Service Road',
    problem: 'Drain Siltation & Road Deterioration',
    vec: buildVec([0, 0, 0.95, 0, 0, 0, 0, 0.45, 0, 0.9, 0.75, 0.85]),
  },
  {
    district: 'Satna',
    blockOrWard: 'Nagod',
    villageOrLocality: 'Rahikwara',
    department: 'Food & Civil Supplies (PDS)',
    category: 'Public Distribution System',
    service: 'Fair Price Shop AePDS Distribution',
    clusterId: 'CL-004',
    hiText: 'राशन दुकान में ई-पॉस मशीन नेटवर्क नहीं पकड़ती और बुजुर्गों के फिंगरप्रिंट न मिलने पर अनाज नहीं दिया जा रहा।',
    enText: 'Fair price shop e-PoS biometric terminal repeatedly times out and denies ration to elderly citizens without OTP fallback.',
    hinglishText: 'Ration dukan par biometric machine kaam nahi kar rahi aur senior citizens ko anaj nahi mil raha.',
    asset: 'AePDS Biometric e-PoS Terminal',
    problem: 'e-PoS Connectivity & Biometric Exclusion',
    vec: buildVec([0, 0, 0, 0, 0.95, 0, 0, 0, 0.7, 0, 0.75, 0.9]),
  },
  {
    district: 'Vidisha',
    blockOrWard: 'Gyaraspur',
    villageOrLocality: 'Atarikhejda',
    department: 'Revenue & Land Records',
    category: 'Land Mutation & Records',
    service: 'RCMS Mutation & Khasra Correction',
    clusterId: 'CL-005',
    hiText: 'अविवादित नामांतरण का प्रकरण तीन महीने से लंबित है, पटवारी रिपोर्ट आरसीएमएस पोर्टल पर अपलोड नहीं हुई।',
    enText: 'Uncontested land mutation application pending for over 90 days despite field verification; RCMS record not updated.',
    hinglishText: 'RCMS portal par namantaran 3 mahine se pending hai aur patwari verification upload nahi hua.',
    asset: 'RCMS Mutation Queue',
    problem: 'Mutation Disposal Backlog',
    vec: buildVec([0, 0, 0, 0, 0, 0.95, 0, 0, 0.75, 0, 0.5, 0.7]),
  },
  {
    district: 'Jabalpur',
    blockOrWard: 'Sihora',
    villageOrLocality: 'Majholi',
    department: 'Public Health & Family Welfare',
    category: 'Healthcare & Medicine Availability',
    service: 'CHC / PHC Essential Drug Supply',
    clusterId: 'CL-006',
    hiText: 'सामुदायिक स्वास्थ्य केंद्र में एंटी-रेबीज वैक्सीन और आवश्यक दवाओं का स्टॉक बार-बार खत्म हो जाता है।',
    enText: 'Repeated stockouts of anti-rabies vaccine and essential maternal medicines reported at community health center.',
    hinglishText: 'CHC hospital mein anti-rabies vaccine aur zaroori dawa ka stock fir khatam ho gaya hai.',
    asset: 'CHC Cold-Chain Dispensary',
    problem: 'Essential Drug Buffer Stockout',
    vec: buildVec([0, 0, 0, 0.95, 0, 0, 0, 0, 0.65, 0, 0.75, 0.85]),
  },
  {
    district: 'Bhopal',
    blockOrWard: 'Kolar Ward 82',
    villageOrLocality: 'Kolar',
    department: 'Urban Development & Municipal',
    category: 'Sanitation & Solid Waste',
    service: 'Municipal Sewer & Door-to-Door Waste',
    clusterId: 'CL-003',
    hiText: 'कोलार कॉलोनी में कचरा गाड़ी पांच दिन से नहीं आई और मुख्य सीवर चेंबर ओवरफ्लो हो रहा है।',
    enText: 'Door-to-door garbage collection missed for 5 consecutive days in Kolar Ward 82 alongside overflowing sewer chamber.',
    hinglishText: 'Kolar colony mein kachra gadi 5 din se nahi aayi aur sewer line overflow ho rahi hai.',
    asset: 'Ward Sanitation Fleet & Sewer Chamber',
    problem: 'Collection Gap & Sewer Overflow',
    vec: buildVec([0, 0, 0.4, 0, 0, 0, 0, 0.95, 0, 0.9, 0.7, 0.8]),
  },
  {
    district: 'Ujjain',
    blockOrWard: 'Ghatiya',
    villageOrLocality: 'Panbihar',
    department: 'School Education',
    category: 'School Infrastructure & Faculty',
    service: 'Government High School Faculty & Amenities',
    clusterId: 'CL-001',
    hiText: 'शासकीय विद्यालय में पेयजल हैंडपंप बंद है और गणित शिक्षक का पद छह माह से रिक्त है।',
    enText: 'Government school drinking water handpump is broken and mathematics teacher post has been vacant for six months.',
    hinglishText: 'Government school mein peene ke pani ka handpump band hai aur maths teacher bhi nahi hai.',
    asset: 'School Water Point & Teacher Roster',
    problem: 'School Facility & Faculty Deficit',
    vec: buildVec([0.5, 0, 0, 0, 0, 0, 0.9, 0, 0.8, 0, 0.65, 0.75]),
  },
  {
    district: 'Gwalior',
    blockOrWard: 'Morar Ward 24',
    villageOrLocality: 'Thathipur',
    department: 'PWD (Roads & Bridges)',
    category: 'Roads & Stormwater Drainage',
    service: 'Arterial Road & Culvert Repair',
    clusterId: 'CL-003',
    hiText: 'थाटीपुर मुख्य लिंक रोड पर गहरे गड्ढों की मरम्मत के दो हफ्ते बाद ही सड़क फिर धंस गई।',
    enText: 'Deep potholes on Thathipur arterial link road reappeared within two weeks of temporary gravel filling.',
    hinglishText: 'Thathipur link road par repair ke 2 hafte baad hi gaddhe fir ban gaye hain.',
    asset: 'Arterial Bitumen Road & Sub-base',
    problem: 'Sub-base Failure & Recurring Potholes',
    vec: buildVec([0, 0, 0.92, 0, 0, 0, 0, 0.25, 0, 0.85, 0.7, 0.85]),
  },
  {
    district: 'Rewa',
    blockOrWard: 'Semariya',
    villageOrLocality: 'Semariya',
    department: 'PHE (Drinking Water)',
    category: 'Drinking Water Supply',
    service: 'Handpump Maintenance',
    clusterId: 'CL-001',
    hiText: 'सेमरिया बस्ती का हैंडपंप मरम्मत के तीन दिन बाद फिर सूख गया और पानी नहीं दे रहा है।',
    enText: 'Semariya settlement handpump stopped yielding water three days after cylinder washer replacement.',
    hinglishText: 'Semariya basti ka handpump repair ke 3 din baad fir band ho gaya hai.',
    asset: 'India Mark-II Handpump Riser',
    problem: 'Shallow Water Table / Riser Failure',
    vec: buildVec([0.92, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0.8, 0.88]),
  },
  {
    district: 'Dewas',
    blockOrWard: 'Sonkatch',
    villageOrLocality: 'Pipalrawan',
    department: 'Energy (MPMKVVCL)',
    category: 'Electricity & Transformer',
    service: 'Rural Feeder Maintenance',
    clusterId: 'CL-002',
    hiText: 'पीपलरावां फीडर पर रात में बार-बार फॉल्ट आने से पेयजल मोटर और कृषि पंप बंद पड़े हैं।',
    enText: 'Nighttime feeder faults in Pipalrawan disrupt both irrigation pumps and village drinking water pumping.',
    hinglishText: 'Pipalrawan feeder par raat ko bar-bar fault se bijli aur pani dono band rehte hain.',
    asset: '11kV Rural Composite Feeder',
    problem: 'Conductor Sag & Night Feeder Faults',
    vec: buildVec([0.3, 0.92, 0, 0, 0, 0, 0, 0, 0.85, 0, 0.82, 0.88]),
  },
  {
    district: 'Chhindwara',
    blockOrWard: 'Parasia',
    villageOrLocality: 'Chandameta',
    department: 'Public Health & Family Welfare',
    category: 'Healthcare & Medicine Availability',
    service: 'Primary Health Center Operations',
    clusterId: 'CL-006',
    hiText: 'चंदामेटा प्राथमिक स्वास्थ्य केंद्र में रात के समय डॉक्टर उपलब्ध न होने से मरीजों को परेशानी हो रही है।',
    enText: 'Night-duty medical officer absence at Chandameta PHC forces emergency patients to travel to district hospital.',
    hinglishText: 'Chandameta PHC mein raat ko doctor nahi rehte aur emergency dawa bhi kam rehti hai.',
    asset: 'PHC Night Roster & Emergency Kit',
    problem: 'Night-Shift Staffing Gap',
    vec: buildVec([0, 0, 0, 0.92, 0, 0, 0, 0, 0.75, 0, 0.7, 0.8]),
  },
];

const INEFFECTIVE_CLOSURE_NOTES = [
  'Temporary fuse wire patched; ticket closed.',
  'Forwarded to field lineman and closed on portal.',
  'Washer replaced superficially without riser depth check; closed.',
  'Citizen contacted; advised to wait for next monthly cycle.',
  'Patchwork done with loose gravel; ticket disposed.',
];

const EFFECTIVE_CLOSURE_NOTES = [
  '200 KVA transformer installed, phase load balanced, 7-day feeder voltage log verified at 230V.',
  'Culvert mechanically desilted with silt carted out and hot-mix kerb resurfacing completed with engineer sign-off.',
  'Dual-SIM e-PoS terminal provisioned and offline OTP backup verified with Block Food Officer inspection.',
  'Uncontested RCMS mutation digitally signed at Tehsil Disposal Camp and Khasra sync confirmed.',
];

export function generateSyntheticMpComplaints(count = 490): ComplaintRecord[] {
  const refBaseMs = new Date('2026-11-30T20:00:00Z').getTime();
  const records: ComplaintRecord[] = [];
  const languages: LanguageCode[] = ['hi', 'en', 'hi-en'];
  const statuses: ComplaintStatus[] = ['Reopened', 'Open', 'Under Investigation', 'Resolved'];

  for (let i = 0; i < count; i++) {
    const tpl = SYNTHETIC_TEMPLATES[i % SYNTHETIC_TEMPLATES.length];
    const lang = languages[(i * 7 + 3) % languages.length];
    const daysAgo = (i * 3) % 29;
    const hoursAgo = (i * 5) % 22;
    const regMs = refBaseMs - daysAgo * 24 * 60 * 60 * 1000 - hoursAgo * 60 * 60 * 1000;
    const registeredAt = new Date(regMs).toISOString();

    // Realistic distribution: higher repeat/reopened concentration in recent surge days
    const isSurgeBucket = daysAgo <= 6 && (tpl.clusterId === 'CL-001' || tpl.clusterId === 'CL-002');
    const status: ComplaintStatus = isSurgeBucket
      ? i % 3 === 0
        ? 'Open'
        : 'Reopened'
      : statuses[(i * 3 + 1) % statuses.length];

    const isRepeat = status === 'Reopened' || i % 5 !== 0;
    const repeatCount = isRepeat ? 2 + (i % 4) : 1;
    const severity: SeverityLevel =
      status === 'Reopened' && repeatCount >= 4
        ? 'Critical'
        : isRepeat
          ? 'High'
          : i % 4 === 0
            ? 'Low'
            : 'Medium';

    const originalText =
      lang === 'hi'
        ? tpl.hiText
        : lang === 'en'
          ? tpl.enText
          : tpl.hinglishText;
    const translatedText = lang === 'en' ? tpl.hiText : tpl.enText;
    const normalizedText = originalText;

    const isClosed = status === 'Resolved';
    const isIneffectiveReopen = status === 'Reopened';
    const closedAt = isClosed || isIneffectiveReopen
      ? new Date(regMs + 36 * 60 * 60 * 1000).toISOString()
      : undefined;

    const isEffective = isClosed && i % 3 === 0;
    const resolutionDescription = isEffective
      ? EFFECTIVE_CLOSURE_NOTES[i % EFFECTIVE_CLOSURE_NOTES.length]
      : isClosed || isIneffectiveReopen
        ? INEFFECTIVE_CLOSURE_NOTES[i % INEFFECTIVE_CLOSURE_NOTES.length]
        : undefined;

    const reopeningHistory = isIneffectiveReopen
      ? [
          {
            date: new Date(regMs + 72 * 60 * 60 * 1000).toISOString(),
            reason: 'Issue recurred within 72 hours of prior ticket disposal.',
            previousClosureNote: resolutionDescription || 'Marked resolved without field log.',
          },
        ]
      : undefined;

    const idNum = 201 + i;
    const helplineNum = 84200 + i;
    const phoneTail = String(1000 + ((i * 137) % 8999));

    records.push({
      id: `CMP-${idNum}`,
      helplineRef: `CM181-2026-${helplineNum}`,
      registeredAt,
      district: tpl.district,
      blockOrWard: tpl.blockOrWard,
      villageOrLocality: tpl.villageOrLocality,
      department: tpl.department,
      category: tpl.category,
      service: tpl.service,
      language: lang,
      originalText: maskPII(originalText),
      normalizedText: maskPII(normalizedText),
      translatedText: maskPII(translatedText),
      aiSummary: `${tpl.problem} reported in ${tpl.villageOrLocality} (${tpl.district}) under ${tpl.department}.`,
      entities: {
        infrastructureAsset: tpl.asset,
        problemType: tpl.problem,
        locationDetail: `${tpl.villageOrLocality}, ${tpl.blockOrWard}, ${tpl.district}`,
        recurringSignal: isRepeat,
        mentionedDates: [`${daysAgo}d ago`],
      },
      status,
      isRepeat,
      repeatCount,
      clusterId: tpl.clusterId,
      maskedCitizenPhone: `***-***-${phoneTail}`,
      citizenHash: `cz-syn-${idNum}`,
      severity,
      semanticConceptTags: extractSemanticConceptTags(`${originalText} ${translatedText} ${tpl.category}`),
      embedding: tpl.vec,
      isDemonstrationData: true,
      analysisMode: 'seeded-demo',
      closedAt,
      resolutionDescription,
      reopeningHistory,
      inspectionEvidenceAttached: isEffective,
    });
  }

  return records;
}

export const SEEDED_USERS: UserAccount[] = [
  {
    id: 'USR-01',
    name: 'Dr. A. Raghuvanshi, IAS',
    email: 'ps.samadhan@mp.gov.in',
    role: 'State Administrator',
    departmentScope: 'All Departments',
    districtScope: 'All 12 Monitored MP Districts',
    active: true,
    createdAt: '2026-10-01T09:00:00Z',
  },
  {
    id: 'USR-02',
    name: 'V. Kulkarni, System Root',
    email: 'superadmin.samadhan@mp.gov.in',
    role: 'Super Administrator',
    departmentScope: 'All Departments',
    districtScope: 'All 12 Monitored MP Districts',
    active: true,
    createdAt: '2026-10-01T09:00:00Z',
  },
  {
    id: 'USR-03',
    name: 'S.P. Verma, Chief Engineer',
    email: 'dept.energy@mp.gov.in',
    role: 'Department Administrator',
    departmentScope: 'Energy (MPMKVVCL)',
    districtScope: 'All 12 Monitored MP Districts',
    active: true,
    createdAt: '2026-10-05T10:30:00Z',
  },
  {
    id: 'USR-04',
    name: 'R.K. Deshmukh, Nodal Officer',
    email: 'collector.sehore@mp.gov.in',
    role: 'District Officer',
    departmentScope: 'All Departments',
    districtScope: 'Sehore',
    active: true,
    createdAt: '2026-10-08T11:00:00Z',
  },
  {
    id: 'USR-05',
    name: 'P. Tiwari, Lead Intelligence Analyst',
    email: 'nlp.cell@mp.gov.in',
    role: 'Data Analyst',
    departmentScope: 'All Departments',
    districtScope: 'All 12 Monitored MP Districts',
    active: true,
    createdAt: '2026-10-10T12:00:00Z',
  },
  {
    id: 'USR-06',
    name: 'M. Shrivastava, CAG Audit Desk',
    email: 'auditor.mp181@mp.gov.in',
    role: 'Auditor',
    departmentScope: 'All Departments',
    districtScope: 'All 12 Monitored MP Districts',
    active: true,
    createdAt: '2026-10-12T08:45:00Z',
  },
];

export const SEEDED_TAXONOMY: TaxonomyEntry[] = [
  {
    id: 'TAX-01',
    version: 'v1.4',
    department: 'PHE (Drinking Water)',
    service: 'Nal Jal Yojana / Rural Piped Water',
    category: 'Drinking Water Supply',
    subcategory: 'Borewell & Overhead Tank Pumps',
    complaintType: 'No Water Supply / Low Pressure',
    possibleRootCauses: ['Voltage-induced motor burnout', 'Dry-run borewell cavitation', 'Mainline distribution leak'],
    legacyAliases: ['Handpump Repair', 'Rural Water Supply'],
    updatedAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'TAX-02',
    version: 'v1.4',
    department: 'Energy (MPMKVVCL)',
    service: 'Agricultural Feeder & Distribution Transformer',
    category: 'Electricity & Transformer',
    subcategory: '100 KVA DTR & LT Lines',
    complaintType: 'Transformer Burnout / Voltage Drop',
    possibleRootCauses: ['Peak irrigation overload (>100% KVA)', 'Phase imbalance', 'Unverified refurbished DTR swaps'],
    legacyAliases: ['Electricity Outage', 'DTR Failure'],
    updatedAt: '2026-11-18T11:30:00Z',
  },
  {
    id: 'TAX-03',
    version: 'v1.4',
    department: 'Urban Development & Municipal',
    service: 'Stormwater Culvert & Road Maintenance',
    category: 'Roads & Stormwater Drainage',
    subcategory: 'Box Culverts & Service Lanes',
    complaintType: 'Waterlogging / Recurring Potholes',
    possibleRootCauses: ['Silted upstream culvert', 'Lack of drainage kerbs', 'Superficial cold-patch repair'],
    legacyAliases: ['Road Potholes', 'Drainage Blockage'],
    updatedAt: '2026-11-14T09:15:00Z',
  },
  {
    id: 'TAX-04',
    version: 'v1.4',
    department: 'Food & Civil Supplies (PDS)',
    service: 'Fair Price Shop AePDS Distribution',
    category: 'Public Distribution System',
    subcategory: 'e-PoS Biometric & Stock Allocation',
    complaintType: 'Ration Denial / Network Timeout',
    possibleRootCauses: ['Single-SIM cellular dead zone', 'Missing elderly OTP/nominee fallback', 'Irregular FPS opening hours'],
    legacyAliases: ['Ration Card Issue', 'PDS Delay'],
    updatedAt: '2026-11-12T14:20:00Z',
  },
  {
    id: 'TAX-05',
    version: 'v1.4',
    department: 'Revenue & Land Records',
    service: 'RCMS Mutation & Khasra Correction',
    category: 'Land Mutation & Records',
    subcategory: 'Uncontested Namantaran',
    complaintType: 'Mutation Delay / Record Mismatch',
    possibleRootCauses: ['Patwari roster bottleneck', 'RCMS-CM181 status sync lag'],
    legacyAliases: ['Namantaran', 'Khasra Correction'],
    updatedAt: '2026-11-10T16:00:00Z',
  },
  {
    id: 'TAX-06',
    version: 'v1.4',
    department: 'Public Health & Family Welfare',
    service: 'CHC / PHC Essential Drug Supply',
    category: 'Healthcare & Medicine Availability',
    subcategory: 'Cold-Chain Vaccines & Night Roster',
    complaintType: 'Medicine Stockout / Doctor Absence',
    possibleRootCauses: ['Manual monthly indent lag', 'Unmonitored night shift swaps'],
    legacyAliases: ['Hospital Medicine', 'PHC Staff'],
    updatedAt: '2026-11-11T12:10:00Z',
  },
  {
    id: 'TAX-07',
    version: 'v1.4',
    department: 'Urban Development & Municipal',
    service: 'Municipal Sewer & Door-to-Door Waste',
    category: 'Sanitation & Solid Waste',
    subcategory: 'Waste Collection & Sewer Maintenance',
    complaintType: 'Missed Waste Pickup / Sewer Overflow',
    possibleRootCauses: ['Route GPS compliance gap', 'Collapsed manhole baffle'],
    legacyAliases: ['Garbage Collection', 'Sanitation'],
    updatedAt: '2026-11-09T10:00:00Z',
  },
  {
    id: 'TAX-08',
    version: 'v1.4',
    department: 'School Education',
    service: 'Government High School Faculty & Amenities',
    category: 'School Infrastructure & Faculty',
    subcategory: 'Faculty Posting & Drinking Water',
    complaintType: 'Teacher Vacancy / Facility Deficit',
    possibleRootCauses: ['Guest faculty transfer lag', 'Unrepaired school handpump'],
    legacyAliases: ['School Teacher', 'School Water'],
    updatedAt: '2026-11-08T09:00:00Z',
  },
];

export const SEEDED_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'AUD-101',
    timestamp: '2026-11-29T14:05:00Z',
    actorEmail: 'ps.samadhan@mp.gov.in',
    actorRole: 'State Administrator',
    action: 'cluster:review',
    resource: 'CL-002',
    outcome: 'ALLOWED',
    details: 'Confirmed root-cause hypothesis for Khurai-Bina 100 KVA DTR overload and authorized 200 KVA upgrade.',
  },
  {
    id: 'AUD-102',
    timestamp: '2026-11-28T16:40:00Z',
    actorEmail: 'nlp.cell@mp.gov.in',
    actorRole: 'Data Analyst',
    action: 'cluster:synthesize',
    resource: 'CL-004',
    outcome: 'ALLOWED',
    details: 'Generated multilingual evidence synthesis across Nagod-Amarpatan PDS complaints.',
  },
  {
    id: 'AUD-103',
    timestamp: '2026-11-27T11:30:00Z',
    actorEmail: 'collector.sehore@mp.gov.in',
    actorRole: 'District Officer',
    action: 'intervention:update',
    resource: 'IV-203',
    outcome: 'ALLOWED',
    details: 'Transitioned Sagar DTR upgrade intervention to In Progress.',
  },
];
