"use client";

import { useState } from "react";
import { User } from "lucide-react";
import { UserResponse, UpdateProfilePayload } from "@/src/types/auth";
import { updateProfile } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";

interface ProfileInfoCardProps {
  user: UserResponse;
}

export default function ProfileInfoCard({ user }: ProfileInfoCardProps) {
    const { refreshUser } = useAuth();

    const [nomComplet, setNomComplet] = useState(user.nom_complet || "");
    const [email, setEmail] = useState(user.email);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    const hasNameChange = nomComplet.trim() !== (user.nom_complet || "") ;
    const hasEmailChange = email.trim().toLowerCase() !== user.email.toLowerCase() ;
    const hasChanges = hasNameChange || hasEmailChange ;

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {

        e.preventDefault();

        if (!hasChanges) {
            return;
        }

        setError(null);
        setSuccessMessage(null);
        setIsSubmitting(true);

        try{
            const payload : UpdateProfilePayload = {};
            if (hasNameChange){
                payload.nom_complet = nomComplet.trim();
            }
            if (hasEmailChange){
                payload.email = email.trim().toLowerCase();
            }
            
            await updateProfile(payload);
            await refreshUser();
            setSuccessMessage("Le profil a bien été modifié.")
            

        } catch(err){
            let error_message = "Une erreur est survenue lors de la soumission.";
            if (err instanceof Error){error_message = err.message;}
            setError(error_message);
            
        } finally{
            setIsSubmitting(false);
        }
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm text-gray-900">
      <h2 className="mb-6 text-lg font-bold text-gray-900">
        Informations Personnelles
      </h2>

      {/* Avatar */}
      <div className="mb-6 flex justify-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gray-200 text-gray-500">
          <User className="h-12 w-12" />
        </div>
      </div>

      {/* Messages de retour */}
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {successMessage && (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="nom_complet" className="mb-1 block text-sm font-medium text-gray-700">
            Nom
          </label>
          <input
            id="nom_complet"
            type="text"
            maxLength={120}
            value={nomComplet}
            onChange={(e) => setNomComplet(e.target.value)}
            placeholder="Votre nom complet"
            className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45]"
          />
        </div>

        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-gray-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45]"
          />
        </div>

        {/* Lecture seule en attendant US-108 */}
        <div>
          <label htmlFor="plan" className="mb-1 block text-sm font-medium text-gray-700">
            Type de compte
          </label>
          <input
            id="plan"
            type="text"
            disabled
            value={`Plan ${user.plan_abonnement}`}
            className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-sm capitalize text-gray-500"
          />
        </div>

        <div className="flex flex-col gap-3 pt-4 sm:flex-row">
          <button
            type="submit"
            disabled={isSubmitting || !hasChanges}
            className="flex-1 rounded-lg bg-[#2A5B45] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#224a38] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? "Enregistrement..." : "Modifier le profil"}
          </button>

          <button
            type="button"
            disabled
            title="Fonctionnalité bientôt disponible"
            className="flex-1 cursor-not-allowed rounded-lg bg-[#2A5B45]/40 px-4 py-2.5 text-sm font-medium text-white"
          >
            Changer le mot de passe
          </button>
        </div>
      </form>
    </section>
  );
}