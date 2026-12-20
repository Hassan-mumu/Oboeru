"use client";

import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import Card from "@/src/components/ui/Card";
import Button from "@/src/components/ui/Button";
import AlertMessage from "@/src/components/ui/AlertMessage";
import {ModalChargementProps} from "@/src/types/generation"

export default function ModalChargement({
  isOpen,
  pourcentage,
  message,
  erreur,
  onFermer,
}: ModalChargementProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm transition-all"
    >
      <Card className="w-full max-w-md shadow-xl animate-in fade-in zoom-in-95 duration-200">
        {/* En-tête */}
        <div className="mb-6 text-center">
          <h2 className="mb-2 text-xl font-bold text-gray-900">
            {erreur
              ? "Oups ! Un problème est survenu"
              : pourcentage === 100
                ? "Votre leçon est prête !"
                : "Création de votre leçon..."}
          </h2>
          {message && <p className="text-sm text-gray-500">{message}</p>}
        </div>

        {/* Contenu central (Erreur / Succès / Progression) */}
        <div className="flex min-h-30 flex-col items-center justify-center gap-4">
          {erreur ? (
            <>
              <XCircle className="h-14 w-14 text-red-500" />
              <AlertMessage variant="error" message={erreur} className="w-full" />
            </>
          ) : pourcentage === 100 ? (
            <CheckCircle2 className="h-16 w-16 text-[#2A5B45]" />
          ) : (
            <div className="w-full space-y-5">
              {/* Barre de progression */}
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-gray-100 shadow-inner">
                <div
                  className="relative h-full rounded-full bg-linear-to-r from-[#2A5B45] to-[#4caf50] transition-all duration-500 ease-out"
                  style={{ width: `${pourcentage}%` }}
                >
                  <div className="absolute left-0 top-0 h-full w-full animate-pulse bg-white/20" />
                </div>
              </div>

              <div className="flex items-center justify-between text-sm font-medium">
                <div className="flex items-center gap-2 text-[#2A5B45]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Génération en cours...</span>
                </div>
                <span className="text-gray-700">{pourcentage}%</span>
              </div>
            </div>
          )}
        </div>

        {/* Bouton d'action (fin ou erreur) */}
        {(pourcentage === 100 || erreur) && (
          <div className="mt-6">
            <Button
              type="button"
              variant={erreur ? "danger" : "primary"}
              onClick={onFermer}
              className="w-full"
            >
              {erreur ? "Fermer et réessayer" : "Retour à l'accueil"}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}