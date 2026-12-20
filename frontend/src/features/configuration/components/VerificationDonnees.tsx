"use client";

import React, { useState } from "react";
import { DonneesImportees } from "@/src/types/importation";
import Card from "@/src/components/ui/Card";

interface VerificationDonneesProps {
  donnees: DonneesImportees;
}

export default function VerificationDonnees({
  donnees,
}: VerificationDonneesProps) {
  const [nomProjet, setNomProjet] = useState(
    donnees.nom_fichier.replace(".xlsx", "").replace(".csv", "")
  );

  const [sourceCol, setSourceCol] = useState<string>(
    donnees.colonnes_detectees[0] || ""
  );
  const [tradCol, setTradCol] = useState<string>(
    donnees.colonnes_detectees[1] || ""
  );

  const handleSourceChange = (newCol: string) => {
    setSourceCol(newCol);
    if (newCol === tradCol) setTradCol("");
  };

  const handleTradChange = (newCol: string) => {
    setTradCol(newCol);
    if (newCol === sourceCol) setSourceCol("");
  };

  return (
    <Card title="Vérification des Données">
      <div className="mb-6 space-y-4">
        {/* Nom  */}
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
          <label
            htmlFor="nom-projet"
            className="text-sm font-medium text-gray-700 sm:w-1/4"
          >
            Nom du projet :
          </label>
          <input
            id="nom-projet"
            type="text"
            placeholder="Nom du projet"
            value={nomProjet}
            onChange={(e) => setNomProjet(e.target.value)}
            className="flex-1 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 transition-colors duration-200 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45]"
          />
        </div>

        {/* Informations */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <p className="font-medium text-gray-700">
            Type de fichier :{" "}
            <span className="font-normal text-gray-600">Excel</span>
          </p>
          <p className="font-medium text-gray-700">
            Total :{" "}
            <span className="font-normal text-gray-600">
              {donnees.donnees.length} mots/phrases
            </span>
          </p>
        </div>
      </div>

      {/* Tableau à deux colonnes fixes */}
      <div className="overflow-hidden rounded-xl border border-gray-200">
        <div className="max-h-100 overflow-y-auto">
          <table className="w-full table-fixed border-collapse text-left">
            <thead className="sticky top-0 z-10">
              <tr>
                {/* 1ère Colonne : LANGUE SOURCE */}
                <th className="w-1/2 border-b border-[#224a38] bg-[#2A5B45] p-0 text-white">
                  <select
                    aria-label="Colonne source"
                    className="w-full cursor-pointer bg-transparent p-3 text-sm font-semibold text-white outline-none transition-colors duration-200 hover:bg-white/10"
                    value={sourceCol}
                    onChange={(e) => handleSourceChange(e.target.value)}
                  >
                    <option value="" disabled className="bg-white text-gray-900">
                      -- Choisir la colonne Source --
                    </option>
                    {donnees.colonnes_detectees.map((col) => (
                      <option
                        key={`src-${col}`}
                        value={col}
                        className="bg-white text-gray-900"
                      >
                        Source : {col}
                      </option>
                    ))}
                  </select>
                </th>

                {/* 2ème Colonne : TRADUCTION */}
                <th className="w-1/2 border-b border-l border-[#224a38] border-l-white/20 bg-[#2A5B45] p-0 text-white">
                  <select
                    aria-label="Colonne traduction"
                    className="w-full cursor-pointer bg-transparent p-3 text-sm font-semibold text-white outline-none transition-colors duration-200 hover:bg-white/10"
                    value={tradCol}
                    onChange={(e) => handleTradChange(e.target.value)}
                  >
                    <option value="" className="bg-white text-gray-900">
                      -- Aucune traduction --
                    </option>
                    {donnees.colonnes_detectees.map((col) => (
                      <option
                        key={`trad-${col}`}
                        value={col}
                        className="bg-white text-gray-900"
                      >
                        Traduction : {col}
                      </option>
                    ))}
                  </select>
                </th>
              </tr>
            </thead>

            <tbody>
              {donnees.donnees.map((ligne, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="border-b border-gray-100 transition-colors duration-150 last:border-0 hover:bg-gray-50"
                >
                  {/* Donnée Source */}
                  <td className="truncate p-3 text-sm font-medium text-gray-900">
                    {sourceCol && ligne[sourceCol] ? (
                      ligne[sourceCol]
                    ) : (
                      <span className="italic text-gray-400">Vide</span>
                    )}
                  </td>

                  {/* Donnée Traduction */}
                  <td className="truncate border-l border-gray-100 p-3 text-sm text-gray-700">
                    {tradCol && ligne[tradCol] ? (
                      ligne[tradCol]
                    ) : (
                      <span className="italic text-gray-400">Vide</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}