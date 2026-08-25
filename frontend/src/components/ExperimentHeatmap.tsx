import { useMemo, useState } from 'react';

interface Props {
  sales: number;
  margin: number;
  rent: number;
  staff: number;
  emi: number;
  processingFeeMonthly: number;
}

const X_STEPS = 20; // 20x20 Grid
const Y_STEPS = 20;
const CELL_SIZE = 24; // 24px marker & cell size

export default function ExperimentHeatmap({
  sales,
  margin,
  rent,
  staff,
  emi,
  processingFeeMonthly,
}: Props) {
  const salesMin = 150000;
  const salesMax = 350000;
  const marginMin = 0.08;
  const marginMax = 0.18;

  const [hoverCell, setHoverCell] = useState<{
    s: number;
    m: number;
    profit: number;
    isProfit: boolean;
    px: number;
    py: number;
  } | null>(null);

  // Generate 20x20 = 400 Cells
  const cells = useMemo(() => {
    const list = [];
    const salesStep = (salesMax - salesMin) / (X_STEPS - 1);
    const marginStep = (marginMax - marginMin) / (Y_STEPS - 1);

    for (let yi = Y_STEPS - 1; yi >= 0; yi--) {
      const currentMargin = marginMin + yi * marginStep;
      for (let xi = 0; xi < X_STEPS; xi++) {
        const currentSales = salesMin + xi * salesStep;
        const grossProfit = currentSales * currentMargin;
        const totalOverhead = rent + staff + emi + processingFeeMonthly;
        const netProfit = grossProfit - totalOverhead;
        const isProfitable = netProfit > 0;

        list.push({
          xi,
          yi,
          salesVal: currentSales,
          marginVal: currentMargin,
          netProfit,
          isProfitable,
        });
      }
    }
    return list;
  }, [rent, staff, emi, processingFeeMonthly]);

  // Current marker position (2.36L, 12%)
  const currXi = Math.min(
    X_STEPS - 1,
    Math.max(0, Math.round(((sales - salesMin) / (salesMax - salesMin)) * (X_STEPS - 1)))
  );
  const currYi = Math.min(
    Y_STEPS - 1,
    Math.max(0, Math.round(((margin - marginMin) / (marginMax - marginMin)) * (Y_STEPS - 1)))
  );

  return (
    <div className="card p-4 flex flex-col gap-3 bg-white border border-[#F3E8C0]">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="font-bold text-[#B8860B] text-base">
            SENSITIVITY HEATMAP — 20x20 GRID (Sales 1.5L-3.5L × Margin 8%-18%)
          </h2>
          <p className="text-[11px] text-[#6B7280]">
            400 Matrix Scenarios · Current Marker (2.36L, 12%) in Red Deficit Loss Zone
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="chip chip-red text-xs font-bold">Red Zone (Loss)</span>
          <span className="chip chip-green text-xs font-bold">Green Zone (Profit)</span>
        </div>
      </div>

      <div className="flex gap-4 items-start flex-wrap">
        <div className="relative overflow-x-auto scroll-gold pb-2 border border-[#F3E8C0] rounded-xl p-2 bg-[#FFFEF9]">
          <div
            className="relative"
            style={{
              width: X_STEPS * CELL_SIZE,
              height: Y_STEPS * CELL_SIZE,
            }}
          >
            {cells.map((c) => {
              const isCurrent = c.xi === currXi && c.yi === currYi;
              const bg = c.isProfitable ? '#D1FAE5' : '#FECACA';
              const border = c.isProfitable ? '#059669' : '#DC2626';

              return (
                <div
                  key={`${c.xi}-${c.yi}`}
                  onMouseEnter={(e) =>
                    setHoverCell({
                      s: c.salesVal,
                      m: c.marginVal,
                      profit: c.netProfit,
                      isProfit: c.isProfitable,
                      px: e.clientX,
                      py: e.clientY,
                    })
                  }
                  onMouseLeave={() => setHoverCell(null)}
                  style={{
                    position: 'absolute',
                    left: c.xi * CELL_SIZE,
                    top: (Y_STEPS - 1 - c.yi) * CELL_SIZE,
                    width: CELL_SIZE,
                    height: CELL_SIZE,
                    background: bg,
                    border: `1px solid ${border}`,
                    ...(isCurrent
                      ? {
                          border: '3px solid #FFD700',
                          boxShadow: '0 0 10px rgba(255,215,0,0.9)',
                          zIndex: 10,
                          borderRadius: '4px',
                        }
                      : {}),
                  }}
                />
              );
            })}

            {/* Marker 24px Badge */}
            <div
              className="absolute pointer-events-none flex items-center justify-center font-bold text-[10px] bg-[#FFD700] text-black shadow-lg rounded"
              style={{
                left: currXi * CELL_SIZE - 2,
                top: (Y_STEPS - 1 - currYi) * CELL_SIZE - 2,
                width: CELL_SIZE + 4,
                height: CELL_SIZE + 4,
                zIndex: 20,
              }}
            >
              📍
            </div>
          </div>
        </div>

        {/* Legend and Axis detail */}
        <div className="flex flex-col gap-2 text-xs text-[#6B7280] max-w-[240px]">
          <div className="bg-[#FFFDF0] border border-[#F3E8C0] p-3 rounded-xl">
            <h3 className="font-bold text-[#B8860B] text-xs">Current Control Marker</h3>
            <p className="text-[11px] font-semibold text-[#1A1A1A] mt-1">
              Sales: Rs {(sales / 100000).toFixed(2)} Lakhs (2,36,666)
            </p>
            <p className="text-[11px] font-semibold text-[#1A1A1A]">
              Margin: {(margin * 100).toFixed(1)}%
            </p>
            <span className="chip chip-red text-[10px] font-bold mt-1.5 inline-block">
              Deficit Loss Red Zone (~-52k/mo)
            </span>
          </div>

          <p className="text-[11px]">
            <b className="text-[#B8860B]">X Axis:</b> Monthly Sales Rs 1.5 Lakhs → Rs 3.5 Lakhs
          </p>
          <p className="text-[11px]">
            <b className="text-[#B8860B]">Y Axis:</b> Gross Margin 8.0% → 18.0%
          </p>
          <p className="text-[10px] text-[#6B7280]">
            The 20x20 grid clearly maps how far the business sits in the red zone compared to the profitable green quadrant.
          </p>
        </div>
      </div>

      {/* Tooltip */}
      {hoverCell && (
        <div
          className="fixed z-50 pointer-events-none text-xs p-2.5 rounded-lg shadow-xl"
          style={{
            left: hoverCell.px + 12,
            top: hoverCell.py - 10,
            background: '#FFFEF9',
            border: `2px solid ${hoverCell.isProfit ? '#059669' : '#DC2626'}`,
          }}
        >
          <p className="font-bold text-[#B8860B]">
            Sales: Rs {(hoverCell.s / 100000).toFixed(2)}L | Margin: {(hoverCell.m * 100).toFixed(1)}%
          </p>
          <p className={`font-mono font-bold mt-0.5 ${hoverCell.isProfit ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
            Net: {hoverCell.profit < 0 ? `−Rs ${Math.abs(Math.round(hoverCell.profit)).toLocaleString()}` : `Rs ${Math.round(hoverCell.profit).toLocaleString()}`}/mo
          </p>
        </div>
      )}
    </div>
  );
}
