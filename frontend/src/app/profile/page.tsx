"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import ProfileInfoCard from "@/src/features/profile/components/ProfileInfoCard";

export default function ProfilPage() {
  const router = useRouter();

  // TODO 1 (Session) :
  // Récupérer `user` et `isLoading` depuis `useAuth()`.

  // TODO 2 (Redirection si non authentifié) :
  // À l'aide d'un `useEffect`, rediriger vers `/login` (sans ajouter d'entrée
  // dans l'historique) uniquement lorsque la vérification de session est terminée
  // et qu'aucun utilisateur n'est connecté.

  // TODO 3 (Gardes de rendu) :
  // - Tant que `isLoading` est vrai : retourner un écran de chargement centré sobre.
  // - Si `user` est absent : retourner `null` le temps que la redirection s'effectue.

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        {/* Colonne gauche : US-106 */}
        <ProfileInfoCard user={user} />

        <div className="space-y-8">
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-gray-900">
            <h2 className="mb-2 text-lg font-bold text-gray-900">
              Paramètres Audio et de Révision
            </h2>
            <p className="text-sm text-gray-500">
              La configuration de vos préférences globales par défaut (voix, volume,
              vitesse, silence) sera disponible prochainement.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-gray-900">
            <h2 className="mb-4 text-lg font-bold text-gray-900">
              Aperçu des Activités
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-sm font-medium text-gray-700">
                  Heures de Révision Totales
                </p>
                <div className="rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-500">
                  0h
                </div>
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-gray-700">
                  Mots Appris Totaux
                </p>
                <div className="rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-500">
                  0 mots
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}