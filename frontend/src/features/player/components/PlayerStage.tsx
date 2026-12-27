"use client";

import Link from "next/link";
import { CheckCircle2, RotateCcw, SkipForward } from "lucide-react";
import Button from "@/src/components/ui/Button";
import { PlayerPhase } from "@/src/features/player/hooks/useLessonPlayer";
import { PlayerStageProps } from "@/src/types/player";
import { CountdownTimer } from "@/src/features/player/components/CountdownTimer"

function getPhaseLabel(
  phase: PlayerPhase,
  isPlaying: boolean,
  hasTranslation: boolean
): string {
  if (phase === "completed") return "";
  if (phase === "idle") return "Appuyez sur Play pour démarrer";
  if (!isPlaying) return "Lecture en pause";
  if (phase === "playing_source") return "Écoute du mot...";
  if (phase === "waiting") {
    return hasTranslation ? "Traduisez mentalement..." : "Pause...";
  }
  if (phase === "playing_translation") return "Traduction :";
  return "";
}

export function PlayerStage({
    currentMot,
    phase,
    isPlaying,
    isTranslationVisible,
    hasTranslation,
    totalMots,
    waitingTotalMs,
    waitingRemainingMs,
    onSkip,
    onRestart,
}: PlayerStageProps) {
    const labelMots = `${totalMots} ${totalMots > 1  ? "mots" : "mot"}`;
    const phaseLabel =  getPhaseLabel(phase, isPlaying, hasTranslation);
    const showTranslation = Boolean(isTranslationVisible && currentMot?.mot_traduction);
    const showSkip = phase !== "idle"

  if (phase === "completed") {
    return (
      <div className="flex min-h-85 flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#2A5B45]/10 text-[#2A5B45]">
          <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
        </div>

        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Session terminée !
        </h2>

        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          Vous avez parcouru {labelMots} dans cette leçon.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            variant="primary"
            onClick={onRestart}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Recommencer
          </Button>

          <Link
            href="/mes-medias"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Retour à Mes Médias
          </Link>
        </div>
      </div>
    );
  }

  if (currentMot === null){return null;}

  return (
    <div className="flex min-h-85 flex-1 flex-col items-center justify-center px-6 py-10 text-center">
      <h2 className="max-w-2xl wrap-break-word text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
        {currentMot.mot_source}
      </h2>

      <p className="mt-4 text-base font-medium text-slate-500 sm:text-lg">
        {phaseLabel}
      </p>

      {/* Zone centrale (hauteur fixe pour éviter les sauts visuels — accueillera le chrono) */}
      <div className="mt-6 flex min-h-24 w-full max-w-2xl items-center justify-center">
        {
            showTranslation ? (
                <p className="wrap-break-word text-2xl font-semibold text-[#2A5B45] sm:text-3xl">
                    {currentMot.mot_traduction}
                </p>
            ) : phase === "waiting" && waitingTotalMs > 0 ? (
                <CountdownTimer remainingMs={waitingRemainingMs} totalMs={waitingTotalMs} isPlaying={isPlaying} />
            ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-slate-200 text-xs font-medium text-slate-400">
                    •••
                </div>
            )
        }
      </div>

      <div className="mt-6 flex min-h-10 items-center justify-center">
        {
            showSkip && (
            <Button
              type="button"
              variant="secondary"
              onClick={onSkip}
              aria-label="Passer à l'étape suivante"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
              Skip
            </Button>
            )
        }
      </div>
    </div>
  );
}