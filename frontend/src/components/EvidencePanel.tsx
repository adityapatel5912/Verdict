import { useRef, useState } from 'react';
import { api } from '../api';
import type { DecisionState, Claim } from '../types';

interface Props {
  state: DecisionState;
  did: string;
  highlight: string | null;
  onHighlight: (id: string | null) => void;
  onFocusClaim: (c: Claim | null) => void;
  onRefresh: () => void;
  onError: (msg: string | null) => void;
  setBusy: (msg: string | null) => void;
}

const KINDS = [
  { kind: 'md', label: 'Create MD' },
  { kind: 'csv', label: 'Create CSV' },
  { kind: 'xlsx', label: 'Create XLSX' },
  { kind: 'pdf', label: 'Create PDF' },
  { kind: 'maintenance', label: 'Create Maintenance Log' },
];

export default function EvidencePanel({ state, did, highlight, onHighlight, onFocusClaim, onRefresh, onError, setBusy }: Props) {
  const [drag, setDrag] = useState(false);
  const [selectedEv, setSelectedEv] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const claimsFor = (eid: string) => state.claims.filter((c) => c.evidence_id === eid);

  const upload = async (files: FileList | File[]) => {
    const arr = Array.from(files).slice(0, 5);
    if (!arr.length) return;
    setBusy(`Uploading ${arr.length} file(s), validating magic bytes…`);
    onError(null);
    try {
      await api.uploadEvidence(did, arr);
      setBusy('Extracting claims…');
      await api.extract(did, true);
      onRefresh();
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const createFile = async (kind: string) => {
    setBusy(`Generating ${kind} (Python openpyxl/reportlab)…`);
    onError(null);
    try {
      const res = await api.createTestFile(did, kind);
      // Automatically download to user's PC
      if (res?.evidence_id) {
        const a = document.createElement('a');
        a.href = api.downloadUrl(did, res.evidence_id);
        a.download = res.filename || `${kind}_file`;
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
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-[#B8860B]">SOURCE EVIDENCE</h2>
        <span className="text-xs text-[#6B7280]">{state.evidence.length}/5 files · 10MB max</span>
      </div>

      <div
        className={`upload-drop p-4 text-center cursor-pointer ${drag ? 'drag' : ''}`}
        onClick={() => fileInput.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); void upload(e.dataTransfer.files); }}
      >
        <input
          ref={fileInput}
          type="file"
          multiple
          accept=".pdf,.md,.xlsx,.csv,.txt"
          className="hidden"
          onChange={(e) => e.target.files && void upload(e.target.files)}
        />
        <p className="text-sm font-semibold text-[#B8860B]">⬆ Upload PDF, MD, XLSX, CSV</p>
        <p className="text-xs text-[#6B7280] mt-1">max 5 files · 10MB · magic bytes validated · drag & drop</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button key={k.kind} className="btn-gold text-[11px] px-2.5 py-1" onClick={() => void createFile(k.kind)}>
            {k.label}
          </button>
        ))}
      </div>

      {/* Evidence table */}
      <div className="overflow-x-auto scroll-gold">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[#6B7280] border-b border-[#F3E8C0]">
              <th className="py-1.5 pr-2">Source</th>
              <th className="pr-2">Type</th>
              <th className="pr-2">Pages/Sheets</th>
              <th className="pr-2">Size</th>
              <th className="pr-2">Claims</th>
              <th className="pr-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {state.evidence.map((ev) => (
              <tr
                key={ev.id}
                onClick={() => { setSelectedEv(ev.id === selectedEv ? null : ev.id); onHighlight(ev.id); }}
                className={`cursor-pointer border-b border-[#F3E8C0]/60 transition-colors
                  ${highlight === ev.id ? 'bg-[#FEF3C7]' : 'hover:bg-[#FFFEF5]'}`}
              >
                <td className="py-1.5 pr-2 font-medium truncate max-w-[140px]" title={ev.filename}>{ev.filename}</td>
                <td className="pr-2 uppercase text-[#6B7280]">{ev.type}</td>
                <td className="pr-2">{ev.pages ?? ev.sheets ?? '—'}</td>
                <td className="pr-2">{(ev.size / 1024).toFixed(1)}KB</td>
                <td className="pr-2"><span className="chip">{claimsFor(ev.id).length}</span></td>
                <td className="pr-2 whitespace-nowrap">
                  <a href={api.downloadUrl(did, ev.id)} download={ev.filename}
                     className="text-[#B8860B] font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                    ⬇
                  </a>{' '}
                  <button className="text-[#DC2626] font-semibold hover:underline"
                          onClick={(e) => { e.stopPropagation(); void del(ev.id); }}>✕</button>
                </td>
              </tr>
            ))}
            {!state.evidence.length && (
              <tr><td colSpan={6} className="py-3 text-center text-[#6B7280]">No evidence yet — upload or create test files</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <button className="btn-outline text-[11px] px-2.5 py-1" onClick={() => void reextract()}>
          ⟳ Re-extract claims
        </button>
        <span className="text-[11px] text-[#6B7280]">
          {state.claims.length} claims · method regex+llm
        </span>
      </div>

      {/* Claims of selected evidence */}
      {selectedEv && (
        <div className="border-t border-[#F3E8C0] pt-2">
          <p className="text-xs font-semibold text-[#B8860B] mb-1.5">
            CLAIMS — {state.evidence.find((e) => e.id === selectedEv)?.filename} (click for provenance)
          </p>
          <div className="flex flex-col gap-1 max-h-64 overflow-y-auto scroll-gold pr-1">
            {claimsFor(selectedEv).map((c) => (
              <button
                key={c.id}
                onClick={() => onFocusClaim(c)}
                className="text-left text-[11px] leading-snug border border-[#F3E8C0] rounded-lg px-2 py-1.5 hover:bg-[#FFFEF5]"
              >
                <span className="chip mr-1">
                  {c.evidence_filename ?? ''} {c.page ? `p.${c.page}` : c.sheet ? `sheet:${c.sheet}` : ''}
                </span>
                <span className="text-[#1A1A1A]">{c.text.slice(0, 110)}</span>
              </button>
            ))}
            {!claimsFor(selectedEv).length && (
              <p className="text-[11px] text-[#6B7280]">No claims — run Re-extract</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
