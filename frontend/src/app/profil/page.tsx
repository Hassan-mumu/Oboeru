"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import ProfileInfoCard from "@/src/features/profile/components/ProfileInfoCard";
import AudioPreferencesCard from "@/src/features/profile/components/AudioPreferencesCard";
import PageLoader from "@/src/components/ui/PageLoader";

export default function ProfilPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (user === null && !isLoading) {
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return <PageLoader message="Chargement du profil..." fullScreen />;
  }

  if (!user) {
    return null;
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        {/* Colonne gauche */}
        <ProfileInfoCard user={user} />

        {/* Colonne droite : emplacements pour les futurs composants dédiés */}
        <div className="space-y-8">
          <AudioPreferencesCard user={user} />
          {/* <ActivitySummaryCard /> */}
        </div>
      </div>
    </main>
  );
}