"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { FiltreFormat, TriLecons } from "@/src/types/lecons";
import { MediaFiltersBarProps } from "@/src/types/lecons"

export function MediaFiltersBar({
  search,
  onSearchChange,
  sort,
  onSortChange,
  formatExport,
  onFormatChange,
  tags,
  selectedTagId,
  onTagChange
}: MediaFiltersBarProps) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="relative w-full md:max-w-xs">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Rechercher un projet..."
          aria-label="Rechercher un projet"
          className="w-full rounded-lg border border-slate-400 bg-white py-2.5 pr-9 pl-10 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#2A5B45] focus:ring-2 focus:ring-[#2A5B45]/20 focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Effacer la recherche"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as TriLecons)}
            aria-label="Trier les projets"
            className="appearance-none rounded-lg border border-slate-400 bg-white py-2.5 pr-9 pl-4 text-sm text-slate-800 focus:border-[#2A5B45] focus:ring-2 focus:ring-[#2A5B45]/20 focus:outline-none"
          >
            <option value="date_desc">Trier par : Plus récentes</option>
            <option value="date_asc">Trier par : Plus anciennes</option>
            <option value="titre_asc">Trier par : Titre (A → Z)</option>
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
        </div>

        <div className="relative">
          <select
            value={formatExport}
            onChange={(e) =>
              onFormatChange(e.target.value as FiltreFormat | "")
            }
            aria-label="Filtrer par format"
            className="appearance-none rounded-lg border border-slate-400 bg-white py-2.5 pr-9 pl-4 text-sm text-slate-800 focus:border-[#2A5B45] focus:ring-2 focus:ring-[#2A5B45]/20 focus:outline-none"
          >
            <option value="">Format : Tous</option>
            <option value="mp3">Format : MP3 (Audio)</option>
            <option value="mp4">Format : MP4 (Vidéo)</option>
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
        </div>
        <div className="relative">
          <select
            value={selectedTagId}
            onChange={(e) => onTagChange(e.target.value)}
            aria-label="Filtrer par tag"
            className="appearance-none rounded-lg border border-slate-400 bg-white py-2.5 pr-9 pl-4 text-sm text-slate-800 focus:border-[#2A5B45] focus:ring-2 focus:ring-[#2A5B45]/20 focus:outline-none"
          >
            <option value="">Tag : Tous</option>
            {tags.map((tag) => (
              <option key={tag.tag_id} value={tag.tag_id}>
                Tag : {tag.nom}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
        </div>
      </div>
    </div>
  );
}