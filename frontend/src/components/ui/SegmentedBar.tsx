"use client";

import { Minus, Plus } from "lucide-react";

interface SegmentedBarProps {
  label: string;
  value: number;
  min?: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  formatValue: (value: number) => string;
}

export default function SegmentedBar({
  label,
  value,
  min = 0,
  max,
  step,
  onChange,
  formatValue,
}: SegmentedBarProps) {
  const segmentCount = Math.round((max - min) / step);
  const segments = Array.from({ length: segmentCount }, (_, idx) =>
    Number((min + (idx + 1) * step).toFixed(2))
  );

  const handleDecrement = () => {
    const next = Number(Math.max(min, value - step).toFixed(2));
    onChange(next);
  };

  const handleIncrement = () => {
    const next = Number(Math.min(max, value + step).toFixed(2));
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="font-semibold tabular-nums text-[#2A5B45]">
          {formatValue(value)}
        </span>
      </div>

      <div
        role="group"
        aria-label={label}
        className="flex items-center gap-2 select-none"
      >
        <button
          type="button"
          onClick={handleDecrement}
          disabled={value <= min}
          aria-label={`Diminuer ${label.toLowerCase()}`}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-gray-300 bg-gray-50 text-gray-700 transition-colors duration-150 hover:border-[#2A5B45] hover:bg-[#2A5B45]/10 hover:text-[#2A5B45] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <div className="flex flex-1 items-center gap-1">
          {segments.map((segmentValue) => {
            const isFilled = value >= segmentValue - 0.001;
            return (
              <button
                key={segmentValue}
                type="button"
                onClick={() => onChange(segmentValue)}
                onMouseEnter={(e) => {
                  if (e.buttons === 1) {
                    onChange(segmentValue);
                  }
                }}
                title={formatValue(segmentValue)}
                aria-label={`${label} : ${formatValue(segmentValue)}`}
                aria-pressed={isFilled}
                className={`h-6 flex-1 cursor-pointer rounded-xs transition-all duration-150 ${
                  isFilled
                    ? "bg-[#2A5B45] hover:bg-[#224a38]"
                    : "bg-gray-200 hover:bg-[#2A5B45]/35"
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleIncrement}
          disabled={value >= max}
          aria-label={`Augmenter ${label.toLowerCase()}`}
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-gray-300 bg-gray-50 text-gray-700 transition-colors duration-150 hover:border-[#2A5B45] hover:bg-[#2A5B45]/10 hover:text-[#2A5B45] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}