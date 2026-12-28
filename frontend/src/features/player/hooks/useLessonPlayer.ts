"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { LeconDetail, MotLecteur } from "@/src/types/lecons";
import { getMotAudioUrl } from "@/src/api/lecons";
import { shuffleArray } from "@/src/utils/shuffle"
import {PlayerPhase, EvaluationResult, SessionEvaluationSummary} from "@/src/types/player"

const FALLBACK_SOURCE_MS = 1200;
const FALLBACK_TRANSLATION_MS = 2000;
const TRANSITION_NEXT_WORD_MS = 800;
const COUNTDOWN_TICK_MS = 50;

function normalizeInitialVolume(rawVolume?: number): number {

  if (typeof rawVolume !== "number" || Number.isNaN(rawVolume)) {return 1;}
  if (rawVolume > 1) {rawVolume = rawVolume / 100}

  return Math.min(Math.max(rawVolume,0),1) 
}


// TODO 2 — État `evaluations` et valeurs dérivées
// - Importer `useMemo` depuis `"react"` ainsi que `EvaluationResult` et `SessionEvaluationSummary`
//   depuis `@/src/types/player`.
// - Déclarer l'état `evaluations` de type `Record<string, EvaluationResult>` (défaut `{}`).
// - Calculer `currentEvaluation` (`EvaluationResult | null`) :
//     l'évaluation enregistrée pour `currentMot.mot_id`, ou `null` s'il n'y en a pas.
// - Calculer `evaluationSummary` (`SessionEvaluationSummary`) via `useMemo` dépendant de `evaluations` :
//     * parcourir `Object.values(evaluations)` pour compter `correctCount` et `incorrectCount` ;
//     * `evaluatedCount = correctCount + incorrectCount` ;
//     * `successRate = evaluatedCount > 0 ? Math.round((correctCount / evaluatedCount) * 100) : null`.

export function useLessonPlayer(lecon: LeconDetail) {

    const [isShuffled, setIsShuffled] = useState(false);
    const [shuffledMot, setShuffledMot] = useState<MotLecteur[]>([]);

    const [isReversed, setIsReversed] = useState(false);

    const [evaluations, setEvaluations] = useState<Record<string, EvaluationResult>>({})

    const mots = isShuffled ? shuffledMot :  lecon.mots
    const totalMots = mots.length;

    const silence = lecon.parametres_audio.silence ?? 3;
    const speed = lecon.parametres_audio.vitesse ?? 1;
    const playbackRate =  speed >= 0.5 && speed <= 2 ? speed : 1 ;
    const utiliserTraduction = lecon.parametres_sortie.utiliser_traduction ?? true;

    const [currentIndex, setCurrentIndex] = useState(0);
    const [phase, setPhase] = useState<PlayerPhase>("idle");
    const [isPlaying, setIsPlaying] = useState(false);
    const [volume, setVolumeState] = useState( () => normalizeInitialVolume(lecon.parametres_audio.volume));
    const [silenceSeconds, setSilenceSecondsState] = useState(silence >= 0 && silence <= 10 ? silence : 3 )
    const [isMuted, setIsMuted] = useState(false);

    const [waitingTotalMs, setWaitingTotalMs] = useState(0);
    const [waitingRemainingMs, setWaitingRemainingMs] = useState(0);

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const timerRef = useRef<ReturnType <typeof setTimeout> | null>(null);
    const volumeRef = useRef(volume);
    const silenceRef = useRef(silenceSeconds);
    const isMutedRef = useRef(isMuted);

    const intervalRef = useRef<ReturnType <typeof setInterval> | null >(null);
    const waitingRemainingRef = useRef<number | null>(null);

    const currentMot : MotLecteur | null = mots[currentIndex] ? mots[currentIndex] : null;
    const hasTranslation = utiliserTraduction && Boolean(currentMot?.mot_traduction);

    const canReverse = utiliserTraduction && lecon.mots.some((m) => Boolean(m.mot_traduction?.trim()) );
    const effectiveReversed = hasTranslation && isReversed;

    const currentEvaluation : EvaluationResult | null = evaluations && currentMot ? evaluations[currentMot?.mot_id] ?? null : null; 

    const clearMedia = useCallback(
      () => {
        if (timerRef.current !== null){
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        if (intervalRef.current !== null){
            clearInterval(intervalRef.current);
            intervalRef.current = null
        }

        if (audioRef.current){
            audioRef.current.onended = null;
            audioRef.current.onerror = null;
            audioRef.current.pause();
            audioRef.current.removeAttribute("src");
            audioRef.current = null;
        }
      },
      [],
    )

    const resetCountdown = useCallback( ()=> {
      waitingRemainingRef.current = null;
      setWaitingTotalMs(0);
      setWaitingRemainingMs(0)
    }, [])


    const toggleShuffle = useCallback(
      () => {
        if(lecon.mots.length <= 1){return;}
        clearMedia()
        resetCountdown()
        if (!isShuffled){
          const nextShuffledMot = shuffleArray(lecon.mots);
          setShuffledMot(nextShuffledMot);
          setIsShuffled(true);
        } 
        else {
          setIsShuffled(false);
          setShuffledMot([])
        }
        setCurrentIndex(0)
        if(isPlaying){setPhase("playing_source")}
        else{setPhase("idle")}
      },
      [clearMedia, resetCountdown, isShuffled, lecon.mots, isPlaying],
    )

    const toggleReverse = useCallback( () => {

        if (!canReverse){return;}
        clearMedia();
        resetCountdown();
        setIsReversed((prev)=>(!prev))
        if(isPlaying){setPhase("playing_source");}
        else if(phase !== "completed"){setPhase("idle");}

    }, [canReverse, isPlaying, clearMedia, phase, resetCountdown])

    const evaluationSummary : SessionEvaluationSummary = useMemo( () => {

      const keyTab = Object.values(evaluations)
      const correctCount = keyTab.filter((e) => e === "correct").length
      const incorrectCount = keyTab.filter((e) => e === "incorrect").length
      const evaluatedCount = correctCount + incorrectCount;
      const successRate = evaluatedCount > 0 ? Math.round((correctCount / evaluatedCount) * 100) : null

      return {correctCount, incorrectCount, evaluatedCount, successRate}

    }, [evaluations])

    useEffect(() => {
        volumeRef.current = volume;
        isMutedRef.current = isMuted;
        if (audioRef.current){
            audioRef.current.volume = isMuted ? 0 : volume
        }
    },[isMuted, volume])

    useEffect(() => {
        silenceRef.current = silenceSeconds;
    }, [silenceSeconds])
    
    const setSilenceSeconds = useCallback(
      (nextSilence: number) => {
        const clamped = Math.max(Math.min(nextSilence, 10), 0) 
        setSilenceSecondsState(clamped)
      },
      [],
    )
    

    const advanceToNextWord = useCallback(
      () => {
        setCurrentIndex((prev)=> {
            if (prev + 1 < totalMots){
                setPhase("playing_source");
                return prev + 1
            }
            setPhase("completed");
            setIsPlaying(false);
            return prev;
        })
      },
      [totalMots],
    )

// TODO 3 — Action `evaluateCurrentWord` (`useCallback`)
// - Paramètre : `result: EvaluationResult`, retour `void`.
// - Garde : ne rien faire si `!currentMot` OU `phase !== "playing_translation"`.
// - Enregistrer l'évaluation de façon immuable :
//     `setEvaluations((prev) => ({ ...prev, [currentMot.mot_id]: result }))`.
// - Nettoyer l'audio et le chrono (`clearMedia()`, `resetCountdown()`).
// - Passer directement au mot suivant via `advanceToNextWord()`.

    const evaluateCurrentWord = useCallback( (result: EvaluationResult) => {

      if(!currentMot || phase !== "playing_translation"){return;}
      setEvaluations((prev) => ({...prev, [currentMot.mot_id] : result}))
      clearMedia(); resetCountdown();
      advanceToNextWord();  
    },[currentMot, phase, clearMedia, resetCountdown, advanceToNextWord])

    const currentMotId = currentMot?.mot_id ?? null;
    const hasAudioSource = currentMot?.a_audio_source ?? false;
    const hasAudioTranslation = currentMot?.a_audio_traduction ?? false;

    useEffect(() => {
        clearMedia();

        if ( !isPlaying || !currentMotId || phase === "idle" || phase === "completed"){ return clearMedia}

        const firstAudioType = effectiveReversed ? "traduction" : "source"
        const secondAudioType = !effectiveReversed ? "traduction" : "source"

        let cancelled = false;

        const schedule = (fn: () => void, delayMs: number) => {
            timerRef.current = setTimeout(() => {
                if(!cancelled){
                    fn()
                }
            }, delayMs);
        };

        const playAudioFile = (
        typeAudio: "source" | "traduction",
        onDone: () => void,
        fallbackMs: number
        ) => {
                const hasAudio = typeAudio === "source" ? hasAudioSource : hasAudioTranslation  
                if (!hasAudio) {
                    schedule(onDone, fallbackMs);
                    return;
                } 

                const audio = new Audio();
                audio.crossOrigin = "use-credentials";
                audio.volume = isMutedRef.current ? 0 : volumeRef.current
                audio.playbackRate = playbackRate
                audio.src = getMotAudioUrl(lecon.lecon_id, currentMotId, typeAudio)
                
                audio.onended = () =>{if (!cancelled){onDone();}} 
                audio.onerror = () =>{if (!cancelled){schedule(onDone,fallbackMs)}};
                                
                audioRef.current = audio;
                const playPromise = audio.play();
                if (playPromise && typeof playPromise.catch === "function"){
                    playPromise.catch( () => {
                        if (!cancelled){schedule(onDone,fallbackMs);}
                    });
                }
        };   

        if (phase === "playing_source"){
          playAudioFile(firstAudioType, () => {

              const totalMs = Math.max(Math.round(silenceRef.current * 1000),0);
              waitingRemainingRef.current = totalMs;
              setWaitingTotalMs(totalMs);
              setWaitingRemainingMs(totalMs);
              setPhase("waiting");
          },
          FALLBACK_SOURCE_MS )

        }else if (phase === "waiting"){
            const initialRemaining = waitingRemainingRef.current ?? Math.max(0, Math.round(silenceRef.current * 1000));
            if (initialRemaining <= 0){
              schedule(() => {
                resetCountdown();
                if (hasTranslation){setPhase("playing_translation");}
                else{advanceToNextWord();}
              }, 0);
            }
            else {
              waitingRemainingRef.current = initialRemaining;
              intervalRef.current = setInterval(() => {
                if (cancelled){return;}
                const nextRemaining = Math.max((waitingRemainingRef.current ?? 0) - COUNTDOWN_TICK_MS, 0)
                waitingRemainingRef.current = nextRemaining;
                setWaitingRemainingMs(nextRemaining);
              
                if(nextRemaining <= 0){
                  clearMedia();
                  resetCountdown();
                  if (hasTranslation){setPhase("playing_translation");}
                  else{advanceToNextWord()}
                }
              }, COUNTDOWN_TICK_MS );
            } 
        }else if (phase === "playing_translation"){
            playAudioFile(secondAudioType, () => schedule(advanceToNextWord, TRANSITION_NEXT_WORD_MS), FALLBACK_TRANSLATION_MS)
        }

        return () => {
        cancelled = true;
        clearMedia();
        };
    }, [advanceToNextWord,
        clearMedia,
        resetCountdown,
        mots,
        currentMotId,
        hasAudioSource,
        hasAudioTranslation,
        hasTranslation,
        lecon.lecon_id,
        phase,
        playbackRate,
        isPlaying,
        currentIndex,
        effectiveReversed,
    ]);

    const play = useCallback(
      () => {
        if(totalMots === 0){return;}
        if(phase === "completed"){
            setCurrentIndex(0);
            setPhase("playing_source");
        }
        if(phase === "idle"){setPhase("playing_source")}
        setIsPlaying(true);
      },
      [totalMots, phase],
    )

    const pause = useCallback(
      () => {
        clearMedia();
        setIsPlaying(false);
      },
      [clearMedia],
    )

    const togglePlayPause = useCallback(
      () => {
        if(isPlaying){pause();}
        else {play()} 
      },
      [isPlaying, pause, play],
    )

    const skip = useCallback(
      () => {
        if (totalMots === 0 || phase === "completed"){return;}
        clearMedia();
        resetCountdown();
        if(phase === "playing_translation"){advanceToNextWord()}
        else if (hasTranslation){setPhase("playing_translation")}
        else{advanceToNextWord()}
      },
      [totalMots, clearMedia, resetCountdown, advanceToNextWord, hasTranslation, phase],
    )

    const goToIndex = useCallback(
      (index : number) => {

        if(totalMots === 0){return;}
        index =  Math.max(Math.min(totalMots - 1, index),0);
        clearMedia();
        resetCountdown();
        setCurrentIndex(index);
        if(isPlaying){setPhase("playing_source");}
        else{setPhase("idle");}
      },
      [totalMots, resetCountdown, clearMedia, isPlaying],
    )

    const next = useCallback(
      () => {
        if (currentIndex < totalMots - 1){goToIndex(currentIndex + 1);}
        
      },
      [currentIndex,totalMots, goToIndex],
    )

    const previous = useCallback(
      () => {
        if(phase === "completed" && totalMots > 0 ){
            goToIndex(totalMots -1);
            return;}
        if (currentIndex > 0) {goToIndex(currentIndex - 1)}    
      },
      [currentIndex, goToIndex, phase, totalMots],
    )

// TODO 4 — Réinitialisation & sortie du hook
// - Réinitialiser `evaluations` à `{}` dans `restart()` et dans `stop()`.
// - Exposer `evaluations`, `currentEvaluation`, `evaluationSummary` et `evaluateCurrentWord`
//   dans l'objet retourné par `useLessonPlayer`.     

    const restart = useCallback(
      () => {
        if (totalMots === 0){return;}
        clearMedia();
        resetCountdown();
        setEvaluations({});
        setCurrentIndex(0);
        setPhase("playing_source");
        setIsPlaying(true);
        if (isShuffled){setShuffledMot(shuffleArray(lecon.mots))}
      },
      [clearMedia,isShuffled, lecon.mots, resetCountdown, totalMots],
    )

    const stop = useCallback(
      () => {
        clearMedia();
        resetCountdown();
        setEvaluations({});
        setIsPlaying(false);
        setPhase("idle");
        setCurrentIndex(0);
      },[clearMedia, resetCountdown],
    )
    
    const setVolume = useCallback(
      (nextVolume : number) => {
        const clamped = Math.max(Math.min(nextVolume,1),0)
        setVolumeState(clamped);
        if (clamped > 0){setIsMuted(false);} 
      },
      [],
    )

    const toggleMute = useCallback(
      () => {
        setIsMuted((prev) => !prev)
      },
      [],
    )
    return {
        currentMot,
        currentIndex,
        totalMots,
        phase,
        isPlaying,
        volume,
        isMuted,
        silenceSeconds,
        waitingTotalMs,
        waitingRemainingMs,
        hasTranslation,
        isShuffled,
        isReversed,
        isTranslationVisible: phase === "playing_translation",
        canGoPrevious: currentIndex > 0 || phase === "completed",
        canGoNext: currentIndex < totalMots - 1,
        canReverse,
        progressPercent: totalMots > 0 ? ((currentIndex + 1) / totalMots) * 100 : 0,
        evaluations,
        currentEvaluation,
        evaluationSummary,
        play, pause, togglePlayPause, skip, goToIndex, next, previous, restart, stop, setVolume, setSilenceSeconds, evaluateCurrentWord,  toggleMute, toggleShuffle, toggleReverse
  };
}