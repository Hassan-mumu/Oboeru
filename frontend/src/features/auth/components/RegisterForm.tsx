"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { registerUser } from "@/src/api/auth";

export default function RegisterForm() {
    const router = useRouter();

    // Déclaration des états
    const [nomComplet, setNomComplet] = useState("");
    const [email,setEmail] = useState(""); 
    const [motDePasse, setMotDePasse] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading,setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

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
        {error && (<p className="text-red-600">{error}</p>)}
        <div>

            <label htmlFor="nomComplet" className="block text-sm font-medium text-gray-700">
            Nom complet (facultatif)
            </label>
            <input
                id="nomComplet"
                type="text"
                value={nomComplet}
                onChange={(e)=> setNomComplet(e.target.value)} 
            />
            
        </div>

        <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">
            Adresse e-mail
            </label>
            <input
                id="email"
                type="email"
                value={email}
                required
                onChange={(e) => setEmail(e.target.value)}
            />
        </div>

        <div>
            <label htmlFor="motDePasse" className="block text-sm font-medium text-gray-700">
            Mot de passe
            </label>
            <div className="relative">
                <input
                    id="motDePasse"
                    type={showPassword ? "text" : "password" }
                    value={motDePasse}
                    required
                    onChange={(e) => setMotDePasse(e.target.value)}

                />
                <button 
                    type="button"
                     onClick={() => setShowPassword(!showPassword)}
                     >{showPassword ? "Masquer" : "Afficher"} 
                </button>

            </div>
        </div>
        <button
            type="submit"
            disabled={isLoading}
            >
                {isLoading ? "Création en cours..." : "Créer mon compte"}
        </button>


        <div >
            {"En créant un compte, vous acceptez nos conditions d'utilisation et notre politique de confidentialité."}
        </div>
        </form>
    );
}