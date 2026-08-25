interface Props {
  rent: number;
  staff: number;
  emi: number;
  processingFeeMonthly: number;
  margin?: number;
}

export default function ExperimentBranches({
  rent,
  staff,
  emi,
  processingFeeMonthly,
  margin = 0.12,
}: Props) {
  const branches = [
    { name: 'Control Baseline', sales: 236666, label: 'Base / Control (2.36L)' },
    { name: 'Low Sales Scenario', sales: 230000, label: 'Low (2.3L)' },
    { name: 'Medium Projection', sales: 280000, label: 'Med (2.8L)' },
    { name: 'Brochure Optimistic', sales: 330000, label: 'Brochure (3.3L)' },
  ];

  const totalOverhead = rent + staff + emi + processingFeeMonthly;

  return (
    <div className="card p-4 flex flex-col gap-3 bg-white border border-[#F3E8C0]">
      <div className="flex items-center justify-between border-b border-[#F3E8C0] pb-2">
        <div>
          <h2 className="font-bold text-[#B8860B] text-base">
            SCENARIO BRANCHES — BASE / LOW / MED / BROCHURE
          </h2>
          <p className="text-[11px] text-[#6B7280]">
            Comparing 4 sales volume branches against fixed monthly overhead (Rs {Math.round(totalOverhead).toLocaleString()}/mo)
          </p>
        </div>
        <span className="chip chip-gold text-xs font-bold">4 Scenarios</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {branches.map((b) => {
          const grossProfit = b.sales * margin;
          const netProfit = grossProfit - totalOverhead;
          const isProfitable = netProfit > 0;

          return (
            <div
              key={b.name}
              className={`rounded-xl p-3 border-2 flex flex-col justify-between transition-all ${
                isProfitable
                  ? 'bg-[#ECFDF5] border-[#059669]'
                  : 'bg-[#FEF2F2] border-[#DC2626]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-[#6B7280] uppercase">{b.label}</span>
                  <span className={`chip text-[9px] font-extrabold ${isProfitable ? 'chip-green' : 'chip-red'}`}>
                    {isProfitable ? 'YES' : 'DEFICIT NO'}
                  </span>
                </div>
                <p className="text-lg font-extrabold text-[#1A1A1A] font-mono mt-1">
                  Rs {(b.sales / 100000).toFixed(2)} Lakhs
                </p>
                <p className="text-[10px] text-[#6B7280] mt-0.5">
                  Gross Profit @ {(margin * 100).toFixed(0)}%: Rs {Math.round(grossProfit).toLocaleString()}
                </p>
              </div>

              <div className="mt-3 pt-2 border-t border-[#F3E8C0]/60">
                <span className="text-[9px] text-[#6B7280] block font-semibold">Net Verdict:</span>
                <span className={`text-sm font-mono font-extrabold ${isProfitable ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
                  {netProfit < 0
                    ? `−Rs ${Math.abs(Math.round(netProfit)).toLocaleString()}`
                    : `Rs ${Math.round(netProfit).toLocaleString()}`}
                  /mo
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
