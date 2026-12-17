import Link from "next/link";
import RegisterForm from "@/src/features/auth/components/RegisterForm";

export default function RegisterPage() {
  return (
    <main className="min-h-screen grid grid-cols-1 md:grid-cols-2">
      {/* Colonne gauche : bandeau vert forêt (#2A5B45) */}
      <section className="hidden md:flex flex-col justify-center bg-[#2A5B45] p-12 text-white">
        {/* TODO 1 : Ajouter le titre "Oboeru" et une courte phrase d'accroche
                     (ex. "Apprenez vos listes de vocabulaire en audio, à votre rythme.") */}
      </section>

      {/* Colonne droite : formulaire d'inscription */}
      <section className="flex flex-col justify-center items-center p-8 bg-white">
        <div className="w-full max-w-md space-y-6">
          {/* TODO 2 : Ajouter un titre <h1> "Créer un compte" et un sous-titre */}

          {/* TODO 3 : Appeler ton composant <RegisterForm /> */}

          {/* TODO 4 : Ajouter un paragraphe avec <Link href="/login"> pour les utilisateurs déjà inscrits */}
        </div>
      </section>
    </main>
  );
}