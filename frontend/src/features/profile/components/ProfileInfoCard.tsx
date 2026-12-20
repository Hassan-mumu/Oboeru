"use client";

import { useState } from "react";
import { User } from "lucide-react";
import { UserResponse, UpdateProfilePayload } from "@/src/types/auth";
import { updateProfile } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import Card from "@/src/components/ui/Card";
import AlertMessage from "@/src/components/ui/AlertMessage";
import Button from "@/src/components/ui/Button";

interface ProfileInfoCardProps {
  user: UserResponse;
}

const INPUT_CLASS =
  "w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 transition-colors duration-200 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45]";

export default function ProfileInfoCard({ user }: ProfileInfoCardProps) {
  const { refreshUser } = useAuth();

  const [nomComplet, setNomComplet] = useState(user.nom_complet || "");
  const [email, setEmail] = useState(user.email);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const hasNameChange = nomComplet.trim() !== (user.nom_complet || "");
  const hasEmailChange = email.trim().toLowerCase() !== user.email.toLowerCase();
  const hasChanges = hasNameChange || hasEmailChange;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!hasChanges) {
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const payload: UpdateProfilePayload = {};
      if (hasNameChange) {
        payload.nom_complet = nomComplet.trim();
      }
      if (hasEmailChange) {
        payload.email = email.trim().toLowerCase();
      }

      await updateProfile(payload);
      await refreshUser();
      setSuccessMessage("Le profil a bien été modifié.");
    } catch (err) {
      let errorMessage = "Une erreur est survenue lors de la soumission.";
      if (err instanceof Error) {
        errorMessage = err.message;
      }
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card title="Informations Personnelles">
      {/* Avatar */}
      <div className="mb-6 flex justify-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gray-200 text-gray-500">
          <User className="h-12 w-12" />
        </div>
      </div>

      {/* Messages de retour */}
      {error && <AlertMessage variant="error" message={error} className="mb-4" />}
      {successMessage && (
        <AlertMessage variant="success" message={successMessage} className="mb-4" />
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="nom_complet"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Nom
          </label>
          <input
            id="nom_complet"
            type="text"
            maxLength={120}
            value={nomComplet}
            onChange={(e) => setNomComplet(e.target.value)}
            placeholder="Votre nom complet"
            className={INPUT_CLASS}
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
            className={INPUT_CLASS}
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
          <Button
            type="submit"
            variant="primary"
            isLoading={isSubmitting}
            loadingText="Enregistrement..."
            disabled={!hasChanges}
            className="flex-1"
          >
            Modifier le profil
          </Button>

          <Button
            type="button"
            variant="primary"
            disabled
            title="Fonctionnalité bientôt disponible"
            className="flex-1"
          >
            Changer le mot de passe
          </Button>
        </div>
      </form>
    </Card>
  );
}