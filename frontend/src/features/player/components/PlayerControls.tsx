"use client";

import { useState } from "react";
import {
  ArrowLeftRight,
  Maximize,
  Minimize,
  Pause,
  Play,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  Keyboard,
} from "lucide-react";
import { PlayerControlsProps } from "@/src/types/player";

export function PlayerControls({
  currentIndex,
  totalMots,
  isPlaying,
  volume,
  isMuted,
  canGoPrevious,
  canGoNext,
  canReverse,
  canUseWritingMode,
  progressPercent,
  isFullscreen,
  isShuffled,
  isReversed,
  isWritingMode,
  silenceSeconds,
  onTogglePlayPause,
  onPrevious,
  onNext,
  onGoToIndex,
  onVolumeChange,
  onSilenceChange,
  onToggleMute,
  onToggleFullscreen,
  onToggleShuffle,
  onToggleReverse,
  onToggleWritingMode,
}: PlayerControlsProps) {
  const displayedMotNumber = totalMots === 0 ? 0 : currentIndex + 1;
  const effectiveVolume = isMuted ? 0 : volume;
  const isEffectivelyMuted = isMuted || volume === 0;
  const maxWordIndex = Math.max(0, totalMots - 1);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  function handleSeekChange(e: React.ChangeEvent<HTMLInputElement>) {
    onGoToIndex(Number(e.target.value));
  }

  function handleVolumeInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    onVolumeChange(Number(e.target.value));
  }

  function handleSilenceInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    onSilenceChange(Number(e.target.value));
  }

  return (
    <div className="relative bg-linear-to-t from-neutral-950 via-neutral-900 to-neutral-800/95 px-4 pt-3 pb-4 text-white sm:px-6">
      {/* Popover Réglages en direct */}
      {isSettingsOpen && (
        <div
          role="dialog"
          aria-label="Paramètres du lecteur"
          className="absolute right-4 bottom-full z-20 mb-2 w-72 rounded-xl border border-slate-700 bg-neutral-900/95 p-4 text-white shadow-xl backdrop-blur sm:right-6"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Réglages en direct
            </span>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(false)}
              aria-label="Fermer les paramètres"
              className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="player-silence-range" className="text-slate-200">
                Temps de silence
              </label>
              <span className="font-semibold text-emerald-400">
                {`${silenceSeconds} sec`}
              </span>
            </div>

            <input
              id="player-silence-range"
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={silenceSeconds}
              onChange={handleSilenceInputChange}
              aria-label="Temps de silence en secondes"
              className="h-1.5 w-full cursor-pointer accent-emerald-400"
            />

            <p className="text-xs text-slate-400">
              Appliqué immédiatement sans regénérer l&apos;audio.
            </p>
          </div>
        </div>
      )}

      {/* Barre de progression segmentée */}
      <div className="mb-3 flex items-center gap-3">
        <div className="relative flex flex-1 items-center py-1">
          {totalMots > 1 && totalMots <= 40 ? (
            <div className="flex h-1.5 w-full items-center gap-1">
              {Array.from({ length: totalMots }, (_, idx) => (
                <div
                  key={idx}
                  className={`h-full flex-1 rounded-full transition-colors duration-200 ${
                    idx < currentIndex
                      ? "bg-white/80"
                      : idx === currentIndex
                        ? "bg-emerald-400"
                        : "bg-white/20"
                  }`}
                />
              ))}
            </div>
          ) : (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}

          <input
            type="range"
            min={0}
            max={maxWordIndex}
            step={1}
            value={currentIndex}
            disabled={totalMots < 2}
            onChange={handleSeekChange}
            aria-label="Progression dans la leçon"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>
      </div>

      {/* Contrôles : 3 colonnes sur desktop pour centrer Play/Pause */}
      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-3">
        {/* Gauche : compteur */}
        <div className="order-2 text-center text-xs font-medium tracking-wide text-white/90 sm:order-1 sm:text-left sm:text-sm">
          Mot {displayedMotNumber}/{totalMots}
        </div>

        {/* Centre : lecture + modes */}
        <div className="order-1 flex items-center justify-center gap-1 sm:order-2 sm:gap-2">
          <button
            type="button"
            onClick={onToggleShuffle}
            disabled={totalMots <= 1}
            aria-pressed={isShuffled}
            aria-label={
              isShuffled
                ? "Désactiver le mode aléatoire"
                : "Activer le mode aléatoire"
            }
            title={
              isShuffled
                ? "Mode aléatoire activé"
                : "Activer le mode aléatoire"
            }
            className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40 ${
              isShuffled ? "bg-white/20 text-emerald-400" : "text-white"
            }`}
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onPrevious}
            disabled={!canGoPrevious}
            aria-label="Mot précédent"
            title="Mot précédent (Flèche gauche)"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipBack className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            disabled={totalMots === 0}
            aria-label={isPlaying ? "Mettre en pause" : "Lancer la lecture"}
            title={isPlaying ? "Pause (Espace)" : "Lecture (Espace)"}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-900 shadow transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isPlaying ? (
              <Pause className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Play className="h-5 w-5 translate-x-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!canGoNext}
            aria-label="Mot suivant"
            title="Mot suivant (Flèche droite)"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipForward className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleReverse}
            disabled={!canReverse}
            aria-pressed={isReversed}
            aria-label={
              isReversed
                ? "Revenir au sens normal"
                : "Inverser le sens de révision"
            }
            title={
              isReversed
                ? "Sens inversé : Traduction → Mot source"
                : "Inverser le sens (Traduction → Mot source)"
            }
            className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40 ${
              isReversed ? "bg-white/20 text-emerald-400" : "text-white"
            }`}
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleWritingMode}
            disabled={!canUseWritingMode}
            aria-pressed={isWritingMode}
            aria-label={
              isWritingMode
                ? "Désactiver le mode écrit"
                : "Activer le mode écrit"
            }
            title={
              !canUseWritingMode
                ? "Mode écrit indisponible sans traduction"
                : isWritingMode
                  ? "Mode écrit activé"
                  : "Activer le mode écrit (saisie au clavier)"
            }
            className={`flex h-9 w-9 items-center justify-center rounded-full transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40 ${
              isWritingMode ? "bg-white/20 text-emerald-400" : "text-white"
            }`}
          >
            <Keyboard className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Droite : volume + réglages + plein écran */}
        <div className="order-3 flex items-center justify-center gap-2 sm:justify-end sm:gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={
                isEffectivelyMuted ? "Réactiver le son" : "Couper le son"
              }
              className="flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/15"
            >
              {isEffectivelyMuted ? (
                <VolumeX className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={effectiveVolume}
              onChange={handleVolumeInputChange}
              aria-label="Volume"
              className="h-1 w-20 cursor-pointer accent-white sm:w-24"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsSettingsOpen((prev) => !prev)}
            aria-label="Paramètres du lecteur"
            aria-expanded={isSettingsOpen}
            title="Paramètres du lecteur"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/15 ${
              isSettingsOpen ? "bg-white/20 text-emerald-400" : "text-white"
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={
              isFullscreen ? "Quitter le plein écran" : "Passer en plein écran"
            }
            className="flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/15"
          >
            {isFullscreen ? (
              <Minimize className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}