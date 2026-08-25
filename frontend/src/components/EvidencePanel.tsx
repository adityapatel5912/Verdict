import { useRef, useState } from 'react';
import { api } from '../api';
import type { DecisionState, Claim } from '../types';
import { ACCEPT_FILE_INPUT, getFileIcon, validateFile } from '../utils/fileValidator';
import { extractTextFromDocx, extractTextFromImage } from '../utils/ocrService';

interface Props {
  state: DecisionState;
  did: string;
  highlight: string | null;
  onHighlight: (id: string | null) => void;
  onFocusClaim: (c: Claim | null) => void;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
  setBusy: (msg: string | null) => void;
  isExtracting?: boolean;
}

const SAMPLE_FILES = [
  { kind: 'md', label: '📄 School Solar Proposal (.md)' },
  { kind: 'pdf', label: '📕 Energy Bills & Quotes (.pdf)' },
  { kind: 'xlsx', label: '📊 Consumption Model (.xlsx)' },
  { kind: 'csv', label: '📈 Daily Operational Logs (.csv)' },
  { kind: 'maintenance', label: '🔧 Maintenance Ledger (.csv)' },
];

export default function EvidencePanel({
  state,
  did,
  highlight,
  onHighlight,
  onFocusClaim,
  onRefresh,
  onError,
  setBusy,
  isExtracting = false,
}: Props) {
  const [drag, setDrag] = useState(false);
  const [selectedEv, setSelectedEv] = useState<string | null>(null);
  const [sampleDropdownOpen, setSampleDropdownOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 6000);
  };

  const claimsFor = (eid: string) => state.claims.filter((c) => c.evidence_id === eid);

  const upload = async (files: FileList | File[]) => {
    const rawArr = Array.from(files).slice(0, 10);
    if (!rawArr.length) return;

    // Validate each file against security blacklist and magic bytes
    const validFiles: File[] = [];
    for (const f of rawArr) {
      const val = await validateFile(f);
      if (!val.valid) {
        showToast(val.error || `File ${f.name} is not allowed.`);
        if (val.error?.includes('security')) {
          onError(val.error);
        }
        return;
      }
      validFiles.push(f);
    }

    if (!validFiles.length) return;

    setBusy(`Uploading & verifying ${validFiles.length} file(s)…`);
    onError(null);

    try {
      // For images, run client OCR assist
      for (const f of validFiles) {
        const ext = f.name.split('.').pop()?.toLowerCase();
        if (['jpg', 'jpeg', 'png', 'webp'].includes(ext || '')) {
          setBusy(`Extracting OCR text from ${f.name}…`);
          await extractTextFromImage(f);
        } else if (ext === 'docx') {
          setBusy(`Extracting text from Word document ${f.name}…`);
          await extractTextFromDocx(f);
        }
      }

      await api.uploadEvidence(did, validFiles);
      setBusy('Extracting claims with provenance…');
      await api.extract(did, true);
      onRefresh();
    } catch (e) {
      const msg = String((e as Error).message);
      onError(msg);
      showToast(msg);
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const createSample = async (kind: string) => {
    setSampleDropdownOpen(false);
    setBusy(`Generating sample ${kind} file…`);
    onError(null);
    try {
      const res = await api.createTestFile(did, kind);
      if (res?.evidence_id) {
        const a = document.createElement('a');
        a.href = api.downloadUrl(did, res.evidence_id);
        a.download = res.filename || `${kind}_sample`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      await api.extract(did, true);
      onRefresh();
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  const del = async (eid: string) => {
    try {
      await api.deleteEvidence(did, eid);
      onRefresh();
    } catch (e) {
      onError(String((e as Error).message));
    }
  };

  const reextract = async () => {
    setBusy('Re-extracting claims (regex + LLM)…');
    try {
      await api.extract(did, true);
      onRefresh();
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="card p-4 flex flex-col gap-3 relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="absolute top-2 left-2 right-2 z-50 p-2.5 rounded-lg text-xs font-semibold bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] shadow-lg flex items-start justify-between animate-fadeIn">
          <span>⚠️ {toastMsg}</span>
          <button onClick={() => setToastMsg(null)} className="ml-2 text-gray-500 font-bold hover:text-black">
            ✕
          </button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="font-bold text-[#B8860B] flex items-center gap-1.5">
          <span>SOURCE EVIDENCE</span>
        </h2>
        <span className="text-xs text-[#6B7280]">
          {state.evidence.length}/10 files · 10MB max
        </span>
      </div>

      {/* Universal Upload Box */}
      <div
        className={`upload-drop p-4 text-center cursor-pointer transition-all ${
          drag ? 'drag border-[#B8860B] bg-[#FEF3C7]/40 scale-[0.99]' : 'hover:bg-[#FFFEF9]'
        }`}
        onClick={() => fileInput.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void upload(e.dataTransfer.files);
        }}
      >
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={ACCEPT_FILE_INPUT}
          className="hidden"
          onChange={(e) => e.target.files && void upload(e.target.files)}
        />
        <p className="text-sm font-semibold text-[#B8860B] flex items-center justify-center gap-1.5">
          <span>⬆</span> Upload Documents, Spreadsheets, Images & Data
        </p>
        <p className="text-[11px] text-[#6B7280] mt-1">
          PDF, DOCX, XLSX, CSV, JPG, PNG, JSON, TXT · OCR & magic-bytes verified · drag & drop
        </p>
      </div>

      {/* Single Sample Dropdown */}
      <div className="flex items-center justify-between gap-2">
        <div className="relative">
          <button
            type="button"
            className="btn-outline text-xs px-3 py-1.5 flex items-center gap-1.5 font-medium shadow-xs"
            onClick={() => setSampleDropdownOpen(!sampleDropdownOpen)}
          >
            <span>+ Add Sample File</span>
            <span className="text-[10px]">▾</span>
          </button>
          {sampleDropdownOpen && (
            <div className="absolute left-0 top-8 z-30 bg-white rounded-lg shadow-xl border border-[#F3E8C0] py-1 min-w-[210px]">
              {SAMPLE_FILES.map((s) => (
                <button
                  key={s.kind}
                  className="w-full text-left px-3 py-1.5 text-xs text-[#1A1A1A] hover:bg-[#FEF3C7] font-medium transition-colors"
                  onClick={() => void createSample(s.kind)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          className="btn-outline text-[11px] px-2.5 py-1.5 text-[#6B7280] hover:text-black"
          onClick={() => void reextract()}
          title="Re-run regex & LLM claim extraction on all uploaded files"
        >
          ⟳ Re-extract
        </button>
      </div>

      {/* Skeleton loader during extraction */}
      {isExtracting && (
        <div className="space-y-2 py-2">
          <div className="h-4 bg-[#FEF3C7]/60 rounded animate-pulse w-3/4" />
          <div className="h-4 bg-[#FEF3C7]/40 rounded animate-pulse w-full" />
          <div className="h-4 bg-[#FEF3C7]/50 rounded animate-pulse w-5/6" />
        </div>
      )}

      {/* Evidence table */}
      <div className="overflow-x-auto scroll-gold">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[#6B7280] border-b border-[#F3E8C0]">
              <th className="py-1.5 pr-2">File</th>
              <th className="pr-2">Type</th>
              <th className="pr-2">Pages/Sheets</th>
              <th className="pr-2">Size</th>
              <th className="pr-2">Claims</th>
              <th className="pr-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {state.evidence.map((ev) => (
              <tr
                key={ev.id}
                onClick={() => {
                  setSelectedEv(ev.id === selectedEv ? null : ev.id);
                  onHighlight(ev.id);
                }}
                className={`cursor-pointer border-b border-[#F3E8C0]/60 transition-colors ${
                  highlight === ev.id ? 'bg-[#FEF3C7]' : 'hover:bg-[#FFFEF5]'
                }`}
              >
                <td className="py-2 pr-2 font-medium truncate max-w-[130px]" title={ev.filename}>
                  <span className="mr-1">{getFileIcon(ev.filename)}</span>
                  {ev.filename}
                </td>
                <td className="pr-2 uppercase text-[#6B7280] text-[10px]">{ev.type}</td>
                <td className="pr-2">{ev.pages ?? ev.sheets ?? '—'}</td>
                <td className="pr-2">{(ev.size / 1024).toFixed(1)}KB</td>
                <td className="pr-2">
                  <span className="chip text-[10px] font-bold">{claimsFor(ev.id).length}</span>
                </td>
                <td className="pr-2 text-right whitespace-nowrap">
                  <a
                    href={api.downloadUrl(did, ev.id)}
                    download={ev.filename}
                    className="text-[#B8860B] font-semibold hover:underline mr-2"
                    onClick={(e) => e.stopPropagation()}
                    title="Download original file"
                  >
                    ⬇
                  </a>
                  <button
                    className="text-[#DC2626] font-semibold hover:underline"
                    onClick={(e) => {
                      e.stopPropagation();
                      void del(ev.id);
                    }}
                    title="Delete file"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
            {!state.evidence.length && !isExtracting && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-[#6B7280]">
                  No evidence uploaded yet. Drop files above or pick a sample.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Claims of selected evidence */}
      {selectedEv && (
        <div className="border-t border-[#F3E8C0] pt-2 mt-1">
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs font-semibold text-[#B8860B] truncate max-w-[200px]">
              CLAIMS — {state.evidence.find((e) => e.id === selectedEv)?.filename}
            </p>
            <span className="text-[10px] text-[#6B7280]">click for provenance</span>
          </div>
          <div className="flex flex-col gap-1 max-h-56 overflow-y-auto scroll-gold pr-1">
            {claimsFor(selectedEv).map((c) => (
              <button
                key={c.id}
                onClick={() => onFocusClaim(c)}
                className="text-left text-[11px] leading-snug border border-[#F3E8C0] rounded-lg px-2 py-1.5 hover:bg-[#FFFEF5] transition-colors min-w-0 overflow-hidden"
              >
                <span className="chip mr-1 text-[10px] max-w-full truncate inline-block align-middle">
                  {c.evidence_filename ?? ''} {c.page ? `p.${c.page}` : c.sheet ? `sheet:${c.sheet}` : ''}
                </span>
                <span className="text-[#1A1A1A] break-words">{c.text.slice(0, 110)}</span>
              </button>
            ))}
            {!claimsFor(selectedEv).length && (
              <p className="text-[11px] text-[#6B7280]">No claims extracted yet — click Re-extract.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
