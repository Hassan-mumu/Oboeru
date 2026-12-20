"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import ProfileInfoCard from "@/src/features/profile/components/ProfileInfoCard";
import {Loader2} from "lucide-react"

export default function ProfilPage() {
    const router = useRouter();

    const {user, isLoading} = useAuth();

    useEffect(() => {
        if (user === null && !isLoading ) {
            router.replace("/login");
        }

    },[user, isLoading,router]);   

    if (isLoading){ return (
        <div className="flex min-h-[50vh] items-center justify-center">
            <Loader2 className="animate-spin text-[#2A5B45] h-8 w-8" />
        </div>
    );}

    if (!user){return null;}

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        {/* Colonne gauche*/}
        <ProfileInfoCard user={user} />

        {/* Colonne droite : emplacements pour les futurs composants dédiés */}
        <div className="space-y-8">
          {/* <AudioPreferencesCard user={user} /> */}
          {/* <ActivitySummaryCard /> */}
        </div>
      </div>
    </main>
  );
}