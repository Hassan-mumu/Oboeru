"use client";

import { useState } from "react";
import {
  LangueTraduction,
  UpdatePreferencesPayload,
  UserResponse,
  VitesseAudio,
  VoixAudio,
} from "@/src/types/auth";
import { updatePreferences } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import Card from "@/src/components/ui/Card";
import AlertMessage from "@/src/components/ui/AlertMessage";
import Button from "@/src/components/ui/Button";
import SegmentedBar from "@/src/components/ui/SegmentedBar";
import SpeedSelector from "@/src/components/ui/SpeedSelector";

interface AudioPreferencesCardProps {
  user: UserResponse;
}

export default function AudioPreferencesCard({
  user,
}: AudioPreferencesCardProps) {
  const { refreshUser } = useAuth();
  const prefs = user.preferences_globales;

  const [voix, setVoix] = useState<VoixAudio>(prefs.voix);
  const [volume, setVolume] = useState<number>(prefs.volume);
  const [vitesse, setVitesse] = useState<VitesseAudio>(prefs.vitesse);
  const [silence, setSilence] = useState<number>(prefs.silence);
  const [utiliserTraduction, setUtiliserTraduction] = useState<boolean>(
    prefs.utiliser_traduction
  );
  const [langueTraduction, setLangueTraduction] = useState<LangueTraduction>(
    prefs.langue_traduction
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const hasChangeVoix = voix !== prefs.voix;
  const hasChangeVolume = volume !== prefs.volume;
  const hasChangeVitesse = vitesse !== prefs.vitesse;
  const hasChangeSilence = silence !== prefs.silence;
  const hasChangeUtiliserTraduction =
    utiliserTraduction !== prefs.utiliser_traduction;
  const hasChangeLangueTraduction =
    langueTraduction !== prefs.langue_traduction;

  const hasChanges =
    hasChangeVoix ||
    hasChangeVolume ||
    hasChangeVitesse ||
    hasChangeSilence ||
    hasChangeUtiliserTraduction ||
    hasChangeLangueTraduction;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!hasChanges) return;

    try {
      setError(null);
      setSuccessMessage(null);
      setIsSubmitting(true);

      const payload: UpdatePreferencesPayload = {};
      if (hasChangeVoix) payload.voix = voix;
      if (hasChangeVolume) payload.volume = volume;
      if (hasChangeVitesse) payload.vitesse = vitesse;
      if (hasChangeSilence) payload.silence = silence;
      if (hasChangeUtiliserTraduction) {
        payload.utiliser_traduction = utiliserTraduction;
      }
      if (hasChangeLangueTraduction) {
        payload.langue_traduction = langueTraduction;
      }

      await updatePreferences(payload);
      await refreshUser();
      setSuccessMessage("Les préférences ont été mises à jour.");
    } catch (err) {
      let errorMessage = "Une erreur est survenue lors de l'envoi.";
      if (err instanceof Error) {
        errorMessage = err.message;
      }
      setError(errorMessage);
    } finally {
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

        {/* Volume : 0 à 100% par pas de 5 */}
        <SegmentedBar
          label="Volume"
          value={volume}
          min={0}
          max={100}
          step={5}
          onChange={setVolume}
          formatValue={(v) => `${v}%`}
        />

        {/* Vitesse : paliers conventionnels */}
        <SpeedSelector
          label="Vitesse de lecture"
          value={vitesse}
          onChange={setVitesse}
        />

        {/* Silence : 0 à 10 sec par pas de 0.5 */}
        <SegmentedBar
          label="Silence entre les phrases"
          value={silence}
          min={0}
          max={10}
          step={0.5}
          onChange={setSilence}
          formatValue={(v) => `${v} sec`}
        />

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