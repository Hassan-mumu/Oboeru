"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, FolderOpen, Plus, Search } from "lucide-react";

import { getMesLecons } from "@/src/api/lecons";
import Card from "@/src/components/ui/Card";
import ErrorState from "@/src/components/ui/ErrorState";
import PageLoader from "@/src/components/ui/PageLoader";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { MediaCard } from "@/src/features/medias/components/MediaCard";
import { LeconResume } from "@/src/types/lecons";

export default function MesMediasPage() {

    const router = useRouter();
    const {user, isLoading: isAuthLoading} = useAuth();

    const [lecons, setLecons] = useState<LeconResume[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const chargerLecons = useCallback (async () => {
        setIsLoading(true)
        setError(null)
        try{
            setLecons(await getMesLecons())
        }catch (err) {
           const message = err instanceof Error ? err.message : "Une erreur est survenue."
           setError(message)

        }finally{
            setIsLoading(false)
        }
    }, []);

    // TODO 4: Ajouter un `useEffect` qui dépend de `[isAuthLoading, user, router, chargerLecons]` :
    //         - si `isAuthLoading` est vrai -> ne rien faire (`return`)
    //         - si `!user` -> rediriger avec `router.replace("/login")` puis `return`
    //         - sinon -> appeler `chargerLecons()`

    useEffect( () => {
        
        if (isAuthLoading){
            return;}
        if (!user){            
            router.replace("/login");
            return ;
        }
        chargerLecons()

    }, [isAuthLoading, user, router, chargerLecons])    

  // --- PARTIE VISUELLE ---
  if (isAuthLoading || !user || isLoading) {
    return <PageLoader message="Chargement de vos médias..." fullScreen />;
  }

  if (error) {
    return (
      <ErrorState
        title="Impossible de charger vos médias"
        message={error}
        onRetry={chargerLecons}
        showHomeLink
      />
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="sr-only">Mes Médias</h1>

      {/* Barre de recherche et filtres (visuel maquette, branchés dans une prochaine US) */}
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            disabled
            placeholder="Rechercher un projet..."
            aria-label="Rechercher un projet"
            className="w-full rounded-lg border border-slate-400 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-800 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <select
              disabled
              defaultValue="date"
              aria-label="Trier les projets"
              className="appearance-none rounded-lg border border-slate-400 bg-white py-2.5 pr-9 pl-4 text-sm text-slate-800 disabled:cursor-not-allowed disabled:bg-slate-50"
            >
              <option value="date">Trier par : [Date de création]</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          </div>

          <div className="relative">
            <select
              disabled
              defaultValue="tous"
              aria-label="Filtrer par format"
              className="appearance-none rounded-lg border border-slate-400 bg-white py-2.5 pr-9 pl-4 text-sm text-slate-800 disabled:cursor-not-allowed disabled:bg-slate-50"
            >
              <option value="tous">Format : [Tous]</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          </div>
        </div>
      </div>

      {lecons.length === 0 ? (
        <Card>
          <section className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#2A5B45]/10 text-[#2A5B45]">
              <FolderOpen className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Aucun média généré pour le moment
            </h2>
            <p className="mt-2 max-w-sm text-sm text-slate-600">
              Créez votre premier projet audio pour le retrouver ici dans votre
              bibliothèque.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#2A5B45] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#1E4433]"
            >
              <Plus className="h-4 w-4" />
              Nouveau Projet
            </Link>
          </section>
        </Card>
      ) : (
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {lecons.map((lecon) => (
            <MediaCard key={lecon.lecon_id} lecon={lecon} />
          ))}
        </section>
      )}
    </main>
  );
}