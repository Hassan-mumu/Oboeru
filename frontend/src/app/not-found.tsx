import Link from "next/link";
import { FileQuestion, Home } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-[65vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#2A5B45]/10 text-[#2A5B45]">
          <FileQuestion className="h-7 w-7" />
        </div>

        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#2A5B45]">
          Erreur 404
        </p>
        <h1 className="mb-2 text-xl font-bold text-gray-900">
          Page introuvable
        </h1>
        <p className="mb-6 text-sm text-gray-600">
          La page que vous cherchez n&apos;existe pas ou a été déplacée.
        </p>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2A5B45] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-200 hover:bg-[#224a38]"
        >
          <Home className="h-4 w-4" />
          <span>Retour à l&apos;accueil</span>
        </Link>
      </div>
    </main>
  );
}