"use client";

import React from "react";
import Card from "@/src/components/ui/Card";
import {ParametresSortieProps} from "@/src/types/generation"

export default function ParametresSortie({
  utiliserTraduction,
  setUtiliserTraduction,
  langueTraduction,
  setLangueTraduction,
}: ParametresSortieProps) {
  return (
    <Card title="Paramètres de Sortie">
      <div className="space-y-5">
        {/* Case à cocher + choix de la langue */}
        <div className="space-y-4">
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={utiliserTraduction}
              onChange={(e) => setUtiliserTraduction(e.target.checked)}
              className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-[#2A5B45] focus:ring-[#2A5B45]"
            />
            <span className="text-sm font-medium text-gray-900">
              Utiliser la colonne de traduction détectée
            </span>
          </label>

          <div className="ml-7 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <label
              htmlFor="langue-traduction"
              className={`text-sm font-medium transition-colors duration-200 ${
                utiliserTraduction ? "text-gray-400" : "text-gray-700"
              }`}
            >
              Langue de traduction souhaitée :
            </label>
            <select
              id="langue-traduction"
              disabled={utiliserTraduction}
              value={langueTraduction}
              onChange={(e) => setLangueTraduction(e.target.value)}
              className="flex-1 cursor-pointer rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 transition-colors duration-200 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45] disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-400"
            >
              <option value="">[Sélectionner, ex: Français]</option>
              <option value="fr">Français</option>
              <option value="en">Anglais</option>
            </select>
          </div>
        </div>

        <div className="h-px w-full bg-gray-100" />

        {/* Format de sortie */}
        <div className="flex flex-wrap items-center gap-6">
          <span className="text-sm font-medium text-gray-900">
            Format de sortie :
          </span>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="format"
              value="mp3"
              defaultChecked
              className="h-4 w-4 cursor-pointer border-gray-300 accent-[#2A5B45] focus:ring-[#2A5B45]"
            />
            <span className="text-sm text-gray-700">Audio (MP3)</span>
          </label>

          <label
            className="flex cursor-not-allowed items-center gap-2 opacity-50"
            title="Bientôt disponible dans une prochaine mise à jour"
          >
            <input
              type="radio"
              name="format"
              value="mp4"
              disabled
              className="h-4 w-4 border-gray-300 text-gray-400"
            />
            <span className="text-sm text-gray-500">Vidéo (MP4)</span>
          </label>
        </div>
      </div>
    </Card>
  );
}