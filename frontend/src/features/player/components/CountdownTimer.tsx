"use client";

import {CountdownTimerProps} from "@/src/types/player"

const SIZE = 84;
const STROKE_WIDTH = 6;
const CENTER = SIZE / 2;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function CountdownTimer({
  remainingMs,
  totalMs,
  isPlaying,
}: CountdownTimerProps) {

    const safeRemainingMs = Math.max(Math.round(remainingMs),0)
    const progress = totalMs <= 0 ? 0 : Math.max(Math.min(safeRemainingMs / totalMs, 1),0)
    const dashOffset =  (1 - progress) * CIRCUMFERENCE
    const secondsLeft = Math.max(Math.ceil(safeRemainingMs / 1000), 0);

  const ariaLabel = `Temps restant : ${secondsLeft} ${secondsLeft > 1 ? "secondes" : "seconde"}${!isPlaying ? " (en pause)" : ""}`


return (
    <div
      role="timer"
      aria-live="off"
      aria-label={ariaLabel}
      className="flex items-center justify-center select-none"
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: SIZE, height: SIZE }}
      >
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          {/* Anneau de fond */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE_WIDTH}
            className="stroke-slate-200"
          />

          {/* Anneau de progression */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className={`transition-[stroke-dashoffset] duration-75 ease-linear ${
              isPlaying ? "stroke-[#2A5B45]" : "stroke-slate-400"
            }`}
          />
        </svg>

        {/* Secondes restantes au centre */}
        <span
          className={`absolute text-2xl font-bold tabular-nums transition-colors ${
            isPlaying ? "text-[#2A5B45]" : "text-slate-400"
          }`}
        >
          {secondsLeft}
        </span>
      </div>
    </div>
  );
}