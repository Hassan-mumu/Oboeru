"use client";

import { FormEvent, useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import { assignerTagsLecon, creerTag, supprimerTag } from "@/src/api/tags";
import { LeconResume } from "@/src/types/lecons";
import { Tag } from "@/src/types/tags";


const COULEURS_TAGS = [
  "#2a5b45",
  "#1d4ed8",
  "#7c3aed",
  "#be185d",
  "#b45309",
  "#dc2626",
  "#0f766e",
  "#475569",
];

interface TagManagerModalProps {
  lecon: LeconResume;
  tagsDisponibles: Tag[];
  onClose: () => void;
  onTagsSaved: (leconId: string, tagsMisAJour: Tag[]) => void;
  onTagCreated: (nouveauTag: Tag) => void;
  onTagDeleted: (tagId: string) => void;
}

export function TagManagerModal({
    lecon,
    tagsDisponibles,
    onClose,
    onTagsSaved,
    onTagCreated,
    onTagDeleted,
    }: TagManagerModalProps) {
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);  
    const [selectedIds, setSelectedIds] = useState<string[]>(() =>
        lecon.tags.map((t) => t.tag_id)
    );
    const [nouveauNom, setNouveauNom] = useState("");
    const [couleur, setCouleur] = useState(COULEURS_TAGS[0]);
    const [isCreating, setIsCreating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    function toggleTag(tagId: string) {
        setSelectedIds((prev) =>
        prev.includes(tagId)
            ? prev.filter((id) => id !== tagId)
            : [...prev, tagId]
        );
    }

    async function handleCreerTag(e: FormEvent) {
        e.preventDefault();
        const nomNettoye = nouveauNom.trim();
        if (!nomNettoye) return;

        setIsCreating(true);
        setError(null);
        try {
        const nouveauTag = await creerTag({ nom: nomNettoye, couleur });
        onTagCreated(nouveauTag);
        setSelectedIds((prev) => [...prev, nouveauTag.tag_id]);
        setNouveauNom("");
        } catch (err) {
        setError(
            err instanceof Error ? err.message : "Impossible de créer le tag."
        );
        } finally {
        setIsCreating(false);
        }
    }

    async function handleSupprimerTag(tagId: string) {
        setDeletingId(tagId);
        setError(null);
        try {
        await supprimerTag(tagId);
        setSelectedIds((prev) => prev.filter((id) => id !== tagId));
        onTagDeleted(tagId);
        } catch (err) {
        setError(
            err instanceof Error ? err.message : "Impossible de supprimer le tag."
        );
        } finally {
        setDeletingId(null);
        setConfirmDeleteId(null)
        }
    }

    async function handleEnregistrer() {
        setIsSaving(true);
        setError(null);
        try {
        const tagsMisAJour = await assignerTagsLecon(lecon.lecon_id, selectedIds);
        onTagsSaved(lecon.lecon_id, tagsMisAJour);
        onClose();
        } catch (err) {
        setError(
            err instanceof Error
            ? err.message
            : "Impossible d'enregistrer les tags."
        );
        } finally {
        setIsSaving(false);
        }
    }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tag-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2
              id="tag-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Gérer les tags
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">{lecon.titre}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* Création rapide d'un tag */}
        <form onSubmit={handleCreerTag} className="mb-5 space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={nouveauNom}
              onChange={(e) => setNouveauNom(e.target.value)}
              maxLength={30}
              placeholder="Nouveau tag (ex: JLPT N5)..."
              aria-label="Nom du nouveau tag"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#2A5B45] focus:ring-2 focus:ring-[#2A5B45]/20 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isCreating || !nouveauNom.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#2A5B45] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#1E4433] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Créer
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Couleur :</span>
            {COULEURS_TAGS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setCouleur(hex)}
                aria-label={`Choisir la couleur ${hex}`}
                className={`h-5 w-5 rounded-full transition ${
                  couleur === hex ? "ring-2 ring-slate-800 ring-offset-2" : ""
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </form>

        {/* Liste des tags existants */}
        <div className="mb-6 max-h-56 space-y-2 overflow-y-auto pr-1">
          {tagsDisponibles.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">
              Aucun tag créé pour le moment.
            </p>
          ) : (
            tagsDisponibles.map((tag) => {
              const isSelected = selectedIds.includes(tag.tag_id);
              const isConfirming = confirmDeleteId === tag.tag_id;

              if (isConfirming) {
                return (
                  <div
                    key={tag.tag_id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-red-800">
                      Supprimer « {tag.nom} » de toutes les leçons ?
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deletingId === tag.tag_id}
                        className="rounded border border-slate-300 bg-white px-2 py-1 font-medium text-slate-700 transition hover:bg-slate-100"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSupprimerTag(tag.tag_id)}
                        disabled={deletingId === tag.tag_id}
                        className="rounded bg-red-600 px-2 py-1 font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
                      >
                        {deletingId === tag.tag_id ? "..." : "Supprimer"}
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={tag.tag_id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => toggleTag(tag.tag_id)}
                    className="flex flex-1 items-center gap-2.5 text-left text-sm font-medium text-slate-800"
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        isSelected
                          ? "border-[#2A5B45] bg-[#2A5B45] text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </span>
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: tag.couleur }}
                    />
                    <span>{tag.nom}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(tag.tag_id)}
                    title="Supprimer ce tag définitivement"
                    aria-label={`Supprimer le tag ${tag.nom}`}
                    className="ml-2 rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleEnregistrer}
            className="rounded-lg bg-[#2A5B45] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#1E4433] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? "Enregistrement..." : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}