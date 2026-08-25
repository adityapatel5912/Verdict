interface Props {
  brochureSales?: number;
  actualSales?: number;
  margin?: number;
}

export default function ExperimentHypothesisGap({
  brochureSales = 330000,
  actualSales = 236666,
  margin = 0.12,
}: Props) {
  const gapAmount = brochureSales - actualSales;
  const gapPct = Math.round((gapAmount / brochureSales) * 100);

  const brochureProfit = brochureSales * margin;
  const actualProfit = actualSales * margin;
  const profitGap = brochureProfit - actualProfit;

  return (
    <div className="card p-4 flex flex-col gap-3 bg-white border-2 border-[#DC2626]">
      <div className="flex items-center justify-between border-b border-[#F3E8C0] pb-2">
        <div>
          <h2 className="font-bold text-[#DC2626] text-base flex items-center gap-2">
            <span>🎯</span> HYPOTHESIS GAP — PROJECTION VS REALITY
          </h2>
          <p className="text-[11px] text-[#6B7280]">
            Adversarial gap detection between optimistic brochure sales & control baseline
          </p>
        </div>
        <span className="chip chip-red text-xs font-bold font-mono">
          28% Gap Identified
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Brochure Sales */}
        <div className="bg-[#FFFEF9] border border-[#F3E8C0] rounded-xl p-3 text-center">
          <p className="text-[10px] font-bold text-[#6B7280] uppercase">Optimistic Brochure Assumption</p>
          <p className="text-xl font-extrabold text-[#059669] font-mono mt-1">
            Rs {(brochureSales / 100000).toFixed(1)} Lakhs / mo
          </p>
          <p className="text-[10px] text-[#6B7280] mt-0.5">
            Rs {brochureSales.toLocaleString()} / mo @ {(margin * 100).toFixed(0)}% margin = Rs {Math.round(brochureProfit).toLocaleString()}/mo profit
          </p>
        </div>

        {/* Control Sales */}
        <div className="bg-[#FFFEF9] border border-[#F3E8C0] rounded-xl p-3 text-center">
          <p className="text-[10px] font-bold text-[#6B7280] uppercase">Control Store Baseline (Verified)</p>
          <p className="text-xl font-extrabold text-[#B8860B] font-mono mt-1">
            Rs {(actualSales / 100000).toFixed(2)} Lakhs / mo
          </p>
          <p className="text-[10px] text-[#6B7280] mt-0.5">
            Rs {actualSales.toLocaleString()} / mo @ {(margin * 100).toFixed(0)}% margin = Rs {Math.round(actualProfit).toLocaleString()}/mo profit
          </p>
        </div>

        {/* Gap Result */}
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3 text-center flex flex-col justify-center">
          <p className="text-[10px] font-bold text-[#DC2626] uppercase">Revenue & Profit Gap</p>
          <p className="text-2xl font-extrabold text-[#DC2626] font-mono mt-1">
            Rs {(gapAmount / 100000).toFixed(2)} Lakhs ({gapPct}%)
          </p>
          <p className="text-[10px] text-[#991B1B] font-semibold mt-0.5">
            Profit Gap: −Rs {Math.round(profitGap).toLocaleString()} / month
          </p>
        </div>
      </div>
    </div>
  );
}
