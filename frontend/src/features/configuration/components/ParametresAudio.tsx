"use client";

import React, { useState, useRef, useEffect } from "react";
import { Pause, Play } from "lucide-react";
import Card from "@/src/components/ui/Card";
import Button from "@/src/components/ui/Button";
import AlertMessage from "@/src/components/ui/AlertMessage";
import {ParametresAudioProps} from "@/src/types/generation"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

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

  const getProgressStyle = (value: number, min: number, max: number) => {
    const percentage = ((value - min) / (max - min)) * 100;
    return {
      background: `linear-gradient(to right, #2A5B45 ${percentage}%, #e5e7eb ${percentage}%)`,
    };
  };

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

        {/* Curseur : Volume */}
        <div className="flex items-center gap-4">
          <label htmlFor="volume" className="w-20 text-sm font-medium text-gray-700">
            Volume
          </label>
          <input
            id="volume"
            type="range"
            min="0"
            max="200"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            style={getProgressStyle(volume, 0, 200)}
            className="h-2 flex-1 cursor-pointer appearance-none rounded-lg accent-[#2A5B45]"
          />
          <span className="w-16 text-right text-sm font-medium text-gray-700">
            {volume}%
          </span>
        </div>

        {/* Curseur : Vitesse */}
        <div className="flex items-center gap-4">
          <label htmlFor="vitesse" className="w-20 text-sm font-medium text-gray-700">
            Vitesse
          </label>
          <input
            id="vitesse"
            type="range"
            min="50"
            max="200"
            value={vitesse}
            onChange={(e) => setVitesse(Number(e.target.value))}
            style={getProgressStyle(vitesse, 50, 200)}
            className="h-2 flex-1 cursor-pointer appearance-none rounded-lg accent-[#2A5B45]"
          />
          <span className="w-16 text-right text-sm font-medium text-gray-700">
            {vitesse}%
          </span>
        </div>

        {/* Curseur : Silence */}
        <div className="flex items-center gap-4">
          <label htmlFor="silence" className="w-20 text-sm font-medium text-gray-700">
            Silence
          </label>
          <input
            id="silence"
            type="range"
            min="0"
            max="10"
            step="0.5"
            value={silence}
            onChange={(e) => setSilence(Number(e.target.value))}
            style={getProgressStyle(silence, 0, 10)}
            className="h-2 flex-1 cursor-pointer appearance-none rounded-lg accent-[#2A5B45]"
          />
          <span className="w-16 text-right text-sm font-medium text-gray-700">
            {silence} sec
          </span>
        </div>

        {/* Bouton d'aperçu */}
        <div className="pt-2">
          <Button
            type="button"
            variant="primary"
            onClick={handleTogglePlay}
            isLoading={isLoading}
            loadingText="Génération de l'audio..."
            aria-label={isPlaying ? "Mettre l'aperçu en pause" : "Écouter l'aperçu"}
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