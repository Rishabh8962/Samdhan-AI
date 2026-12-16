import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { fetchDocumentsApi, uploadDocumentApi, verifyDocumentApi } from '../api';
import type { DocumentIntelligenceRecord } from '../types';

interface DocumentIntelligenceViewProps {
  districts: string[];
  departments: string[];
  canUpload: boolean;
}

const SAMPLE_PDF_TEXT =
  'CM181 Field Inspection Report - Sehore PHED Ward 7 - Handpump motor coil burned twice due to 3-phase fluctuation. Recommended voltage stabilizer installation.';

function buildSamplePdfBase64(): string {
  const pdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length ${SAMPLE_PDF_TEXT.length + 34} >>
stream
BT
/F1 12 Tf
72 720 Td
(${SAMPLE_PDF_TEXT}) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f 
trailer
<< /Size 5 /Root 1 0 R >>
startxref
290
%%EOF`;
  return btoa(pdf);
}

export const DocumentIntelligenceView: React.FC<DocumentIntelligenceViewProps> = ({
  districts,
  departments,
  canUpload,
}) => {
  const [documents, setDocuments] = useState<DocumentIntelligenceRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [uploadDistrict, setUploadDistrict] = useState(districts[0] || 'Sehore');
  const [uploadDept, setUploadDept] = useState(
    departments[0] || 'Public Health Engineering (PHED)',
  );
  const [linkedRef, setLinkedRef] = useState('CM181-2026-1001');

  const [verifyStatus, setVerifyStatus] = useState<DocumentIntelligenceRecord['verificationStatus']>(
    'Verified by Officer',
  );
  const [verifyNote, setVerifyNote] = useState('');
  const [verifying, setVerifying] = useState(false);

  const loadDocuments = async (q = search) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDocumentsApi(q);
      setDocuments(res.documents);
      if (!selectedId && res.documents[0]) {
        setSelectedId(res.documents[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canUpload) return;

    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Only PDF, PNG, JPEG, or WEBP evidence files are supported.');
      return;
    }

    setUploading(true);
    setError(null);
    setNotice(null);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const resultStr = String(reader.result || '');
        const base64 = resultStr.includes(',') ? resultStr.split(',')[1] : resultStr;
        const res = await uploadDocumentApi({
          fileName: file.name,
          mimeType: file.type as DocumentIntelligenceRecord['mimeType'],
          base64Content: base64,
          district: uploadDistrict,
          department: uploadDept,
          linkedComplaintIds: linkedRef
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        });
        setDocuments((prev) => [res.document, ...prev]);
        setSelectedId(res.document.id);
        setNotice(`OCR extraction completed for ${res.document.fileName}. Officer review required.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Document OCR upload failed.');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadSamplePdf = async () => {
    if (!canUpload) return;
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await uploadDocumentApi({
        fileName: 'sehore-field-inspection-sample.pdf',
        mimeType: 'application/pdf',
        base64Content: buildSamplePdfBase64(),
        district: uploadDistrict || 'Sehore',
        department: uploadDept || 'Public Health Engineering (PHED)',
        linkedComplaintIds: [linkedRef || 'CM181-2026-1001'],
      });
      setDocuments((prev) => [res.document, ...prev]);
      setSelectedId(res.document.id);
      setNotice('Sample PDF parsed with PII masking. Marked as OCR Unverified pending officer sign-off.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sample PDF upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const selectedDoc = documents.find((d) => d.id === selectedId) || documents[0] || null;

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !canUpload) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await verifyDocumentApi(selectedDoc.id, {
        verificationStatus: verifyStatus,
        officerVerificationNote: verifyNote.trim(),
      });
      setDocuments((prev) => prev.map((d) => (d.id === selectedDoc.id ? res.document : d)));
      setVerifyNote('');
      setNotice(`Document ${res.document.id} updated to ${res.document.verificationStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify document.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="navy-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 mb-1">
              <FileText className="w-4 h-4" />
              Multimodal OCR &amp; Evidence Verification
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Document Intelligence &amp; Field Evidence OCR
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Extract text from scanned field reports and photos with magic-byte validation, automatic PII masking, and mandatory officer verification
            </p>
          </div>

          {canUpload && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={handleUploadSamplePdf}
                className="px-3 py-2 text-xs font-medium neu-btn text-slate-800 rounded-lg disabled:opacity-50"
              >
                Generate Sample PDF
              </button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 cursor-pointer shadow-sm">
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {uploading ? 'Extracting OCR...' : 'Upload PDF / Image'}
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-300/70">
          <div>
            <label htmlFor="doc-dist" className="block text-[11px] font-medium text-slate-700 mb-1">
              District Tag
            </label>
            <select
              id="doc-dist"
              value={uploadDistrict}
              onChange={(e) => setUploadDistrict(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs navy-input rounded-lg"
            >
              {districts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="doc-dept" className="block text-[11px] font-medium text-slate-700 mb-1">
              Department Tag
            </label>
            <select
              id="doc-dept"
              value={uploadDept}
              onChange={(e) => setUploadDept(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs navy-input rounded-lg"
            >
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="doc-ref" className="block text-[11px] font-medium text-slate-700 mb-1">
              Linked CM181 Refs
            </label>
            <input
              id="doc-ref"
              value={linkedRef}
              onChange={(e) => setLinkedRef(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs navy-input rounded-lg"
            />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadDocuments(search);
            }}
          >
            <label htmlFor="doc-search" className="block text-[11px] font-medium text-slate-700 mb-1">
              Search Extracted OCR
            </label>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  id="doc-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search OCR text..."
                  className="w-full pl-8 pr-2 py-1.5 text-xs navy-input rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-2.5 py-1.5 text-xs font-medium neu-btn text-slate-800 rounded-lg"
              >
                Go
              </button>
            </div>
          </form>
        </div>
      </section>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-300 rounded-xl p-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-xs text-emerald-900">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Document List */}
        <div className="lg:col-span-5 navy-glass rounded-2xl divide-y divide-slate-300/60 overflow-hidden">
          <div className="px-4 py-3 navy-table-head text-xs font-semibold">
            Evidence Repository ({documents.length})
          </div>
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-600">Loading evidence documents...</div>
          ) : documents.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-600">No documents match your search.</div>
          ) : (
            documents.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedId(doc.id)}
                className={`w-full p-4 text-left transition-colors ${
                  selectedDoc?.id === doc.id ? 'bg-sky-100/75 border-l-4 border-l-sky-600' : 'hover:bg-white/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-sky-700">{doc.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded border font-semibold ${
                      doc.verificationStatus === 'Verified by Officer'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : doc.verificationStatus === 'Flagged Discrepancy'
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                    }`}
                  >
                    {doc.verificationStatus === 'Verified by Officer' ? 'Verified' : 'Unverified OCR'}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1 truncate">{doc.fileName}</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {doc.district} &middot; {doc.department}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Document Detail & Officer Verification */}
        <div className="lg:col-span-7 navy-glass rounded-2xl p-6 space-y-5">
          {!selectedDoc ? (
            <div className="py-12 text-center text-sm text-slate-600">
              Select or upload a document to inspect OCR extraction and verification status.
            </div>
          ) : (
            <>
              {selectedDoc.verificationStatus === 'Unverified — Requires Officer Review' ? (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 text-xs text-amber-900 flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <strong className="uppercase tracking-wide">OCR UNVERIFIED — REQUIRES OFFICER REVIEW</strong>
                    <div className="text-amber-800 mt-0.5">
                      Automated OCR output may contain character errors. Verify against the original field document before official action.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 text-xs text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    <strong>{selectedDoc.verificationStatus}</strong> by {selectedDoc.verifiedBy}
                  </span>
                </div>
              )}

              <div>
                <div className="text-xs font-mono font-semibold text-sky-700">
                  {selectedDoc.id} &middot; {selectedDoc.mimeType} &middot; {selectedDoc.ocrMode}
                </div>
                <h3 className="text-lg font-semibold text-slate-900 mt-0.5">{selectedDoc.fileName}</h3>
                <div className="text-xs text-slate-600 mt-0.5">
                  {selectedDoc.district} &middot; {selectedDoc.department} &middot; Linked:{' '}
                  {selectedDoc.linkedComplaintIds.join(', ') || 'None'}
                </div>
              </div>

              {selectedDoc.previewDataUrl && (
                <div className="neu-well rounded-xl p-3">
                  <img
                    src={selectedDoc.previewDataUrl}
                    alt={`Uploaded preview for ${selectedDoc.fileName}`}
                    className="max-h-48 rounded mx-auto object-contain"
                  />
                </div>
              )}

              <div className="neu-well rounded-xl p-4 space-y-2">
                <div className="text-xs font-semibold text-sky-700">AI Document Summary</div>
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">{selectedDoc.summary}</p>
              </div>

              <div className="neu-well rounded-xl p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-700">Extracted Text (PII-Masked)</div>
                <pre className="text-xs text-slate-800 whitespace-pre-wrap font-mono leading-relaxed">
                  {selectedDoc.extractedText}
                </pre>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 mb-1.5">Extracted Evidence Points</div>
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                  {selectedDoc.evidencePoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>

              {canUpload && (
                <form
                  onSubmit={handleVerifySubmit}
                  className="bg-sky-50/80 border border-sky-300 rounded-xl p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-sky-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-sky-600" />
                    Officer OCR Verification Sign-Off
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      aria-label="OCR Verification Determination"
                      value={verifyStatus}
                      onChange={(e) =>
                        setVerifyStatus(
                          e.target.value as DocumentIntelligenceRecord['verificationStatus'],
                        )
                      }
                      className="px-2.5 py-1.5 text-xs navy-input rounded-lg"
                    >
                      <option value="Verified by Officer">Verified by Officer</option>
                      <option value="Flagged Discrepancy">Flagged Discrepancy</option>
                    </select>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={verifyNote}
                      onChange={(e) => setVerifyNote(e.target.value)}
                      placeholder="Verification remarks (min 4 chars)..."
                      className="px-2.5 py-1.5 text-xs navy-input rounded-lg"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={verifying}
                      className="px-3.5 py-1.5 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 disabled:opacity-50 shadow-sm"
                    >
                      {verifying ? 'Saving...' : 'Submit Verification'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
