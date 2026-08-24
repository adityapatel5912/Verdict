import React, { useCallback, useEffect, useRef, useState } from 'react';

interface Props {
  varName: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  onInstantChange?: (varName: string, value: number) => void;
  onCommit: (varName: string, value: number) => void;
}

export const FastSlider = React.memo(function FastSlider({
  varName,
  label,
  value: externalValue,
  min,
  max,
  step,
  fmt,
  onInstantChange,
  onCommit,
}: Props) {
  // Display value for instant 60fps UI thumb movement
  const [displayValue, setDisplayValue] = useState<number>(externalValue);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const debounceTimer = useRef<number | null>(null);
  const rafId = useRef<number | null>(null);

  // Sync with external value when not actively dragging
  useEffect(() => {
    if (!isDragging) {
      setDisplayValue(externalValue);
    }
  }, [externalValue, isDragging]);

  const commitValue = useCallback(
    (v: number) => {
      onCommit(varName, v);
    },
    [varName, onCommit]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = parseFloat(e.target.value);
      if (isNaN(v)) return;

      setIsDragging(true);

      // 60fps instant UI thumb update using requestAnimationFrame
      if (rafId.current) cancelAnimationFrame(rafId.current);
      rafId.current = requestAnimationFrame(() => {
        setDisplayValue(v);
        if (onInstantChange) {
          onInstantChange(varName, v);
        }
      });

      // 150ms debounce for committed calculation
      if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
      debounceTimer.current = window.setTimeout(() => {
        commitValue(v);
        setIsDragging(false);
      }, 150);
    },
    [varName, onInstantChange, commitValue]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLInputElement>) => {
      const v = parseFloat((e.target as HTMLInputElement).value);
      if (!isNaN(v)) {
        if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
        commitValue(v);
      }
      setIsDragging(false);
    },
    [commitValue]
  );

  return (
    <div className="bg-[#FFFDF7] p-2.5 rounded-lg border border-[#F3E8C0]/70 transition-colors hover:border-[#B8860B]/40">
      <div className="flex justify-between items-center text-[11px] mb-1">
        <span className="font-semibold text-[#1A1A1A]">{label}</span>
        <div className="flex items-center gap-1.5">
          {isDragging && <span className="w-1.5 h-1.5 rounded-full bg-[#B8860B] animate-ping" />}
          <span className="chip text-[10px] font-bold" style={{ minWidth: 60, textAlign: 'right' }}>
            {fmt(displayValue)}
          </span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={displayValue}
        onChange={handleChange}
        onPointerUp={handlePointerUp}
        className="w-full cursor-pointer accent-[#B8860B] h-1.5 bg-[#F3E8C0] rounded-lg appearance-none"
      />
    </div>
  );
});
