"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderOpen, Plus, Search } from "lucide-react";

import { getMesLecons } from "@/src/api/lecons";
import Card from "@/src/components/ui/Card";
import ErrorState from "@/src/components/ui/ErrorState";
import PageLoader from "@/src/components/ui/PageLoader";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { MediaCard } from "@/src/features/medias/components/MediaCard";
import { MediaFiltersBar } from "@/src/features/medias/components/MediaFiltersBar";
import { LeconResume, TriLecons, FiltreFormat,FiltresLecons } from "@/src/types/lecons";

export default function MesMediasPage() {

    const router = useRouter();
    const {user, isLoading: isAuthLoading} = useAuth();
    const timeout = 300; // en ms

    // ETATS DE FILTRES

    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [sort, setSort] = useState<TriLecons>("date_desc");
    const [formatExport, setFormatExport] = useState<FiltreFormat | "">("");

    useEffect( () => {
        const timer = setTimeout(() => {
           setDebouncedSearch(searchInput) 
        }, timeout);

        return () => clearTimeout(timer); 
    }, [searchInput]);

    function reinitialiserFiltres(){
        setSearchInput("")
        setSort("date_desc");
        setDebouncedSearch("");
        setFormatExport("")
    }

    const hasActiveFilters = Boolean(debouncedSearch.trim() || formatExport)

    // ETATS DE LECONS

    const [lecons, setLecons] = useState<LeconResume[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const chargerLecons = useCallback (async () => {
        setIsLoading(true)
        setError(null)

        try{
            const params : FiltresLecons = {search: debouncedSearch || undefined,
                            format_export: formatExport || undefined,
                            sort
            };

            setLecons(await getMesLecons(params));
        }catch (err) {
           const message = err instanceof Error ? err.message : "Une erreur est survenue."
           setError(message)

        }finally{
            setIsLoading(false)
        }
    }, [debouncedSearch, formatExport, sort]);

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
  if (isAuthLoading || !user) {
    return <PageLoader message="Chargement de vos médias..." fullScreen />;
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="sr-only">Mes Médias</h1>

      <MediaFiltersBar
        search={searchInput}
        onSearchChange={setSearchInput}
        sort={sort}
        onSortChange={setSort}
        formatExport={formatExport}
        onFormatChange={setFormatExport}
      />

      {isLoading ? (
        <PageLoader message="Chargement de vos médias..." />
      ) : error ? (
        <ErrorState
          title="Impossible de charger vos médias"
          message={error}
          onRetry={chargerLecons}
          showHomeLink
        />
      ) : lecons.length === 0 && hasActiveFilters ? (
        <Card>
          <section className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#2A5B45]/10 text-[#2A5B45]">
              <Search className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Aucun média ne correspond à vos critères
            </h2>
            <p className="mt-2 max-w-sm text-sm text-slate-600">
              Essayez un autre mot-clé ou modifiez vos filtres pour afficher vos
              leçons.
            </p>
            <button
              type="button"
              onClick={reinitialiserFiltres}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#2A5B45] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#1E4433]"
            >
              Réinitialiser les filtres
            </button>
          </section>
        </Card>
      ) : lecons.length === 0 ? (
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