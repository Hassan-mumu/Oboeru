"use client";

import React, { useState, useRef, useEffect } from "react";
import { Pause, Play } from "lucide-react";
import Card from "@/src/components/ui/Card";
import Button from "@/src/components/ui/Button";
import AlertMessage from "@/src/components/ui/AlertMessage";
import SegmentedBar from "@/src/components/ui/SegmentedBar";
import SpeedSelector from "@/src/components/ui/SpeedSelector";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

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
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Applique le volume et la vitesse en direct si un aperçu est en cours de lecture
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.min(1, Math.max(0, volume / 100));
      audioRef.current.playbackRate = vitesse;
    }
  }, [volume, vitesse]);

  const handleVoixChange = (newVoix: string) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setIsLoading(false);
    setAudioError(null);
    setVoix(newVoix);
  };

  const handleTogglePlay = () => {
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }

    if (isLoading) return;
    setAudioError(null);
    setIsLoading(true);

    const url = `${API_BASE_URL}/test-tts/?voix=${voix}`;

    if (audioRef.current) {
      audioRef.current.pause();
    }

    const audio = new Audio(url);
    audio.volume = Math.min(1, Math.max(0, volume / 100));
    audio.playbackRate = vitesse;
    audioRef.current = audio;

    audio.onloadeddata = () => {
      setIsLoading(false);
      setIsPlaying(true);
      audio.play();
    };

    audio.onended = () => {
      setIsPlaying(false);
    };

    audio.onerror = () => {
      setIsLoading(false);
      setIsPlaying(false);
      setAudioError(
        "Impossible de charger l'aperçu audio. Vérifiez que le backend est lancé."
      );
    };
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [voix]);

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

        {/* Bouton d'aperçu */}
        <div className="pt-2">
          <Button
            type="button"
            variant="primary"
            onClick={handleTogglePlay}
            isLoading={isLoading}
            loadingText="Génération de l'audio..."
            aria-label={
              isPlaying ? "Mettre l'aperçu en pause" : "Écouter l'aperçu"
            }
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4" />
                <span>Mettre en pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>Écouter un aperçu</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
}