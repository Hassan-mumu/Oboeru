"use client";

import {
  Maximize,
  Minimize,
  Pause,
  Play,
  Settings,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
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
  progressPercent,
  isFullscreen,
  onTogglePlayPause,
  onPrevious,
  onNext,
  onGoToIndex,
  onVolumeChange,
  onToggleMute,
  onToggleFullscreen,
}: PlayerControlsProps) {

  const displayedMotNumber = totalMots === 0 ? 0 : currentIndex + 1;
  const effectiveVolume = isMuted ? 0 : volume;
  const isEffectivelyMuted = isMuted || volume === 0;
  const maxWordIndex = Math.max(0, totalMots - 1)

  function handleSeekChange(e:React.ChangeEvent<HTMLInputElement>){
    const newIndex = Number(e.target.value);
    onGoToIndex(newIndex);
  }

  function handleVolumeInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const newVolume = Number(e.target.value);
    onVolumeChange(newVolume);
  }

  return (
    <div className="bg-linear-to-t from-neutral-950 via-neutral-900 to-neutral-800/95 px-4 pt-3 pb-4 text-white sm:px-6">
      {/* Barre de progression interactive */}
      <div className="mb-3 flex items-center gap-3">
        <div className="relative flex flex-1 items-center">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-white transition-all duration-300"
              style={{ width: `${progressPercent }%` }}
            />
          </div>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 sm:gap-2">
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
            aria-label={isPlaying ? "Mettre en pause" : "Lancer la lecture" }
            title={isPlaying ? "Pause (Espace)" : "Lecture (Espace)"}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-900 shadow transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {
                isPlaying ? (
                    <Pause className="h-5 w-5" aria-hidden="true" />
                ) : (
                    <Play className="h-5 w-5 translate-x-0.5" aria-hidden="true" />   
                )
            }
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
        </div>

        <div className="text-xs font-medium tracking-wide text-white/90 sm:text-sm">
          Mot {displayedMotNumber}/{totalMots}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isEffectivelyMuted ? "Réactiver le son" : "Couper le son" }
              className="flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/15"
            >
              {
                  isEffectivelyMuted ? (
                      <VolumeX className="h-5 w-5" aria-hidden="true" />
                  ) : (
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                  )
              }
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
            disabled
            aria-label="Paramètres du lecteur"
            title="Options de révision disponibles prochainement"
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/50 disabled:cursor-not-allowed"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Quitter le plein écran" : "Passer en plein écran" }
            className="flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/15"
          >
            {
                isFullscreen ? (
                    <Minimize className="h-4 w-4" aria-hidden="true" />
                ) : (
                    <Maximize className="h-4 w-4" aria-hidden="true" />
                )
            }
          </button>
        </div>
      </div>
    </div>
  );
}