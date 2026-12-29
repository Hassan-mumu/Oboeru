"use client";

import Link from "next/link";
import {useEffect, useRef} from "react";
import { CheckCircle2, RotateCcw, SkipForward, X, Check, AlertCircle, Loader2, ArrowRight, Send, Timer, TimerOff } from "lucide-react";
import Button from "@/src/components/ui/Button";
import { PlayerPhase } from "@/src/types/player";
import { PlayerStageProps } from "@/src/types/player";
import { CountdownTimer } from "@/src/features/player/components/CountdownTimer";

function getPhaseLabel(
  phase: PlayerPhase,
  isPlaying: boolean,
  hasTranslation: boolean,
  isWritingMode: boolean,
  isWritingTimerEnabled: boolean,
): string {
  if (phase === "completed") return "";
  if (phase === "idle") return "Appuyez sur Play pour démarrer";
  if (phase === "playing_translation" && isWritingMode && !isPlaying) {
    return "Vérifiez la correction :";
  }
  if (!isPlaying) return "Lecture en pause";
  if (phase === "playing_source") return "Écoute du mot...";
  if (phase === "waiting") {
    if (!hasTranslation) return "Pause...";
    if (isWritingMode){
      return isWritingTimerEnabled ? "Tapez la réponse..." : "Prenez votre temps, puis appuyez sur Entrée"
    }
    return "Traduisez mentalement...";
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
    writtenDraft,
    isPlaying,
    isTranslationVisible,
    isReversed,
    isWritingMode,
    isWritingTimerEnabled,
    hasTranslation,
    totalMots,
    waitingTotalMs,
    waitingRemainingMs,
    currentEvaluation,
    currentWrittenAnswer,
    evaluationSummary,
    saveStatus,
    onSkip,
    onRestart,
    onEvaluate,
    onOverrideWrittenAnswer,
    onWrittenDraftChange,
    onSubmitWrittenAnswer,
    onContinueWrittenReview,
    onToggleWritingTimer,
}: PlayerStageProps) {

    const effectiveReversed = isReversed && hasTranslation;
    const promptText = effectiveReversed ? currentMot?.mot_traduction : currentMot?.mot_source
    const answerText = effectiveReversed ? currentMot?.mot_source : currentMot?.mot_traduction 

    const labelMots = `${totalMots} ${totalMots > 1  ? "mots" : "mot"}`;
    const phaseLabel =  getPhaseLabel(phase, isPlaying, hasTranslation, isWritingMode, isWritingTimerEnabled  );
    const showAnswer = Boolean(isTranslationVisible && answerText);

    const inputRef = useRef<HTMLInputElement | null>(null);
    const isWritingActive = isWritingMode && hasTranslation;
    const showWritingInput = isWritingActive && (phase === "playing_source" || phase === "waiting");
    const showWrittenFeedback = isWritingActive && phase === "playing_translation" && currentEvaluation !== null;

    const showEvaluationButtons = phase === "playing_translation" && hasTranslation && !isWritingActive;
    const showSkip = phase !== "idle" && !showEvaluationButtons && !showWritingInput && !showWrittenFeedback

    useEffect(() => {
      if (showWritingInput) {
        inputRef.current?.focus();
      }
    }, [showWritingInput, currentMot?.mot_id]);

    function handleWrittenSubmit(e: React.FormEvent<HTMLFormElement>) {
      e.preventDefault();
      onSubmitWrittenAnswer();
    }

  if (phase === "completed") {
    return (
      <div className="flex h-full flex-1 flex-col overflow-y-auto px-6 pt-8 pb-28 [scrollbar-width:none] sm:px-12 [&::-webkit-scrollbar]:hidden">
        <div className="my-auto flex w-full flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#2A5B45]/10 text-[#2A5B45]">
            <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
          </div>

          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Session terminée !
          </h2>

          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Vous avez parcouru {labelMots} dans cette leçon.
          </p>

          {/* Bilan d'auto-évaluation affiché uniquement si au moins 1 mot a été évalué */}
          {evaluationSummary.evaluatedCount > 0 && (
            <div
              aria-label="Bilan d'auto-évaluation"
              className="mt-5 w-full max-w-md rounded-xl border border-slate-200 bg-slate-50/80 p-4"
            >
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-white p-2.5 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Réussite</p>
                  <p className="mt-0.5 text-xl font-bold text-[#2A5B45]">
                    {`${evaluationSummary.successRate}%`}
                  </p>
                </div>

                <div className="rounded-lg bg-white p-2.5 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Vrai</p>
                  <p className="mt-0.5 text-xl font-bold text-emerald-600">
                    {evaluationSummary.correctCount}
                  </p>
                </div>

                <div className="rounded-lg bg-white p-2.5 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Faux</p>
                  <p className="mt-0.5 text-xl font-bold text-rose-600">
                    {evaluationSummary.incorrectCount}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-500">
                {`${evaluationSummary.evaluatedCount} sur ${totalMots} ${totalMots > 1 ?"mots évalués":"mot évalué"}`}
              </p>
            </div>
          )}

          {saveStatus !== "idle" && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-4 inline-flex items-center gap-1.5 text-xs font-medium ${
                saveStatus === "saved"
                  ? "text-emerald-700"
                  : saveStatus === "error"
                    ? "text-amber-700"
                    : "text-slate-500"
              }`}
            >
              {saveStatus === "saving" && (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Enregistrement de la progression...</span>
                </>
              )}
              {saveStatus === "saved" && (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Progression sauvegardée</span>
                </>
              )}
              {saveStatus === "error" && (
                <>
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Impossible d&apos;enregistrer la progression pour le moment.
                  </span>
                </>
              )}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button type="button" variant="primary" onClick={onRestart}>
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
          ) : phase === "waiting" && isWritingActive && !isWritingTimerEnabled ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-medium text-slate-500">
              <TimerOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Temps libre</span>
            </div>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-slate-200 text-xs font-medium text-slate-400">
              •••
            </div>
          )}
        </div>

        <div className="mt-6 flex min-h-10 w-full max-w-md flex-col items-center justify-center gap-3">
          {showWritingInput ? (
            <div className="flex w-full flex-col items-center gap-2.5">
              <form
                onSubmit={handleWrittenSubmit}
                className="flex w-full items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={writtenDraft}
                  onChange={(e) => onWrittenDraftChange(e.target.value)}
                  placeholder="Saisissez votre réponse..."
                  aria-label="Votre réponse écrite"
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 shadow-xs transition outline-none focus:border-[#2A5B45] focus:ring-2 focus:ring-[#2A5B45]/20"
                />
                <Button type="submit" variant="primary">
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Valider
                </Button>
              </form>

              <button
                type="button"
                onClick={onToggleWritingTimer}
                aria-pressed={!isWritingTimerEnabled}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                  !isWritingTimerEnabled
                    ? "bg-emerald-50 text-[#2A5B45] hover:bg-emerald-100"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                }`}
              >
                {isWritingTimerEnabled ? (
                  <>
                    <TimerOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Couper le chronomètre</span>
                  </>
                ) : (
                  <>
                    <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Temps libre · Réactiver le chronomètre</span>
                  </>
                )}
              </button>
            </div>    
          ) : showWrittenFeedback ? (
            <div
              role="status"
              aria-live="polite"
              className="flex w-full flex-col items-center gap-3"
            >
              {currentEvaluation === "correct" ? (
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm font-semibold text-[#2A5B45]">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Correct !</span>
                </div>
              ) : (
                <>
                  <div className="flex w-full flex-col items-center gap-1 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-2.5 text-sm">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                      <X className="h-4 w-4" aria-hidden="true" />
                      À revoir
                    </span>
                    <p className="text-slate-600">
                      Votre saisie :{" "}
                      {currentWrittenAnswer ? (
                        <span className="font-medium text-rose-700 line-through">
                          {currentWrittenAnswer}
                        </span>
                      ) : (
                        <span className="italic text-slate-500">
                          Aucune réponse saisie
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={onOverrideWrittenAnswer}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      <Check className="h-3.5 w-3.5 text-[#2A5B45]" aria-hidden="true" />
                      J&apos;avais juste
                    </button>

                    <Button
                      type="button"
                      variant="primary"
                      onClick={onContinueWrittenReview}
                    >
                      Continuer
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : showEvaluationButtons ? (
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onEvaluate("incorrect")}
                aria-pressed={currentEvaluation === "incorrect"}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border px-5 py-2 text-sm font-semibold transition ${
                  currentEvaluation === "incorrect"
                    ? "border-rose-600 bg-rose-600 text-white shadow-sm"
                    : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                }`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Faux
              </button>

              <button
                type="button"
                onClick={() => onEvaluate("correct")}
                aria-pressed={currentEvaluation === "correct"}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border px-5 py-2 text-sm font-semibold transition ${
                  currentEvaluation === "correct"
                    ? "border-[#2A5B45] bg-[#2A5B45] text-white shadow-sm"
                    : "border-emerald-200 bg-emerald-50 text-[#2A5B45] hover:bg-emerald-100"
                }`}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Vrai
              </button>
            </div>
          ) : (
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
          )}
        </div>
      </div>
    </div>
  );
}