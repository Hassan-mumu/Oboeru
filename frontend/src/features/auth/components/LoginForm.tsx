"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { loginUser } from "@/src/api/auth";
import {useAuth} from "@/src/features/auth/context/AuthContext"

export default function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {refreshUser} = useAuth()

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
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-600 text-center">
          {error}
        </div>
      )}

      {/* Champ Adresse e-mail */}
      <div className="relative">
        <Mail className="w-5 h-5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          id="email"
          type="email"
          required
          placeholder="Adresse e-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-gray-400 bg-slate-50 py-2.5 pl-10 pr-4 text-gray-900 placeholder-gray-400 focus:border-[#2A5B45] focus:outline-none focus:ring-1 focus:ring-[#2A5B45]"
        />
      </div>

      {/* Champ Mot de passe */}
      <div className="space-y-1.5">
        <div className="relative">
          <Lock className="w-5 h-5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="motDePasse"
            type={showPassword ? "text" : "password"}
            required
            placeholder="Mot de passe"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            className="w-full rounded-lg border border-gray-400 bg-slate-50 py-2.5 pl-10 pr-10 text-gray-900 placeholder-gray-400 focus:border-[#2A5B45] focus:outline-none focus:ring-1 focus:ring-[#2A5B45]"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800 cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>

        {/* Lien Mot de passe oublié (aligné à droite comme sur la maquette) */}
        <div className="text-right">
          <Link
            href="#"
            className="text-xs text-[#2A5B45] hover:underline"
          >
            Mot de passe oublié ?
          </Link>
        </div>
      </div>

      {/* Bouton de soumission */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full rounded-lg bg-[#2A5B45] py-2.5 font-medium text-white transition hover:bg-[#224a38] disabled:opacity-50 cursor-pointer"
      >
        {isLoading ? "Connexion en cours..." : "Se connecter"}
      </button>
    </form>
  );
}