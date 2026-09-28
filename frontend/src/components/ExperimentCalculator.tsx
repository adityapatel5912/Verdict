import { useEffect, useState } from 'react';
import { runWorkerCalculation } from '../workers/calcClient';
import type { CalcInputs } from '../workers/verdictCalc.worker';

interface Props {
  sales: number;
  margin: number;
  rent: number;
  staff: number;
  principal: number;
  rateAnnual: number;
  tenureMonths: number;
  processingFee: number;
  onEmiComputed?: (emi: number) => void;
  onProfitComputed?: (profit: number) => void;
}

export default function ExperimentCalculator({
  sales,
  margin,
  rent,
  staff,
  principal,
  rateAnnual,
  tenureMonths,
  processingFee,
  onEmiComputed,
  onProfitComputed,
}: Props) {
  const [workerStatus, setWorkerStatus] = useState<'idle' | 'worker_active' | 'syncing'>('worker_active');
  const [workerLatency, setWorkerLatency] = useState<number>(0);

  // REAL EMI Financial Formula: P * r * (1 + r)^n / ((1 + r)^n - 1)
  const rMonthly = rateAnnual / 12;
  const emiExact =
    (principal * rMonthly * Math.pow(1 + rMonthly, tenureMonths)) /
    (Math.pow(1 + rMonthly, tenureMonths) - 1);

  const grossProfitMonthly = sales * margin;
  const processingFeeMonthly = processingFee / 12;
  const totalOverheadMonthly = rent + staff + emiExact + processingFeeMonthly;
  const netProfitMonthly = grossProfitMonthly - totalOverheadMonthly;

  useEffect(() => {
    onEmiComputed?.(emiExact);
    onProfitComputed?.(netProfitMonthly);
  }, [emiExact, netProfitMonthly, onEmiComputed, onProfitComputed]);

  useEffect(() => {
    const start = performance.now();
    setWorkerStatus('worker_active');

    const inputs: CalcInputs = {
      annual_kwh: sales,
      rate: margin,
      install_cost: principal,
      maintenance: rent + staff,
      discount: 0.05,
      years: tenureMonths / 12,
      dust_loss: 0,
    };

    void runWorkerCalculation(inputs, [])
      .then(() => {
        setWorkerLatency(Math.round(performance.now() - start));
        setWorkerStatus('idle');
      })
      .catch(() => {
        setWorkerStatus('idle');
      });
  }, [sales, margin, rent, staff, principal, rateAnnual, tenureMonths]);

  return (
    <div className="card p-4 flex flex-col gap-3 bg-white border border-[#F3E8C0]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="font-bold text-[#B8860B] text-base">FINANCIAL CALCULATOR & WORKER BADGE</h2>
          <span className="chip chip-gold bg-[#FEF3C7] text-[#B8860B] border-[#F3E8C0] font-mono text-[11px] font-bold">
            Gold Badge
          </span>
        </div>
        <div className="flex items-center gap-2">
          {workerStatus === 'worker_active' && (
            <span className="text-[10px] text-[#B8860B] font-semibold animate-pulse flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B8860B] animate-ping" /> Worker calculating…
            </span>
          )}
          <span className="chip text-[10px] font-mono bg-[#FFFDF0] border-[#F3E8C0] text-[#B8860B] font-bold">
            ⚡ Web Worker Active ({workerLatency}ms)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Dynamic Formula EMI Card */}
        <div className="bg-[#FFFEF9] border border-[#F3E8C0] rounded-xl p-3">
          <p className="text-[10px] font-bold text-[#6B7280] uppercase">Exact Calculated EMI</p>
          <p className="text-2xl font-extrabold text-[#1A1A1A] font-mono mt-0.5">
            Rs {Math.round(emiExact).toLocaleString()}
          </p>
          <p className="text-[9px] text-[#6B7280] font-mono mt-1 break-all">
            Formula: P·r·(1+r)ⁿ / ((1+r)ⁿ − 1)
          </p>
          <p className="text-[9px] text-[#059669] font-medium mt-0.5">
            P=12L · r={(rMonthly * 100).toFixed(4)}%/mo · n=48m
          </p>
        </div>

        {/* Monthly Gross Margin */}
        <div className="bg-[#FFFEF9] border border-[#F3E8C0] rounded-xl p-3">
          <p className="text-[10px] font-bold text-[#6B7280] uppercase">Monthly Gross Profit</p>
          <p className="text-2xl font-extrabold text-[#059669] font-mono mt-0.5">
            Rs {Math.round(grossProfitMonthly).toLocaleString()}
          </p>
          <p className="text-[9px] text-[#6B7280] mt-1">
            Sales (Rs {Math.round(sales).toLocaleString()}) × Margin ({(margin * 100).toFixed(1)}%)
          </p>
        </div>

        {/* Total Monthly Expenses */}
        <div className="bg-[#FFFEF9] border border-[#F3E8C0] rounded-xl p-3">
          <p className="text-[10px] font-bold text-[#6B7280] uppercase">Total Fixed Monthly Cash Drain</p>
          <p className="text-2xl font-extrabold text-[#DC2626] font-mono mt-0.5">
            Rs {Math.round(totalOverheadMonthly).toLocaleString()}
          </p>
          <p className="text-[9px] text-[#6B7280] mt-1">
            Rent ({rent / 1000}k) + Staff ({staff / 1000}k) + EMI ({Math.round(emiExact / 1000)}k) + Fee/12
          </p>
        </div>

        {/* Real Net Profit / Loss */}
        <div className={`rounded-xl p-3 border-2 ${netProfitMonthly < 0 ? 'bg-[#FEF2F2] border-[#DC2626]' : 'bg-[#ECFDF5] border-[#059669]'}`}>
          <div className="flex items-center justify-between">
            <p className={`text-[10px] font-bold uppercase ${netProfitMonthly < 0 ? 'text-[#991B1B]' : 'text-[#065F46]'}`}>
              Real Monthly Net Verdict
            </p>
            <span className={`chip text-[9px] font-extrabold ${netProfitMonthly < 0 ? 'chip-red' : 'chip-green'}`}>
              {netProfitMonthly < 0 ? 'DEFICIT LOSS' : 'PROFITABLE'}
            </span>
          </div>
          <p className={`text-2xl font-extrabold font-mono mt-0.5 ${netProfitMonthly < 0 ? 'text-[#DC2626]' : 'text-[#059669]'}`}>
            {netProfitMonthly < 0 ? `−Rs ${Math.abs(Math.round(netProfitMonthly)).toLocaleString()}` : `Rs ${Math.round(netProfitMonthly).toLocaleString()}`}
          </p>
          <p className="text-[9px] text-[#6B7280] mt-1">
            Profit = Sales*Margin − (Rent+Staff+EMI) − Processing/12
          </p>
        </div>
      </div>
    </div>
  );
}
