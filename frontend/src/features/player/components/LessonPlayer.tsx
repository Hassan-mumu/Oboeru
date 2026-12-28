"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, LogOut } from "lucide-react";
import Button from "@/src/components/ui/Button";
import { LeconDetail } from "@/src/types/lecons";
import { useLessonPlayer } from "@/src/features/player/hooks/useLessonPlayer";
import { PlayerStage } from "@/src/features/player/components/PlayerStage";
import { PlayerControls } from "@/src/features/player/components/PlayerControls";

interface LessonPlayerProps {
  lecon: LeconDetail;
  onQuit: () => void;
}

export function LessonPlayer({ lecon, onQuit }: LessonPlayerProps) {

  const player = useLessonPlayer(lecon);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  useEffect(()=> {
    function handleFullscreenChange() {
        setIsFullscreen(document.fullscreenElement === containerRef.current) 
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange)
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [])

  const toggleFullscreen = useCallback(
    () => {
      if (document.fullscreenElement){
        document.exitFullscreen().catch(() => {})
      } 
      else if (containerRef.current?.requestFullscreen) {
        containerRef.current?.requestFullscreen().catch(() => {})
      }
    },
    [],
  )

  const {togglePlayPause, previous, next} = player

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent ){

        const tag = (e.target as HTMLElement | null)?.tagName;
        if ( tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" ){return ;}
        if (e.key === " " && (tag !== "BUTTON" && tag !== "A")){
            e.preventDefault()
            togglePlayPause()
        }
        if (e.key === "ArrowLeft"){
            e.preventDefault();
            previous();
        }
        if (e.key === "ArrowRight"){
            e.preventDefault();
            next();
        }
    }
     window.addEventListener("keydown", handleKeyDown);
     return () => window.removeEventListener("keydown", handleKeyDown)
     
  },[togglePlayPause, previous, next])

  function handleQuit(){
    player.stop();
    onQuit()
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6">
      {/* Barre supérieure : Quitter / Titre / Télécharger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={handleQuit}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Quitter la session
        </Button>

        <h1 className="order-last w-full text-center text-lg font-semibold text-slate-800 sm:order-0 sm:w-auto sm:text-xl">
          {lecon.titre}
        </h1>

        <Button
          type="button"
          variant="primary"
          disabled
          title="Téléchargement disponible prochainement"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Télécharger l&apos;audio
        </Button>
      </div>

      {/* Conteneur principal du lecteur (ciblé par le plein écran) */}
      <div
        ref={containerRef}
        className={`group relative flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg ${
          isFullscreen
            ? "h-screen rounded-none border-none"
            : "h-[calc(100dvh-14.5rem)] min-h-115 max-h-190z"
        }`}
      >
        <PlayerStage    
            currentMot={player.currentMot}
            phase={player.phase}
            isPlaying={player.isPlaying}
            isTranslationVisible={player.isTranslationVisible}
            isReversed={player.isReversed}
            hasTranslation={player.hasTranslation}
            totalMots={player.totalMots}
            waitingTotalMs={player.waitingTotalMs}
            waitingRemainingMs={player.waitingRemainingMs}
            currentEvaluation={player.currentEvaluation}
            evaluationSummary={player.evaluationSummary}
            onSkip={player.skip}
            onRestart={player.restart}
            onEvaluate={player.evaluateCurrentWord}
        />

        <PlayerControls
            currentIndex={player.currentIndex}
            totalMots={player.totalMots}
            isPlaying={player.isPlaying}
            volume={player.volume}
            silenceSeconds={player.silenceSeconds}            
            isMuted={player.isMuted}
            canGoPrevious={player.canGoPrevious}
            canGoNext={player.canGoNext}
            canReverse={player.canReverse}
            progressPercent={player.progressPercent}
            isFullscreen={isFullscreen}
            isShuffled={player.isShuffled}
            isReversed={player.isReversed}
            onTogglePlayPause={player.togglePlayPause}
            onPrevious={player.previous}
            onNext={player.next}
            onGoToIndex={player.goToIndex}
            onVolumeChange={player.setVolume}
            onSilenceChange={player.setSilenceSeconds}
            onToggleMute={player.toggleMute}
            onToggleFullscreen={toggleFullscreen}
            onToggleShuffle={player.toggleShuffle}
            onToggleReverse={player.toggleReverse}
        />
      </div>
    </div>
  );
}