"use client";

import { useState } from "react";
import {
  LangueTraduction,
  UpdatePreferencesPayload,
  UserResponse,
  VoixAudio,
} from "@/src/types/auth";
import { updatePreferences } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import Card from "@/src/components/ui/Card";
import AlertMessage from "@/src/components/ui/AlertMessage";
import Button from "@/src/components/ui/Button";

interface AudioPreferencesCardProps {
  user: UserResponse;
}

export default function AudioPreferencesCard({
  user,
}: AudioPreferencesCardProps) {
  const { refreshUser } = useAuth();
  const prefs = user.preferences_globales;

    const [voix,setVoix] = useState(prefs.voix)
    const [volume, setVolume] = useState(prefs.volume)
    const [vitesse, setVitesse] = useState(prefs.vitesse)
    const [silence, setSilence] = useState(prefs.silence)
    const [utiliserTraduction,setUtiliserTraduction] = useState(prefs.utiliser_traduction)
    const [langueTraduction, setLangueTraduction] = useState(prefs.langue_traduction)

    const [isSubmitting, setIsSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [successMessage, setSuccessMessage] = useState<string | null>(null)

    const hasChangeVoix = voix !== prefs.voix
    const hasChangeVolume = volume !== prefs.volume
    const hasChangeVitesse = vitesse !== prefs.vitesse
    const hasChangeSilence = silence !== prefs.silence
    const hasChangeUtiliserTraduction = utiliserTraduction !== prefs.utiliser_traduction
    const hasChangeLangueTraduction = langueTraduction !== prefs.langue_traduction

    const hasChanges = hasChangeVoix || hasChangeVolume || hasChangeVitesse || hasChangeSilence || hasChangeUtiliserTraduction || hasChangeLangueTraduction

  const getProgressStyle = (value: number, min: number, max: number) => {
    const percentage = ((value - min) / (max - min)) * 100;
    return {
      background: `linear-gradient(to right, #2A5B45 ${percentage}%, #e5e7eb ${percentage}%)`,
    };
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!hasChanges){return;}
    try {
      setError(null);
      setSuccessMessage(null);
      setIsSubmitting(true);

      const payload : UpdatePreferencesPayload = {}
      if (hasChangeVoix){payload.voix = voix;}
      if (hasChangeVolume){payload.volume = volume;}
      if (hasChangeVitesse){payload.vitesse = vitesse;}
      if (hasChangeSilence){payload.silence = silence;}
      if (hasChangeUtiliserTraduction){payload.utiliser_traduction = utiliserTraduction}
      if (hasChangeLangueTraduction){payload.langue_traduction = langueTraduction}

      await updatePreferences(payload);
      await refreshUser();
      setSuccessMessage("Les préférences ont été mises à jour.");

    }catch (err) {
      let error_message = "Une erreur est survenue lors de l'envoi.";
      if (err instanceof Error){ error_message = err.message;}
      setError(error_message);

    }finally{
      setIsSubmitting(false);
    }

  }

  return (
    <Card
      title="Paramètres Audio et de Révision"
      subtitle="Ces réglages seront appliqués automatiquement à vos prochains projets."
    >
      {error && (
        <AlertMessage variant="error" message={error} className="mb-4" />
      )}
      {successMessage && (
        <AlertMessage
          variant="success"
          message={successMessage}
          className="mb-4"
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Type de voix */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="pref-voix"
            className="text-sm font-medium text-gray-700"
          >
            Type de voix
          </label>
          <select
            id="pref-voix"
            value={voix}
            onChange={(e) => setVoix(e.target.value as VoixAudio)}
            className="w-full cursor-pointer rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 transition-colors duration-200 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45]"
          >
            <option value="nova">Voix Féminine (Douce)</option>
            <option value="alloy">Voix Neutre (Standard)</option>
            <option value="onyx">Voix Masculine (Profonde)</option>
          </select>
        </div>

        {/* Volume */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="pref-volume" className="font-medium text-gray-700">
              Volume
            </label>
            <span className="font-medium text-gray-600">{volume}%</span>
          </div>
          <input
            id="pref-volume"
            type="range"
            min="0"
            max="200"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            style={getProgressStyle(volume, 0, 200)}
            className="h-2 w-full cursor-pointer appearance-none rounded-lg accent-[#2A5B45]"
          />
        </div>

        {/* Vitesse de lecture */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="pref-vitesse" className="font-medium text-gray-700">
              Vitesse de lecture
            </label>
            <span className="font-medium text-gray-600">{vitesse}%</span>
          </div>
          <input
            id="pref-vitesse"
            type="range"
            min="50"
            max="200"
            value={vitesse}
            onChange={(e) => setVitesse(Number(e.target.value))}
            style={getProgressStyle(vitesse, 50, 200)}
            className="h-2 w-full cursor-pointer appearance-none rounded-lg accent-[#2A5B45]"
          />
        </div>

        {/* Silence entre les phrases */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <label htmlFor="pref-silence" className="font-medium text-gray-700">
              Silence entre les phrases
            </label>
            <span className="font-medium text-gray-600">{silence} sec</span>
          </div>
          <input
            id="pref-silence"
            type="range"
            min="0"
            max="10"
            step="0.5"
            value={silence}
            onChange={(e) => setSilence(Number(e.target.value))}
            style={getProgressStyle(silence, 0, 10)}
            className="h-2 w-full cursor-pointer appearance-none rounded-lg accent-[#2A5B45]"
          />
        </div>

        <div className="h-px w-full bg-gray-100" />

        {/* Préférences de traduction / langue */}
        <div className="space-y-3">
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={utiliserTraduction}
              onChange={(e) => setUtiliserTraduction(e.target.checked)}
              className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-[#2A5B45] focus:ring-[#2A5B45]"
            />
            <span className="text-sm font-medium text-gray-900">
              Utiliser la colonne de traduction détectée par défaut
            </span>
          </label>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="pref-langue"
              className={`text-sm font-medium transition-colors duration-200 ${
                utiliserTraduction ? "text-gray-400" : "text-gray-700"
              }`}
            >
              Langue de traduction par défaut
            </label>
            <select
              id="pref-langue"
              disabled={utiliserTraduction}
              value={langueTraduction}
              onChange={(e) =>
                setLangueTraduction(e.target.value as LangueTraduction)
              }
              className="w-full cursor-pointer rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 transition-colors duration-200 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45] disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-400"
            >
              <option value="">[Sélectionner, ex: Français]</option>
              <option value="fr">Français</option>
              <option value="en">Anglais</option>
            </select>
          </div>
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            loadingText="Enregistrement..."
            disabled={!hasChanges}
            className="w-full"
          >
            Enregistrer les préférences
          </Button>
        </div>
      </form>
    </Card>
  );
}