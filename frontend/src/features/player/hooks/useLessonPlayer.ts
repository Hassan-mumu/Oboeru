"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LeconDetail, MotLecteur } from "@/src/types/lecons";
import { getMotAudioUrl } from "@/src/api/lecons";

export type PlayerPhase =
  | "idle"
  | "playing_source"
  | "waiting"
  | "playing_translation"
  | "completed";

const FALLBACK_SOURCE_MS = 1200;
const FALLBACK_TRANSLATION_MS = 2000;
const TRANSITION_NEXT_WORD_MS = 800;

function normalizeInitialVolume(rawVolume?: number): number {

  if (typeof rawVolume !== "number" || Number.isNaN(rawVolume)) {return 1;}
  if (rawVolume > 1) {rawVolume = rawVolume / 100}

  return Math.min(Math.max(rawVolume,0),1) 
}

export function useLessonPlayer(lecon: LeconDetail) {
    const mots = lecon.mots;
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

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const timerRef = useRef<ReturnType <typeof setTimeout> | null>(null);
    const volumeRef = useRef(volume);
    const silenceRef = useRef(silenceSeconds);
    const isMutedRef = useRef(isMuted);

    const currentMot : MotLecteur | null = mots[currentIndex] ? mots[currentIndex] : null
    const hasTranslation = utiliserTraduction && Boolean(currentMot?.mot_traduction)

    const clearMedia = useCallback(
      () => {
        if (timerRef.current !== null){
            clearTimeout(timerRef.current);
            timerRef.current = null;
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
    const currentMotId = currentMot?.mot_id ?? null;
    const hasAudioSource = currentMot?.a_audio_source ?? false;
    const hasAudioTranslation = currentMot?.a_audio_traduction ?? false;

    useEffect(() => {
        clearMedia();

        if ( !isPlaying || !currentMotId || phase === "idle" || phase === "completed"){ return clearMedia}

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
            playAudioFile("source",() => setPhase("waiting"), FALLBACK_SOURCE_MS )

        }else if (phase === "waiting"){
            schedule(() => {
                if(hasTranslation){setPhase("playing_translation");}
                else {advanceToNextWord();}
            }, silenceRef.current * 1000);

        }else if (phase === "playing_translation"){
            playAudioFile("traduction", ()=> schedule(advanceToNextWord, TRANSITION_NEXT_WORD_MS), FALLBACK_TRANSLATION_MS)
        }

        return () => {
        cancelled = true;
        clearMedia();
        };
    }, [advanceToNextWord,
        clearMedia,
        currentMotId,
        hasAudioSource,
        hasAudioTranslation,
        hasTranslation,
        lecon.lecon_id,
        phase,
        playbackRate,
        isPlaying,
        currentIndex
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
        clearMedia()
        if(phase === "playing_translation"){advanceToNextWord()}
        else if (hasTranslation){setPhase("playing_translation")}
        else{advanceToNextWord()}
      },
      [totalMots, clearMedia, advanceToNextWord, hasTranslation, phase],
    )

    const goToIndex = useCallback(
      (index : number) => {

        if(totalMots === 0){return;}
        index =  Math.max(Math.min(totalMots - 1, index),0);
        clearMedia();
        setCurrentIndex(index);
        if(isPlaying){setPhase("playing_source");}
        else{setPhase("idle");}
      },
      [totalMots, clearMedia, isPlaying],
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
        setCurrentIndex(0);
        setPhase("playing_source");
        setIsPlaying(true);
        
      },
      [clearMedia, totalMots],
    )

    const stop = useCallback(
      () => {
        clearMedia();
        setIsPlaying(false);
        setPhase("idle");
        setCurrentIndex(0);
      },
      [clearMedia],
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
        hasTranslation,
        isTranslationVisible: phase === "playing_translation",
        canGoPrevious: currentIndex > 0 || phase === "completed",
        canGoNext: currentIndex < totalMots - 1,
        progressPercent: totalMots > 0 ? ((currentIndex + 1) / totalMots) * 100 : 0,
        play, pause, togglePlayPause, skip, goToIndex, next, previous, restart, stop, setVolume, setSilenceSeconds, toggleMute,
  };

}