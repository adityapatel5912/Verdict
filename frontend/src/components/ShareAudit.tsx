import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api } from '../api';
import type { ShareResult } from '../types';

interface Props {
  decisionId: string;
  onClose: () => void;
  onError: (msg: string | null) => void;
}

export default function ShareAudit({ decisionId, onClose, onError }: Props) {
  const [includeFiles, setIncludeFiles] = useState(false);
  const [expiry, setExpiry] = useState('never');
  const [creating, setCreating] = useState(false);
  const [share, setShare] = useState<ShareResult | null>(null);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showFullHash, setShowFullHash] = useState(false);

  useEffect(() => {
    if (share) {
      QRCode.toDataURL(share.qr_data, {
        width: 200, margin: 1,
        color: { dark: '#B8860B', light: '#FFFFFF' },
      }).then(setQrUrl).catch(() => setQrUrl(''));
    }
  }, [share]);

  const create = async () => {
    setCreating(true);
    try {
      setShare(await api.shareCreate(decisionId, includeFiles, expiry));
    } catch (e) {
      onError(String((e as Error).message));
    } finally {
      setCreating(false);
    }
  };

  const link = share ? `${window.location.origin}${share.link}` : '';

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white p-4 sm:p-5 w-full max-h-[92vh] overflow-y-auto"
        style={{ maxWidth: 600, border: '1px solid #F3E8C0', borderRadius: 12, boxShadow: '0 8px 24px rgba(184,134,11,0.15)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold" style={{ color: '#B8860B' }}>Shareable Verifiable Audit</h3>
          <button className="text-[#B8860B] hover:text-[#1A1A1A] text-lg" onClick={onClose}>✕</button>
        </div>

        {!share ? (
          <>
            <p className="text-xs text-[#6B7280] mt-2">
              Creates a public read-only link with a SHA256 hash of the full decision state.
              Any tampering shows <b style={{ color: '#DC2626' }}>Tampered</b> on the shared view.
            </p>
            <label className="flex items-center justify-between mt-4 text-sm">
              Include source files in share?
              <button
                onClick={() => setIncludeFiles(!includeFiles)}
                className="w-11 h-6 rounded-full transition-colors relative"
                style={{ background: includeFiles ? '#B8860B' : '#F3E8C0' }}
              >
                <span className="absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all"
                      style={{ left: includeFiles ? 22 : 2 }} />
              </button>
            </label>
            <label className="flex items-center justify-between mt-3 text-sm">
              Expiry
              <select className="border border-[#F3E8C0] rounded-lg px-2 py-1.5 bg-white text-sm"
                      value={expiry} onChange={(e) => setExpiry(e.target.value)}>
                <option value="7d">7 days</option>
                <option value="30d">30 days</option>
                <option value="never">Never</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 mt-5">
              <button className="btn-outline text-sm px-4 py-2" onClick={onClose}>Cancel</button>
              <button className="btn-gold text-sm px-4 py-2" disabled={creating} onClick={() => void create()}>
                {creating ? 'Creating…' : 'Create Share Link'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="relative mt-4">
              <input
                readOnly value={link}
                className="w-full text-sm rounded-lg px-3 py-2 pr-20"
                style={{ background: '#FFFEF9', border: '1px solid #F3E8C0' }}
              />
              <button
                className="btn-gold text-xs px-3 py-1.5 absolute right-1.5 top-1.5"
                onClick={async () => {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? 'Copied! ✓' : 'Copy'}
              </button>
            </div>

            {qrUrl && (
              <img src={qrUrl} alt="audit QR" width={200} height={200} className="mx-auto my-4" />
            )}

            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-semibold px-3 py-1.5 rounded-md"
                    style={{ background: '#F3E8C0', color: '#B8860B' }}>
                Verified by VERDICT
              </span>
              <span className="font-mono text-xs text-[#6B7280]">SHA256 {share.hash_short}</span>
              <button className="text-xs font-semibold text-[#B8860B] hover:underline"
                      onClick={() => setShowFullHash(!showFullHash)}>
                {showFullHash ? 'hide full hash' : 'show full hash'}
              </button>
            </div>
            {showFullHash && (
              <p className="font-mono text-[10px] mt-2 p-2 rounded-md break-all"
                 style={{ background: '#FFFEF9', border: '1px solid #F3E8C0' }}>
                {share.hash}
              </p>
            )}
            <p className="text-[10px] text-[#6B7280] mt-3">
              Expiry: {share.expiry} · Files: {share.include_files ? 'included' : 'not included'} ·
              Views verified against hash on every open.
            </p>
            <div className="flex justify-end mt-4">
              <button className="btn-outline text-sm px-4 py-2" onClick={onClose}>Done</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
