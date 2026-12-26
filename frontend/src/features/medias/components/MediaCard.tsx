"use client";

import { Download, Pencil, Trash2, Video, Volume2, Tag as TagIcon, Plus } from "lucide-react";
import Link from "next/link"
import Card from "@/src/components/ui/Card";
import { LeconResume } from "@/src/types/lecons";

interface MediaCardProps {
  lecon: LeconResume;
  onManageTags?: (lecon: LeconResume) => void;
}

function formatDate(dateIso: string): string {

    const date = new Date(dateIso)
    const formateur = new Intl.DateTimeFormat("fr-BE", { day: "2-digit", month: "long", year: "numeric" })
    return formateur.format(date)
}

export function MediaCard({ lecon, onManageTags }: MediaCardProps) {
    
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
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {lecon.tags.map((tag) => (
              <span
                key={tag.tag_id}
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium text-slate-800"
                style={{
                  backgroundColor: `${tag.couleur}18`,
                  borderColor: `${tag.couleur}55`,
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: tag.couleur }}
                  aria-hidden="true"
                />
                {tag.nom}
              </span>
            ))}

            {onManageTags && (
              <button
                type="button"
                onClick={() => onManageTags(lecon)}
                aria-label={`Gérer les tags de ${lecon.titre}`}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-400 px-2.5 py-0.5 text-xs font-medium text-slate-600 transition hover:border-[#2A5B45] hover:text-[#2A5B45]"
              >
                {lecon.tags.length === 0 ? (
                  <>
                    <TagIcon className="h-3 w-3" />
                    Ajouter un tag
                  </>
                ) : (
                  <>
                    <Plus className="h-3 w-3" />
                    Tags
                  </>
                )}
              </button>
            )}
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

          <Link
            href={`/mes-medias/${lecon.lecon_id}/reviser`}
            title="Mode révision"
            className="inline-flex items-center justify-center rounded-lg bg-[#2A5B45] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#1E4433]"
          >
            Réviser
          </Link>
        </div>
      </article>
    </Card>
  );
}