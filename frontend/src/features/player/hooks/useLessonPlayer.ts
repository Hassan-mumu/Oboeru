"use client";

import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { getMotAudioUrl } from "@/src/api/lecons";

import { LeconDetail, MotLecteur } from "@/src/types/lecons";
import {PlayerPhase, EvaluationResult, SessionEvaluationSummary} from "@/src/types/player"

import { shuffleArray } from "@/src/utils/shuffle"
import { compareWrittenAnswer } from "@/src/features/player/utils/writtenAnswer";

const FALLBACK_SOURCE_MS = 1200;
const FALLBACK_TRANSLATION_MS = 2000;
const TRANSITION_NEXT_WORD_MS = 800;
const COUNTDOWN_TICK_MS = 50;

function normalizeInitialVolume(rawVolume?: number): number {

  if (typeof rawVolume !== "number" || Number.isNaN(rawVolume)) {return 1;}
  if (rawVolume > 1) {rawVolume = rawVolume / 100}

  return Math.min(Math.max(rawVolume,0),1) 
}

export function useLessonPlayer(lecon: LeconDetail) {

    const [isShuffled, setIsShuffled] = useState(false);
    const [shuffledMot, setShuffledMot] = useState<MotLecteur[]>([]);

    const [isReversed, setIsReversed] = useState(false);

    const [isWritingMode, setIsWritingMode] = useState(false);
    const [writtenDraft, setWrittenDraftState ] = useState("");
    const [writtenAnswers, setWrittenAnswers] = useState<Record<string, string>>({});
    const [isWritingTimerEnabled, setIsWritingTimerEnabled] = useState(true);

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

    const isWritingModeRef = useRef(isWritingMode);
    const writtenDraftRef = useRef(writtenDraft);
    const submitWrittenAnswerRef = useRef<() => void>(() => {})
    const isWritingTimerEnabledRef = useRef(isWritingTimerEnabled);
    
    const currentMot : MotLecteur | null = mots[currentIndex] ? mots[currentIndex] : null;
    const hasTranslation = utiliserTraduction && Boolean(currentMot?.mot_traduction);

    const canReverse = utiliserTraduction && lecon.mots.some((m) => Boolean(m.mot_traduction?.trim()) );
    const effectiveReversed = hasTranslation && isReversed;

    const currentEvaluation : EvaluationResult | null = evaluations && currentMot ? evaluations[currentMot?.mot_id] ?? null : null; 

    const canUseWritingMode = canReverse
    const currentWrittenAnswer : string | null = currentMot ? (writtenAnswers[currentMot.mot_id] ?? null) : null
    const isUntimedWriting = isWritingMode && !isWritingTimerEnabled && hasTranslation;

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

    
    const setWrittenDraft = useCallback( (value: string) => {
      writtenDraftRef.current = value;
      setWrittenDraftState(value)
    },[])

    const resetWrittenDraft = useCallback( () => {
      writtenDraftRef.current = "";
      setWrittenDraftState("");
    },[])


    const toggleShuffle = useCallback(
      () => {
        if(lecon.mots.length <= 1){return;}
        clearMedia()
        resetCountdown()
        resetWrittenDraft()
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
      [clearMedia, resetCountdown, isShuffled, lecon.mots, isPlaying, resetWrittenDraft],
    )

    const toggleReverse = useCallback( () => {

        if (!canReverse){return;}
        clearMedia();
        resetCountdown();
        resetWrittenDraft()
        setIsReversed((prev)=>(!prev))
        if(isPlaying){setPhase("playing_source");}
        else if(phase !== "completed"){setPhase("idle");}

    }, [canReverse, isPlaying, clearMedia, phase, resetCountdown, resetWrittenDraft])

    const evaluationSummary : SessionEvaluationSummary = useMemo( () => {

      const keyTab = Object.values(evaluations)
      const correctCount = keyTab.filter((e) => e === "correct").length
      const incorrectCount = keyTab.filter((e) => e === "incorrect").length
      const evaluatedCount = correctCount + incorrectCount;
      const successRate = evaluatedCount > 0 ? Math.round((correctCount / evaluatedCount) * 100) : null

      return {correctCount, incorrectCount, evaluatedCount, successRate}

    }, [evaluations])

    useEffect ( () => {
        isWritingModeRef.current = isWritingMode
    },[isWritingMode])

    useEffect(() => {
      isWritingTimerEnabledRef.current = isWritingTimerEnabled;
    }, [isWritingTimerEnabled]);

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
        resetWrittenDraft()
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
      [totalMots, resetWrittenDraft],
    )

    const evaluateCurrentWord = useCallback( (result: EvaluationResult) => {

      if(!currentMot || phase !== "playing_translation"){return;}
      setEvaluations((prev) => ({...prev, [currentMot.mot_id] : result}))
      clearMedia(); resetCountdown();
      advanceToNextWord();  
    },[currentMot, phase, clearMedia, resetCountdown, advanceToNextWord])

    const toggleWritingMode = useCallback( () => {

      if(!canUseWritingMode){return;}

      const next = !isWritingMode;
      resetWrittenDraft();
      setIsWritingMode(next)

      if (phase === "waiting" && !isWritingTimerEnabled && hasTranslation){
        if(next){
          clearMedia()
          resetCountdown()
        }
        else{
          const totalMs = Math.max(Math.round(silenceRef.current * 1000),0)
          waitingRemainingRef.current = totalMs;
          setWaitingTotalMs(totalMs);
          setWaitingRemainingMs(totalMs);
        }
      }
    },[canUseWritingMode, resetWrittenDraft,hasTranslation, clearMedia, isWritingMode, isWritingTimerEnabled, phase, resetCountdown])

    const submitWrittenAnswer = useCallback( (rawInput?: string) => {
      if ((!currentMot || !hasTranslation) || (phase !== "playing_source" && phase !== "waiting") ){return;}
      const answerText = (rawInput ?? writtenDraftRef.current).trim();
      const expected = effectiveReversed ? currentMot.mot_source : (currentMot.mot_traduction ?? "");
      const isCorrect = compareWrittenAnswer(answerText, expected);
      const result : EvaluationResult = isCorrect ? "correct" : "incorrect";
      setEvaluations((prev) => ({...prev, [currentMot.mot_id]: result}));
      setWrittenAnswers((prev) => ({...prev, [currentMot.mot_id]: answerText}));
      clearMedia();
      resetCountdown();
      setPhase("playing_translation");
      if (!isCorrect){setIsPlaying(false);}
    },[clearMedia, currentMot, effectiveReversed, hasTranslation, phase, resetCountdown ])

    const toggleWritingTimer = useCallback( () => {

      const next = !isWritingTimerEnabled;
      setIsWritingTimerEnabled(next)

      if(phase === "waiting" && isWritingMode && hasTranslation){
        if (!next){
          clearMedia()
          resetCountdown();
        } 
        else{
          const totalMs = Math.max(Math.round(silenceRef.current * 1000),0)
          waitingRemainingRef.current = totalMs;
          setWaitingTotalMs(totalMs);
          setWaitingRemainingMs(totalMs);
        }
      }
    },[clearMedia, isWritingMode,hasTranslation, isWritingTimerEnabled,phase, resetCountdown ])

    useEffect( () => {
      submitWrittenAnswerRef.current = submitWrittenAnswer
    },[submitWrittenAnswer])

    const overrideWrittenAnswer = useCallback( () => {
      if(!currentMot || phase !== "playing_translation"){return;}
      setEvaluations((prev) => ({...prev, [currentMot.mot_id]: "correct"}))
      clearMedia(); resetCountdown(); resetWrittenDraft();
      if (currentIndex + 1 < totalMots){
        setIsPlaying(true);
      }
      advanceToNextWord();
    },[advanceToNextWord, clearMedia, currentIndex, currentMot, phase, resetCountdown, resetWrittenDraft, totalMots])

    const continueWrittenReview = useCallback( () => {
      if(phase !== "playing_translation"){return;}
      clearMedia(); resetCountdown(); resetWrittenDraft();
      if (currentIndex + 1 < totalMots){setIsPlaying(true)}
      advanceToNextWord();
    },[advanceToNextWord, clearMedia, currentIndex, phase, resetCountdown, resetWrittenDraft, totalMots ])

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

              if (isWritingModeRef.current && !isWritingTimerEnabledRef.current && hasTranslation){
                resetCountdown();
                setPhase("waiting");
              }
              else {
                const totalMs = Math.max(Math.round(silenceRef.current * 1000),0);
                waitingRemainingRef.current = totalMs;
                setWaitingTotalMs(totalMs);
                setWaitingRemainingMs(totalMs);
                setPhase("waiting");
              }
          },
          FALLBACK_SOURCE_MS )

        }else if (phase === "waiting"){
            if (isUntimedWriting){return clearMedia}
            const initialRemaining = waitingRemainingRef.current ?? Math.max(0, Math.round(silenceRef.current * 1000));
            if (initialRemaining <= 0){
              schedule(() => {
                resetCountdown();
                if (hasTranslation){
                  if(isWritingModeRef.current){
                    submitWrittenAnswerRef.current();
                  }else {setPhase("playing_translation");}
                }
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
                  if (hasTranslation){
                    if(isWritingModeRef.current){
                      submitWrittenAnswerRef.current()
                    }
                    else{
                      setPhase("playing_translation");
                    }
                  }               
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
        isUntimedWriting,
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
        resetWrittenDraft();
        if(isPlaying){setPhase("playing_source");}
        else{setPhase("idle");}
      },
      [totalMots, resetCountdown, clearMedia, isPlaying, resetWrittenDraft],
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

    const restart = useCallback(
      () => {
        if (totalMots === 0){return;}
        clearMedia();
        resetCountdown();
        setEvaluations({});
        setCurrentIndex(0);
        resetWrittenDraft()
        setWrittenAnswers({})
        setPhase("playing_source");
        setIsPlaying(true);
        if (isShuffled){setShuffledMot(shuffleArray(lecon.mots))}
      },
      [clearMedia,isShuffled, lecon.mots, resetCountdown, totalMots, resetWrittenDraft],
    )

    const stop = useCallback(
      () => {
        clearMedia();
        resetCountdown();
        setEvaluations({});
        resetWrittenDraft()
        setWrittenAnswers({})
        setIsPlaying(false);
        setPhase("idle");
        setCurrentIndex(0);
      },[clearMedia, resetCountdown, resetWrittenDraft],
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
        writtenDraft,
        writtenAnswers,
        currentWrittenAnswer,
        hasTranslation,
        isShuffled,
        isReversed,
        isTranslationVisible: phase === "playing_translation",
        isWritingMode,
        isWritingTimerEnabled,
        canGoPrevious: currentIndex > 0 || phase === "completed",
        canGoNext: currentIndex < totalMots - 1,
        canReverse,
        canUseWritingMode,
        progressPercent: totalMots > 0 ? ((currentIndex + 1) / totalMots) * 100 : 0,
        evaluations,
        currentEvaluation,
        evaluationSummary,
        play, pause, togglePlayPause, skip, goToIndex, next, previous, restart, stop, setVolume, continueWrittenReview,
        setSilenceSeconds, setWrittenDraft,submitWrittenAnswer, overrideWrittenAnswer, evaluateCurrentWord,
        toggleMute, toggleShuffle, toggleReverse, toggleWritingMode,toggleWritingTimer

  };
}