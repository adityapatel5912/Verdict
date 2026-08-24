// Web Worker manager for client-side instant calculations
import type { CalcInputs, CalcResult, RobustnessResult, WwmResult } from './verdictCalc.worker';
import { calculateDecision, whatWouldChangeMind, computeRobustness } from './verdictCalc.worker';

export interface CalculationBundle {
  calc: CalcResult;
  wwm: WwmResult;
  robustness: RobustnessResult;
}

let workerInstance: Worker | null = null;
let msgId = 0;
const pendingCallbacks = new Map<string, (bundle: CalculationBundle) => void>();

function getWorker(): Worker | null {
  if (typeof window === 'undefined') return null;
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('./verdictCalc.worker.ts', import.meta.url), { type: 'module' });
      workerInstance.onmessage = (e: MessageEvent<{ id: string; calc: CalcResult; wwm: WwmResult; robustness: RobustnessResult }>) => {
        const cb = pendingCallbacks.get(e.data.id);
        if (cb) {
          pendingCallbacks.delete(e.data.id);
          cb({
            calc: e.data.calc,
            wwm: e.data.wwm,
            robustness: e.data.robustness,
          });
        }
      };
    } catch {
      workerInstance = null;
    }
  }
  return workerInstance;
}

export function runWorkerCalculation(
  inputs: CalcInputs,
  assumptions: Array<{ status: string }>
): Promise<CalculationBundle> {
  const worker = getWorker();
  if (!worker) {
    // Synchronous fallback if worker fails to initialize
    const calc = calculateDecision(inputs);
    const wwm = whatWouldChangeMind(inputs);
    const robustness = computeRobustness(assumptions, inputs, wwm);
    return Promise.resolve({ calc, wwm, robustness });
  }

  return new Promise((resolve) => {
    const id = `calc_${++msgId}_${Date.now()}`;
    pendingCallbacks.set(id, resolve);
    worker.postMessage({ id, inputs, assumptions });
  });
}
