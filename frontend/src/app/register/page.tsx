import Link from "next/link";
import RegisterForm from "@/src/features/auth/components/RegisterForm";

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 grid grid-cols-1 md:grid-cols-2">
        {/* Colonne gauche : bandeau vert forêt */}
        <section className="hidden md:flex flex-col justify-center items-center text-center bg-[#2A5B45] p-12 text-white space-y-6">
          {/* Tu pourras ajouter ton <Image src="/logo.png" ... /> ici dès que le fichier sera dans frontend/public/ */}
          <div className="space-y-3 max-w-md">
            <p className="text-3xl font-bold tracking-wide">Oboeru</p>
            <h2 className="text-4xl font-extrabold leading-tight">
              Optimisez votre apprentissage avec Oboeru
            </h2>
            <p className="text-sm text-emerald-100 pt-2">
              Générez vos supports d&apos;apprentissage, organisez vos fichiers de révision et analysez votre rétention de mémoire (TMR) pour des progrès rapides.
            </p>
          </div>
        </section>

        {/* Colonne droite : formulaire */}
        <section className="relative flex flex-col justify-center items-center p-8 bg-white text-gray-900">
          {/* Lien en haut à droite */}
          <p className="absolute top-6 right-8 text-sm text-gray-600">
            Déjà un compte ?{" "}
            <Link href="/login" className="font-semibold text-gray-900 hover:text-[#2A5B45] underline">
              Se connecter
            </Link>
          </p>

          <div className="w-full max-w-sm space-y-6">
            <h1 className="text-3xl font-bold text-center text-gray-900">
              Créez un compte
            </h1>

            {/* On garde le bouton Google SSO hors scope pour US-101 (prévu en US-103) */}
            <RegisterForm />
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