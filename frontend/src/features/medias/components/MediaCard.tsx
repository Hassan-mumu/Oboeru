"use client";

import { Download, Pencil, Trash2, Video, Volume2 } from "lucide-react";
import Button from "@/src/components/ui/Button";
import Card from "@/src/components/ui/Card";
import { LeconResume } from "@/src/types/lecons";

interface MediaCardProps {
  lecon: LeconResume;
}

function formatDate(dateIso: string): string {
    // TODO: Convertir `dateIso` en objet `Date` et le formater en français (ex: "09 avril 2026")
    // avec `Intl.DateTimeFormat("fr-BE", { day: "2-digit", month: "long", year: "numeric" })`
    const date = new Date(dateIso)
    const formateur = new Intl.DateTimeFormat("fr-BE", { day: "2-digit", month: "long", year: "numeric" })
    return formateur.format(date)
}

export function MediaCard({ lecon }: MediaCardProps) {
    
    const format = lecon.format_export.toLowerCase()
    const isVideo = format === "mp4" || format === "video"
    const formatBadge = lecon.format_export.toUpperCase()
    const labelMots = `${lecon.nb_mots} ${lecon.nb_mots > 1 ? "mots": "mot"}`
    const labelEcoutes = `${lecon.nb_ecoutes} ${lecon.nb_ecoutes > 1 ? "écoutes": "écoute"}`
    const dateFormatee =  formatDate(lecon.date_creation)

  return (
    <Card>
      <article className="flex h-full flex-col justify-between">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E26D85] text-slate-900"
              aria-label={isVideo ? "Leçon vidéo" : "Leçon audio"}
            >
              {isVideo ? (
                <Video className="h-5 w-5" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </div>

            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {formatBadge}
            </span>
          </div>

          <h2 className="mt-1 mb-4 line-clamp-2 text-center text-base font-bold text-slate-900">
            {lecon.titre}
          </h2>

          <div className="space-y-1 text-xs text-slate-800 sm:text-sm">
            <p>
              <span className="font-medium">Généré le :</span> {dateFormatee}
            </p>
            <p>
              <span className="font-medium">Type :</span> {labelMots} (
              {lecon.source_import})
            </p>
            <p>
              <span className="font-medium">Écoutes :</span> {labelEcoutes}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled
              title="Téléchargement disponible prochainement"
              aria-label="Télécharger la leçon"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-400 text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled
              title="Modification disponible prochainement"
              aria-label="Modifier la leçon"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-400 text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Pencil className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled
              title="Suppression disponible prochainement"
              aria-label="Supprimer la leçon"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-400 text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          <Button
            type="button"
            variant="primary"
            disabled
            title="Mode révision disponible prochainement"
          >
            Réviser
          </Button>
        </div>
      </article>
    </Card>
  );
}