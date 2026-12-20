"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { loginUser } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import AlertMessage from "@/src/components/ui/AlertMessage";
import Button from "@/src/components/ui/Button";

const INPUT_CLASS =
  "w-full rounded-lg border border-gray-300 bg-gray-50 py-2.5 pl-10 text-sm text-gray-900 placeholder-gray-400 transition-colors duration-200 focus:border-[#2A5B45] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2A5B45]";

export default function LoginForm() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    setIsLoading(true);
    try {
      await loginUser({
        email,
        mot_de_passe: motDePasse,
      });
      await refreshUser();
      router.push("/");
    } catch (err) {
      let message = "Une erreur est survenue.";
      if (err instanceof Error) {
        message = err.message;
      }
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <AlertMessage variant="error" message={error} />}

      {/* Champ Adresse e-mail */}
      <div className="relative">
        <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />
        <input
          id="email"
          type="email"
          required
          placeholder="Adresse e-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`${INPUT_CLASS} pr-4`}
        />
      </div>

      {/* Champ Mot de passe */}
      <div className="space-y-1.5">
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />
          <input
            id="motDePasse"
            type={showPassword ? "text" : "password"}
            required
            placeholder="Mot de passe"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            className={`${INPUT_CLASS} pr-10`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={
              showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"
            }
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-gray-500 transition-colors duration-200 hover:text-gray-800"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>

        <div className="text-right">
          <Link href="#" className="text-xs text-[#2A5B45] hover:underline">
            Mot de passe oublié ?
          </Link>
        </div>
      </div>

      {/* Bouton de soumission */}
      <Button
        type="submit"
        variant="primary"
        isLoading={isLoading}
        loadingText="Connexion en cours..."
        className="w-full"
      >
        Se connecter
      </Button>
    </form>
  );
}