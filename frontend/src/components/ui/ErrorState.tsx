import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import Button from "./Button";
import {ErrorStateProps} from "@/src/types/utils"

export default function ErrorState({
  title = "Une erreur est survenue",
  message = "Impossible de charger cette section pour le moment. Veuillez réessayer.",
  onRetry,
  showHomeLink = false,
}: ErrorStateProps) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle className="h-7 w-7" />
        </div>

        <h1 className="mb-2 text-lg font-bold text-gray-900">{title}</h1>
        <p className="mb-6 text-sm text-gray-600">{message}</p>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          {onRetry && (
            <Button type="button" onClick={onRetry} variant="primary">
              <RotateCcw className="h-4 w-4" />
              <span>Réessayer</span>
            </Button>
          )}

          {showHomeLink && (
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors duration-200 hover:bg-gray-50"
            >
              <Home className="h-4 w-4" />
              <span>Retour à l&apos;accueil</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}