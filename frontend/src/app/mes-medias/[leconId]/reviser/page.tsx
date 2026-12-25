"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getLeconDetail } from "@/src/api/lecons";
import { LeconDetail } from "@/src/types/lecons";
import { useAuth } from "@/src/features/auth/context/AuthContext"; 
import PageLoader from "@/src/components/ui/PageLoader";
import ErrorState from "@/src/components/ui/ErrorState";
import AlertMessage from "@/src/components/ui/AlertMessage";
import { LessonPlayer } from "@/src/features/player/components/LessonPlayer";

export default function ReviserLeconPage() {
  const router = useRouter();
  const params = useParams<{ leconId: string }>();
  const leconId = params?.leconId;

  const { user, isLoading: isAuthLoading } = useAuth();

  const [lecon, setLecon] = useState<LeconDetail | null>(null);
  const [isLoadingLecon, setIsLoadingLecon] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect( () => {
    if (!isAuthLoading && !user){
        router.replace("/login")
    }
  },[isAuthLoading, user, router])

  const loadLecon = useCallback(
    async () => {
        if (!leconId){
            setError("Identifiant de leçon invalide");
            setIsLoadingLecon(false);
            return;
        }
        setIsLoadingLecon(true)
        setError(null);
        try {
             setLecon( await getLeconDetail(leconId))
        } catch (err) {
            const message = err instanceof Error ? err.message : "Impossible de charger cette leçon."
            setError(message)

        } finally {
            setIsLoadingLecon(false);
        }
    },
    [leconId],
  )

  useEffect ( () => {
    if (!isAuthLoading && user){
        loadLecon()
    }
  }, [isAuthLoading, user, loadLecon])

  if (isAuthLoading || (user && isLoadingLecon)){
    return <PageLoader message="Chargement de la leçon..." fullScreen />
  }

  if  (!user){
    return null
  }

  if (error || !lecon) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-4 py-12">
        <ErrorState
          title="Impossible de charger cette leçon"
          message={error ?? "Cette leçon est introuvable ou vous n'y avez pas accès."}
          onRetry={loadLecon}
        />
        <Link
          href="/mes-medias"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#2A5B45] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Retour à Mes Médias
        </Link>
      </div>
    );
  }

  if (lecon.mots.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-4 py-12">
        <AlertMessage
          variant="info"
          message="Cette leçon ne contient aucun mot à réviser pour le moment."
        />
        <Link
          href="/mes-medias"
          className="inline-flex items-center gap-2 rounded-lg bg-[#2A5B45] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#1E4433]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Retour à Mes Médias
        </Link>
      </div>
    );
  }

  return (
    <LessonPlayer
      lecon={lecon}
      onQuit={() => router.push("/mes-medias")}
    />
  );
}