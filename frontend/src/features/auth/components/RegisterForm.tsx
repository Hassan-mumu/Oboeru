"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { registerUser } from "@/src/api/auth";
import {useAuth} from "@/src/features/auth/context/AuthContext"
import { User, Mail, Lock, Eye, EyeOff } from "lucide-react";

export default function RegisterForm() {
    const router = useRouter();

    // Déclaration des états
    const [nomComplet, setNomComplet] = useState("");
    const [email,setEmail] = useState(""); 
    const [motDePasse, setMotDePasse] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading,setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const {refreshUser} = useAuth();

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {

        e.preventDefault();
        setError(null);

        if (motDePasse.length < 8){
             setError("Le mot de passe doit contenir au moins 8 caractères.")
            return
        }
        
        setIsLoading(true);
        try {
            await registerUser({email, mot_de_passe: motDePasse, nom_complet: nomComplet || undefined});
            await refreshUser();
            router.push("/");

        } catch(err){
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("Une erreur est survenue");
            }

        }finally{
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

      <div className="relative">
        <User className="w-5 h-5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          id="nomComplet"
          type="text"
          placeholder="Nom complet"
          value={nomComplet}
          onChange={(e) => setNomComplet(e.target.value)}
          className="w-full rounded-lg border border-gray-400 bg-slate-50 py-2.5 pl-10 pr-4 text-gray-900 placeholder-gray-400 focus:border-[#2A5B45] focus:outline-none focus:ring-1 focus:ring-[#2A5B45]"
        />
      </div>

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

      <button
        type="submit"
        disabled={isLoading}
        className="w-full rounded-lg bg-[#2A5B45] py-2.5 font-medium text-white transition hover:bg-[#224a38] disabled:opacity-50 cursor-pointer"
      >
        {isLoading ? "Création en cours..." : "Créer mon compte"}
      </button>

      <p className="text-center text-xs text-gray-500 pt-1">
        En créant un compte, vous acceptez nos conditions d&apos;utilisation et notre politique de confidentialité.
      </p>
    </form>
  );
}