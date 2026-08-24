import React, { useRef, useState } from 'react';
import { ACCEPT_FILE_INPUT, validateFile } from '../utils/fileValidator';

interface Props {
  onLoadSolarDemo: () => void;
  onLoadBankDemo: () => void;
  onCreateCustomDecision: (question: string, files?: File[]) => void;
  isBusy: boolean;
}

export default function LandingCards({
  onLoadSolarDemo,
  onLoadBankDemo,
  onCreateCustomDecision,
  isBusy,
}: Props) {
  const [question, setQuestion] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showError = (msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(null), 5000);
  };

  const handleFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    const valid: File[] = [];
    for (const f of list) {
      const v = await validateFile(f);
      if (!v.valid) {
        showError(v.error || `${f.name} is not allowed.`);
        return;
      }
      valid.push(f);
    }
    setSelectedFiles((prev) => [...prev, ...valid].slice(0, 10));
  };

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim() || 'Should we proceed with this proposal?';
    onCreateCustomDecision(q, selectedFiles);
  };

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 flex flex-col gap-6 animate-fadeIn">
      {errorToast && (
        <div className="p-3 rounded-lg text-xs font-semibold bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] shadow-lg flex items-center justify-between">
          <span>⚠️ {errorToast}</span>
          <button onClick={() => setErrorToast(null)} className="font-bold">
            ✕
          </button>
        </div>
      )}

      <div className="text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold" style={{ color: '#B8860B' }}>
          VERDICT Decision Lab
        </h2>
        <p className="text-sm text-[#6B7280] mt-1">
          Don't just make a decision. See if it survives reality.
        </p>
      </div>

      {/* 3 BIG INTERACTIVE CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Solar Demo */}
        <div
          onClick={isBusy ? undefined : onLoadSolarDemo}
          className={`card p-5 cursor-pointer transition-all hover:scale-[1.02] hover:shadow-xl border-2 hover:border-[#B8860B] flex flex-col justify-between bg-gradient-to-b from-[#FFFEF9] to-[#FFFDF0] ${
            isBusy ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <div>
            <div className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B8860B] flex items-center justify-center text-xl font-bold mb-3 shadow-inner">
              ⚡
            </div>
            <h3 className="font-bold text-base text-[#1A1A1A]">Load Demo (Solar Capex)</h3>
            <p className="text-xs text-[#6B7280] mt-1.5 leading-relaxed">
              Balasar Primary School Solar: 5 files, vendor quotes, utility bills, dust loss reality check, and payback flip.
            </p>
          </div>
          <button className="btn-gold text-xs font-bold w-full py-2 mt-4 shadow-sm">
            Launch Solar Demo →
          </button>
        </div>

        {/* Card 2: HDFC Bank Loan Demo */}
        <div
          onClick={isBusy ? undefined : onLoadBankDemo}
          className={`card p-5 cursor-pointer transition-all hover:scale-[1.02] hover:shadow-xl border-2 hover:border-[#B8860B] flex flex-col justify-between bg-gradient-to-b from-[#FFFEF9] to-[#FFFDF0] ${
            isBusy ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <div>
            <div className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B8860B] flex items-center justify-center text-xl font-bold mb-3 shadow-inner">
              🏦
            </div>
            <h3 className="font-bold text-base text-[#1A1A1A]">Load Demo (HDFC Loan 2026)</h3>
            <p className="text-xs text-[#6B7280] mt-1.5 leading-relaxed">
              Ramesh Patel Kirana Expansion: Rs 10L loan offer, GST sales CSV, khata ledger, shop rent bills, and YES→NO flip.
            </p>
          </div>
          <button className="btn-gold text-xs font-bold w-full py-2 mt-4 shadow-sm">
            Launch Loan Demo →
          </button>
        </div>

        {/* Card 3: Upload Your Files */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="card p-5 cursor-pointer transition-all hover:scale-[1.02] hover:shadow-xl border-2 border-dashed border-[#B8860B] flex flex-col justify-between bg-[#FFFDF7]"
        >
          <div>
            <div className="w-10 h-10 rounded-full bg-[#FEF3C7] text-[#B8860B] flex items-center justify-center text-xl font-bold mb-3 shadow-inner">
              📁
            </div>
            <h3 className="font-bold text-base text-[#1A1A1A]">Upload Your Files</h3>
            <p className="text-xs text-[#6B7280] mt-1.5 leading-relaxed">
              Drop your real business documents, spreadsheets, bills (JPG/PDF), or JSON data to stress-test your decision.
            </p>
          </div>
          <button className="btn-outline text-xs font-bold w-full py-2 mt-4 text-[#B8860B] border-[#B8860B]">
            Browse Files ⬆
          </button>
        </div>
      </div>

      {/* NEW DECISION: QUESTION + FILE UPLOAD UNIFIED (User Comment: "New decision to ask and upload files should be together and good UX") */}
      <div className="card p-5 bg-white border border-[#F3E8C0] shadow-sm">
        <h3 className="font-bold text-sm text-[#B8860B] mb-2 flex items-center gap-1.5">
          <span>✍️</span> Start New Decision with Evidence
        </h3>
        <form onSubmit={handleSubmitCustom} className="flex flex-col gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">
              What decision are you trying to make?
            </label>
            <input
              type="text"
              className="w-full text-sm border border-[#F3E8C0] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#B8860B]"
              placeholder="e.g. Should Balasar Primary School install solar? or Should Acme take a Rs 15L loan?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>

          <div
            className={`upload-drop p-4 text-center cursor-pointer transition-colors ${
              drag ? 'drag border-[#B8860B] bg-[#FEF3C7]/40' : ''
            }`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              void handleFiles(e.dataTransfer.files);
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPT_FILE_INPUT}
              className="hidden"
              onChange={(e) => e.target.files && void handleFiles(e.target.files)}
            />
            <p className="text-xs font-semibold text-[#B8860B]">
              Drop Supporting Evidence Files (PDF, DOCX, XLSX, CSV, JPG, PNG, JSON)
            </p>
            <p className="text-[10px] text-[#6B7280] mt-0.5">
              Files will be parsed, verified, and claims extracted automatically
            </p>
          </div>

          {selectedFiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-2 bg-[#FFFEF9] rounded-lg border border-[#F3E8C0]/60">
              {selectedFiles.map((f, i) => (
                <span key={i} className="chip text-[11px] flex items-center gap-1 font-medium">
                  {f.name}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFiles((prev) => prev.filter((_, idx) => idx !== i));
                    }}
                    className="text-red-500 font-bold ml-1"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="btn-gold text-xs font-bold py-2.5 shadow-md flex items-center justify-center gap-2"
          >
            <span>🚀</span> Create Decision & Analyze Evidence
          </button>
        </form>
      </div>
    </div>
  );
}
