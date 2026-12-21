"use client";

import { VITESSES_DISPONIBLES, VitesseAudio } from "@/src/types/auth";

interface SpeedSelectorProps {
  label?: string;
  value: number;
  onChange: (value: VitesseAudio) => void;
}

export default function SpeedSelector({
  label = "Vitesse de lecture",
  value,
  onChange,
}: SpeedSelectorProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="font-semibold tabular-nums text-[#2A5B45]">
          x{value}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-4 gap-1.5 sm:grid-cols-7"
      >
        {VITESSES_DISPONIBLES.map((speed) => {
          const isSelected = value === speed;
          return (
            <button
              key={speed}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(speed)}
              className={`cursor-pointer rounded-lg border py-1.5 text-xs font-semibold tabular-nums transition-all duration-150 ${
                isSelected
                  ? "border-[#2A5B45] bg-[#2A5B45] text-white shadow-xs"
                  : "border-gray-200 bg-gray-50 text-gray-700 hover:border-[#2A5B45]/50 hover:bg-[#2A5B45]/10 hover:text-[#2A5B45]"
              }`}
            >
              x{speed}
            </button>
          );
        })}
      </div>
    </div>
  );
}