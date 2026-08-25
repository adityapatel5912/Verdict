import { useState } from 'react';

interface Props {
  sales: number;
  margin: number;
  rent: number;
  staff: number;
  onStaffChange: (v: number) => void;
  emi: number;
  profit: number;
  processingFeeMonthly: number;
}

export default function ExperimentRegistry({
  sales,
  margin,
  rent,
  staff,
  onStaffChange,
  emi,
  profit,
  processingFeeMonthly,
}: Props) {
  const [editingStaff, setEditingStaff] = useState(false);
  const [tempStaff, setTempStaff] = useState(String(staff));

  return (
    <div className="card p-4 flex flex-col gap-3 border-2 border-[#B8860B] bg-[#FFFDF0]">
      <div className="flex items-center justify-between border-b border-[#F3E8C0] pb-2">
        <div>
          <h2 className="font-bold text-[#B8860B] text-base flex items-center gap-2">
            <span>🔬</span> EXPERIMENT REGISTRY — HDFC BANK REAL DATA
          </h2>
          <p className="text-[11px] text-[#6B7280]">
            3 Structured Experiment Groups · Real Sanction Terms · Dynamic Formula Evaluation
          </p>
        </div>
        <span className="chip chip-gold font-bold text-xs bg-[#FEF3C7] text-[#B8860B] border-[#F3E8C0]">
          HDFC Loan 2026
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Group 1: Constants (HDFC Real Terms) */}
        <div className="bg-white rounded-xl p-3 border border-[#F3E8C0] shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#1A1A1A] uppercase">Group 1: Constants</h3>
              <span className="chip text-[9px]">HDFC Bank</span>
            </div>
            <p className="text-[10px] text-[#6B7280] mt-0.5">Fixed Sanction Terms & Fees</p>

            <div className="mt-2 text-xs flex flex-col gap-1 text-[#1A1A1A]">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Interest Rate:</span>
                <span className="font-semibold">10.75% – 22.50% (14.50% real)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Processing Fee (2%):</span>
                <span className="font-semibold">Rs 24,000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Foreclosure Tiers:</span>
                <span className="font-semibold">4% / 3% / 2%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">Misc Charges:</span>
                <span className="font-semibold">450 / 500 / 1000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">IRR (Min/Max/Real):</span>
                <span className="font-semibold text-[11px]">9.50% / 21.03% / 16.73%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">APR (Min/Max/Real):</span>
                <span className="font-semibold text-[11px]">9.53% / 26.32% / 17.30%</span>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-[#F3E8C0] flex justify-between items-center bg-[#FFFEF9] p-1.5 rounded-lg">
            <span className="text-[11px] font-bold text-[#6B7280]">EMI (48m @ 14.50%):</span>
            <span className="text-xs font-extrabold text-[#B8860B] font-mono">
              Rs {Math.round(emi).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Group 2: Control Group (Historical Sales) */}
        <div className="bg-white rounded-xl p-3 border border-[#F3E8C0] shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#1A1A1A] uppercase">Group 2: Control</h3>
              <span className="chip text-[9px] chip-green">Baseline</span>
            </div>
            <p className="text-[10px] text-[#6B7280] mt-0.5">Verified Historical Sales Register</p>

            <div className="mt-3 text-xs flex flex-col gap-2">
              <div className="bg-[#FFFEF9] border border-[#F3E8C0] p-2 rounded-lg">
                <span className="text-[10px] text-[#6B7280] block">Control Sales Average:</span>
                <span className="text-lg font-extrabold text-[#1A1A1A] font-mono">
                  Rs {Math.round(sales).toLocaleString()} / mo
                </span>
                <span className="text-[10px] text-[#059669] block mt-0.5">
                  ✓ Verified from Daily-Sales-Register-2026.csv
                </span>
              </div>

              <div className="flex justify-between text-xs mt-1">
                <span className="text-[#6B7280]">Gross Margin:</span>
                <span className="font-bold text-[#1A1A1A]">{(margin * 100).toFixed(1)}%</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[#6B7280]">Gross Profit:</span>
                <span className="font-bold text-[#1A1A1A]">Rs {Math.round(sales * margin).toLocaleString()}/mo</span>
              </div>
            </div>
          </div>
          <p className="text-[10px] text-[#6B7280] mt-3">
            Control baseline represents existing single-shop historical performance without expansion.
          </p>
        </div>

        {/* Group 3: Experimental Group (New Store Overhead - Editable Staff) */}
        <div className="bg-white rounded-xl p-3 border border-[#F3E8C0] shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#1A1A1A] uppercase">Group 3: Experimental</h3>
              <span className="chip text-[9px] chip-amber">Variable</span>
            </div>
            <p className="text-[10px] text-[#6B7280] mt-0.5">New Shop Proposed Overhead</p>

            <div className="mt-2 text-xs flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <span className="text-[#6B7280]">Shop Rent (Rajkot):</span>
                <span className="font-bold font-mono text-[#1A1A1A]">Rs {rent.toLocaleString()}/mo</span>
              </div>

              <div className="flex justify-between items-center bg-[#FFFDF0] p-2 rounded-lg border border-[#F3E8C0]">
                <div>
                  <span className="text-[#6B7280] block text-[11px] font-semibold">Staff Expense (19k–21k):</span>
                  <span className="text-[10px] text-[#B8860B]">Editable Parameter</span>
                </div>
                {editingStaff ? (
                  <div className="flex items-center gap-1">
                    <input
                      className="w-20 border border-[#F3E8C0] rounded px-1.5 py-0.5 text-xs font-mono"
                      type="number"
                      value={tempStaff}
                      onChange={(e) => setTempStaff(e.target.value)}
                    />
                    <button
                      className="btn-gold text-[10px] px-1.5 py-0.5 font-bold"
                      onClick={() => {
                        const val = parseFloat(tempStaff);
                        if (!isNaN(val)) onStaffChange(val);
                        setEditingStaff(false);
                      }}
                    >
                      OK
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <span className="font-bold font-mono text-sm text-[#B8860B]">Rs {staff.toLocaleString()}</span>
                    <button
                      className="text-[10px] text-[#B8860B] underline font-semibold ml-1"
                      onClick={() => {
                        setTempStaff(String(staff));
                        setEditingStaff(true);
                      }}
                    >
                      edit
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-between text-xs pt-1">
                <span className="text-[#6B7280]">Monthly Processing Fee:</span>
                <span className="font-semibold text-[#1A1A1A]">Rs {Math.round(processingFeeMonthly).toLocaleString()}/mo</span>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2 border-t border-[#F3E8C0] flex justify-between items-center bg-[#FEF2F2] p-2 rounded-lg border border-[#FECACA]">
            <div>
              <span className="text-[10px] font-bold text-[#DC2626] uppercase block">Calculated Profit:</span>
              <span className="text-[9px] text-[#991B1B]">Sales*Margin - Overhead - EMI</span>
            </div>
            <span className="text-sm font-extrabold text-[#DC2626] font-mono">
              {profit < 0 ? `−Rs ${Math.abs(Math.round(profit)).toLocaleString()}` : `Rs ${Math.round(profit).toLocaleString()}`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
