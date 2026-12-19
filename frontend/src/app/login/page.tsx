import Link from "next/link";
import LoginForm from "@/src/features/auth/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 grid grid-cols-1 md:grid-cols-2">
        {/* Colonne gauche : bandeau vert forêt */}
        <section className="hidden md:flex flex-col justify-center items-center text-center bg-[#2A5B45] p-12 text-white space-y-6">
          <div className="space-y-3 max-w-md">
            <p className="text-3xl font-bold tracking-wide">Oboeru</p>
            <h2 className="text-4xl font-extrabold leading-tight">
              Bon retour parmi nous.
            </h2>
            <p className="text-sm text-emerald-100 pt-2">
              Connectez-vous pour continuer à optimiser votre apprentissage, consulter vos créations et consolider vos connaissances.
            </p>
          </div>
        </section>

        {/* Colonne droite : formulaire de connexion */}
        <section className="relative flex flex-col justify-center items-center p-8 bg-white text-gray-900">
          {/* Lien en haut à droite */}
          <p className="absolute top-6 right-8 text-sm text-gray-600">
            Pas de compte ?{" "}
            <Link href="/register" className="font-semibold text-[#2A5B45] hover:underline">
              Créer un compte
            </Link>
          </p>

          <div className="w-full max-w-sm space-y-6">
            <h1 className="text-3xl font-bold text-center text-gray-900">
              Se connecter
            </h1>

            <LoginForm />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-gray-100 py-4 text-center text-xs text-gray-600 border-t border-gray-200">
        © 2026 Alhassanesanee - Projet Oboeru (TFE EPHEC)
      </footer>
    </div>
  );
}