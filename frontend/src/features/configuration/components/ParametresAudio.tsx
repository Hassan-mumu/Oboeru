"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import Card from "@/src/components/ui/Card";
import Button from "@/src/components/ui/Button";
import AlertMessage from "@/src/components/ui/AlertMessage";
import SegmentedBar from "@/src/components/ui/SegmentedBar";
import SpeedSelector from "@/src/components/ui/SpeedSelector";
import { getPreviewAudioUrl } from "@/src/api/generation";

type PreviewPhase = "idle" | "source" | "waiting" | "traduction";

interface ParametresAudioProps {
  voix: string;
  setVoix: (val: string) => void;
  volume: number;
  setVolume: (val: number) => void;
  vitesse: number;
  setVitesse: (val: number) => void;
  silence: number;
  setSilence: (val: number) => void;
}

export default function ParametresAudio({
  voix,
  setVoix,
  volume,
  setVolume,
  vitesse,
  setVitesse,
  silence,
  setSilence,
}: ParametresAudioProps) {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [previewPhase, setPreviewPhase] = useState<PreviewPhase>("idle");
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volumeRef = useRef(volume);
  const vitesseRef = useRef(vitesse);
  const silenceRef = useRef(silence);

  useEffect ( () => {
    volumeRef.current = volume;
    vitesseRef.current = vitesse;
    silenceRef.current = silence;

    if (audioRef.current){
      audioRef.current.volume = Math.max(Math.min(1,volume / 100),0);
      audioRef.current.playbackRate = vitesse ;
    }
  
  },[volume, vitesse, silence])

  const stopPreview = useCallback(
    () => {
      if(timerRef.current !== null){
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
      setIsPlaying(false);
      setIsLoading(false);
      setPreviewPhase("idle");
    },
    [],
  )

  function playPart(partie: "source" | "traduction", onDone: () => void){

    setIsLoading(true);
    setPreviewPhase(partie);

    const audio = new Audio(getPreviewAudioUrl(voix, partie));
    audio.volume = Math.max(Math.min(volumeRef.current / 100, 1),0);
    audio.playbackRate = vitesseRef.current;
    audioRef.current = audio;

    audio.onended =  () => {
      if (audioRef.current === audio){
        onDone();
      }
    };
    
    audio.onerror = () => {
      if (audioRef.current === audio) {
        stopPreview();
        setAudioError("Impossible de charger l'aperçu audio. Vérifiez que le backend est lancé.")
      }
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function"){
      playPromise.then(() => {
         if (audioRef.current === audio)
         setIsLoading(false); }
      ).catch( () => {
         if (audioRef.current === audio) {
          stopPreview();
          setAudioError("Impossible de charger l'aperçu audio. Vérifiez que le backend est lancé.");
        }
      })  
    }else {
      setIsLoading(false);
    }
  }

  function handleVoixChange(newVoix: string){
    stopPreview();
    setAudioError(null);
    setVoix(newVoix);
  }

  function handleTogglePlay(){
    if (isPlaying || isLoading){
      stopPreview();
      return;
    }
    stopPreview();
    setAudioError(null);
    setIsPlaying(true);
    playPart("source", () => {
      const delayMs = Math.max(0, silenceRef.current) * 1000
      if (delayMs === 0) {
        playPart("traduction", stopPreview)
      } else {
        setPreviewPhase("waiting");
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          playPart("traduction", stopPreview)
        }, delayMs);
      }

    })

  }

  useEffect( () => {
    return stopPreview
  }, [voix, stopPreview])

  const phaseBadgeText =
    previewPhase === "source"
      ? "1/2 — Mot source..."
      : previewPhase === "waiting"
        ? `Silence (${silence} sec)...`
        : previewPhase === "traduction"
          ? "2/2 — Traduction..."
          : null;

  return (
    <Card title="Paramètres Audio">
      <div className="space-y-5">
        {audioError && <AlertMessage variant="error" message={audioError} />}

        {/* Type de voix */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="voix" className="text-sm font-medium text-gray-700">
            Type de voix
          </label>
          <select
            id="voix"
            value={voix}
            onChange={(e) => handleVoixChange(e.target.value)}
            className="w-full cursor-pointer rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 transition-colors duration-200 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45]"
          >
            <option value="nova">Voix Féminine (Douce)</option>
            <option value="alloy">Voix Neutre (Standard)</option>
            <option value="onyx">Voix Masculine (Profonde)</option>
          </select>
        </div>

        <div className="h-px w-full bg-gray-100" />

        <SegmentedBar
          label="Volume"
          value={volume}
          min={0}
          max={100}
          step={5}
          onChange={setVolume}
          formatValue={(v) => `${v}%`}
        />

        <SpeedSelector
          label="Vitesse de lecture"
          value={vitesse}
          onChange={setVitesse}
        />

        <SegmentedBar
          label="Silence entre les phrases"
          value={silence}
          min={0}
          max={10}
          step={0.5}
          onChange={setSilence}
          formatValue={(v) => `${v} sec`}
        />

        {/* Bouton d'aperçu + indicateur de phase */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button
            type="button"
            variant="primary"
            onClick={handleTogglePlay}
            isLoading={isLoading}
            loadingText="Chargement de l'aperçu..."
            aria-label={
              isPlaying ? "Arrêter l'aperçu" : "Écouter l'aperçu"
            }
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4" />
                <span>Arrêter l&apos;aperçu</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>Écouter un aperçu</span>
              </>
            )}
          </Button>

          {phaseBadgeText && (
            <span className="rounded-full bg-[#2A5B45]/10 px-3 py-1 text-xs font-medium text-[#2A5B45]">
              {phaseBadgeText}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}