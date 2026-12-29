"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, LogOut } from "lucide-react";
import Button from "@/src/components/ui/Button";
import { LeconDetail } from "@/src/types/lecons";
import { useLessonPlayer } from "@/src/features/player/hooks/useLessonPlayer";
import { PlayerStage } from "@/src/features/player/components/PlayerStage";
import { PlayerControls } from "@/src/features/player/components/PlayerControls";
import { SessionSaveStatus, SaveSessionPayload } from "@/src/types/player";
import { saveLessonSession } from "@/src/api/lecons";

const MIN_PASSIVE_DURATION_SECONDS = 15;

interface LessonPlayerProps {
  lecon: LeconDetail;
  onQuit: () => void;
}

export function LessonPlayer({ lecon, onQuit }: LessonPlayerProps) {

  const player = useLessonPlayer(lecon);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [saveStatus, setSaveStatus] = useState<SessionSaveStatus>("idle");
  const accumulatedMsRef = useRef(0);
  const playStartedAtRef = useRef<number | null>(null);

  const hasSavedAttemptRef = useRef(false);
  const isSavingRef = useRef(false)

  const snapshotRef = useRef({leconId: lecon.lecon_id, evaluations: player.evaluations, isReversed: player.isReversed, writtenAnswers : player.writtenAnswers })

  useEffect( () => {

      snapshotRef.current = {leconId : lecon.lecon_id , evaluations :player.evaluations, isReversed :player.isReversed, writtenAnswers : player.writtenAnswers}
      
  }, [lecon.lecon_id, player.evaluations, player.isReversed, player.writtenAnswers])

  useEffect( () => {
    if (player.isPlaying && playStartedAtRef.current === null){
      playStartedAtRef.current = Date.now()
    }
    if (!player.isPlaying && playStartedAtRef.current !== null){
      accumulatedMsRef.current += Date.now() - playStartedAtRef.current;
      playStartedAtRef.current = null;
    }
  },[player.isPlaying])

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

  const  getListeningDurationSeconds = useCallback(() =>  {
    
    const currentRunMs = playStartedAtRef.current !== null ? Date.now() - playStartedAtRef.current : 0
    return Math.max(0, Math.floor((accumulatedMsRef.current + currentRunMs) / 1000))

  },[])

  const saveCurrentSession = useCallback((options?: {background?: boolean}) => {

    const background = options?.background ?? false;
    if (hasSavedAttemptRef.current || isSavingRef.current){return;}
    const {leconId, evaluations, isReversed, writtenAnswers} = snapshotRef.current
    const revTab = Object.entries(evaluations)
    const revisions = revTab.map(([mot_id, result]) => ({
      mot_id, est_correct : result === "correct", ...( mot_id in writtenAnswers ? { texte_saisi: writtenAnswers[mot_id]} : {} )
    }))
    const dureeSecondes = getListeningDurationSeconds()
    if(revisions.length === 0 && dureeSecondes < MIN_PASSIVE_DURATION_SECONDS) {return;}

    const payload :SaveSessionPayload = {sens_revision: isReversed ? "trad_vers_source" : "source_vers_trad",
                                        duree_ecoute_secondes: dureeSecondes,
                                        revisions}
    hasSavedAttemptRef.current = true;
    isSavingRef.current = true;

    if (!background) {
      queueMicrotask(() => {
        if (isSavingRef.current) {
          setSaveStatus("saving");
        }
      });
    }  

    saveLessonSession(leconId, payload).then( () => {
      isSavingRef.current = false;
      if (!background){
        setSaveStatus("saved");
      }
    }).catch(() => {
      isSavingRef.current = false;
      if (!background){
        hasSavedAttemptRef.current = false;
        setSaveStatus("error");
      }
    })

  },[getListeningDurationSeconds ])

  useEffect( () => {
      if(player.phase === "completed"){
        saveCurrentSession();
      }    
  },[player.phase, saveCurrentSession])

  useEffect ( () => {
    function handlePageHide(){
      saveCurrentSession({background: true})
    }
    window.addEventListener("pagehide", handlePageHide)
    return () => {window.removeEventListener("pagehide", handlePageHide);
      saveCurrentSession({background: true})
    }
  },[saveCurrentSession])

  function handleQuit(){
    saveCurrentSession({background : true})
    player.stop();
    onQuit()
  }

  function handleRestart(){
    saveCurrentSession({background : true});
    hasSavedAttemptRef.current = false
    isSavingRef.current = false;
    accumulatedMsRef.current = 0;
    playStartedAtRef.current = null;
    setSaveStatus("idle");
    player.restart()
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
            : "h-[calc(100dvh-14.5rem)] min-h-115 max-h-190"
        }`}
      >
        <PlayerStage    
            currentMot={player.currentMot}
            phase={player.phase}
            isPlaying={player.isPlaying}
            isTranslationVisible={player.isTranslationVisible}
            isReversed={player.isReversed}
            isWritingMode={player.isWritingMode}
            isWritingTimerEnabled={player.isWritingTimerEnabled}
            hasTranslation={player.hasTranslation}
            totalMots={player.totalMots}
            waitingTotalMs={player.waitingTotalMs}
            waitingRemainingMs={player.waitingRemainingMs}
            writtenDraft={player.writtenDraft}
            saveStatus={saveStatus}
            currentEvaluation={player.currentEvaluation}
            currentWrittenAnswer={player.currentWrittenAnswer}
            evaluationSummary={player.evaluationSummary}
            onSkip={player.skip}
            onRestart={handleRestart}
            onEvaluate={player.evaluateCurrentWord}
            onWrittenDraftChange={player.setWrittenDraft}
            onSubmitWrittenAnswer={player.submitWrittenAnswer}
            onOverrideWrittenAnswer={player.overrideWrittenAnswer}
            onContinueWrittenReview={player.continueWrittenReview}
            onToggleWritingTimer={player.toggleWritingTimer}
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
            canUseWritingMode={player.canUseWritingMode}
            progressPercent={player.progressPercent}
            isFullscreen={isFullscreen}
            isShuffled={player.isShuffled}
            isWritingMode={player.isWritingMode}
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
            onToggleWritingMode={player.toggleWritingMode}
        />
      </div>
    </div>
  );
}