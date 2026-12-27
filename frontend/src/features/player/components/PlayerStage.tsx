"use client";

import Link from "next/link";
import { CheckCircle2, RotateCcw, SkipForward } from "lucide-react";
import Button from "@/src/components/ui/Button";
import { PlayerPhase } from "@/src/types/player";
import { PlayerStageProps } from "@/src/types/player";
import { CountdownTimer } from "@/src/features/player/components/CountdownTimer";

function getPhaseLabel(
  phase: PlayerPhase,
  isPlaying: boolean,
  hasTranslation: boolean
): string {
  if (phase === "completed") return "";
  if (phase === "idle") return "Appuyez sur Play pour démarrer";
  if (!isPlaying) return "Lecture en pause";
  if (phase === "playing_source") return "Écoute du mot..." ;
  if (phase === "waiting") {
    return hasTranslation ? "Traduisez mentalement..." : "Pause...";
  }
  if (phase === "playing_translation") return "Traduction :";
  return "";
}

const CJK_REGEX = /[\u3000-\u9fff\uff00-\uffef]/;

function getVisualLength(text: string): number {
  let length = 0;
  for (const char of text) {
    length += CJK_REGEX.test(char) ? 2 : 1;
  }
  return length;
}

function getPromptSizeClass(text: string): string {
  const len = getVisualLength(text);
  if (len > 130) return "text-lg sm:text-xl leading-snug";
  if (len > 80) return "text-xl sm:text-2xl leading-snug";
  if (len > 36) return "text-2xl sm:text-3xl leading-snug";
  return "text-3xl sm:text-5xl leading-tight";
}

function getAnswerSizeClass(text: string): string {
  const len = getVisualLength(text);
  if (len > 110) return "text-base sm:text-lg leading-snug";
  if (len > 55) return "text-lg sm:text-2xl leading-snug";
  return "text-xl sm:text-3xl leading-snug";
}
export function PlayerStage({
    currentMot,
    phase,
    isPlaying,
    isTranslationVisible,
    isReversed,
    hasTranslation,
    totalMots,
    waitingTotalMs,
    waitingRemainingMs,
    onSkip,
    onRestart,
}: PlayerStageProps) {

    const effectiveReversed = isReversed && hasTranslation;
    const promptText = effectiveReversed ? currentMot?.mot_traduction : currentMot?.mot_source
    const answerText = effectiveReversed ? currentMot?.mot_source : currentMot?.mot_traduction 

    const labelMots = `${totalMots} ${totalMots > 1  ? "mots" : "mot"}`;
    const phaseLabel =  getPhaseLabel(phase, isPlaying, hasTranslation, );
    const showAnswer = Boolean(isTranslationVisible && answerText);
    const showSkip = phase !== "idle"

  if (phase === "completed") {
    return (
      <div className="flex h-full flex-1 flex-col items-center justify-center px-6 py-12 text-center">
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
    <div className="flex h-full flex-1 flex-col overflow-y-auto px-6 pt-10 pb-28 [scrollbar-width:none] sm:px-12 [&::-webkit-scrollbar]:hidden">
      <div className="my-auto flex w-full flex-col items-center text-center">
        <h2
          className={`w-full max-w-3xl wrap-break-word font-bold tracking-tight text-slate-900 ${getPromptSizeClass(
            promptText ?? ""
          )}`}
        >
          {promptText}
        </h2>

        <p className="mt-4 text-base font-medium text-slate-500 sm:text-lg">
          {phaseLabel}
        </p>

        <div className="mt-5 flex min-h-24 w-full max-w-3xl items-center justify-center">
          {showAnswer ? (
            <p
              className={`wrap-break-word font-semibold text-[#2A5B45] ${getAnswerSizeClass(
                answerText ?? ""
              )}`}
            >
              {answerText}
            </p>
          ) : phase === "waiting" && waitingTotalMs > 0 ? (
            <CountdownTimer
              remainingMs={waitingRemainingMs}
              totalMs={waitingTotalMs}
              isPlaying={isPlaying}
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-slate-200 text-xs font-medium text-slate-400">
              •••
            </div>
          )}
        </div>

        <div className="mt-6 flex min-h-10 items-center justify-center">
          {showSkip && (
            <Button
              type="button"
              variant="secondary"
              onClick={onSkip}
              aria-label="Passer à l'étape suivante"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
              Skip
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}