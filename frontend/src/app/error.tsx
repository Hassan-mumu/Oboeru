"use client";

import { useEffect } from "react";
import ErrorState from "@/src/components/ui/ErrorState";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Erreur non gérée dans l'application :", error);
  }, [error]);

  return (
    <ErrorState
      title="Oups, quelque chose s'est mal passé"
      message="Une erreur inattendue est survenue. Vous pouvez réessayer ou revenir à l'accueil."
      onRetry={reset}
      showHomeLink
    />
  );
}