import Image from "next/image";
import Link from "next/link";
import React from "react";
import {AuthSplitLayoutProps} from "@/src/types/auth"

export default function AuthSplitLayout({
  panelTitle,
  panelDescription,
  formTitle,
  switchPrompt,
  switchLinkLabel,
  switchLinkHref,
  children,
}: AuthSplitLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="grid flex-1 grid-cols-1 md:grid-cols-2">
        {/* Colonne gauche : bandeau vert forêt */}
        <section className="hidden flex-col items-center justify-center bg-[#2A5B45] p-12 text-center text-white md:flex">
          <div className="flex max-w-md flex-col items-center space-y-5">
            <Link
              href="/"
              className="transition-opacity duration-200 hover:opacity-90"
              title="Retour à l'accueil"
            >
              <Image
                src="/logo.png"
                alt="Oboeru"
                width={96}
                height={96}
                priority
                className="h-20 w-auto object-contain"
              />
            </Link>

            <h2 className="text-4xl font-extrabold leading-tight">
              {panelTitle}
            </h2>

            <p className="text-sm leading-relaxed text-emerald-100">
              {panelDescription}
            </p>
          </div>
        </section>

        {/* Colonne droite : formulaire */}
        <section className="relative flex flex-col items-center justify-center bg-white p-8 text-gray-900">
          {/* Lien de bascule en haut à droite */}
          <p className="absolute right-8 top-6 text-sm text-gray-600">
            {switchPrompt}{" "}
            <Link
              href={switchLinkHref}
              className="font-semibold text-[#2A5B45] transition-colors duration-200 hover:text-[#224a38] hover:underline"
            >
              {switchLinkLabel}
            </Link>
          </p>

          <div className="w-full max-w-sm space-y-6 pt-8 md:pt-0">
            <h1 className="text-center text-3xl font-bold text-gray-900">
              {formTitle}
            </h1>

            {children}
          </div>
        </section>
      </main>
    </div>
  );
}