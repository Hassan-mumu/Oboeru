import {Tag} from "@/src/types/tags"

export interface LeconResume {
    lecon_id: string;
    titre: string;
    format_export: string;
    source_import: string;
    nb_ecoutes: number;
    nb_mots: number;
    date_creation: string;
    tags: Tag[]
}

export type TriLecons = "date_desc" | "date_asc" | "titre_asc";
export type FiltreFormat = "mp3" | "mp4";

export interface FiltresLecons {
    search?: string;
    format_export?: FiltreFormat;
    sort?: TriLecons;
    tag_id?: string
}

export interface MediaFiltersBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  sort: TriLecons;
  onSortChange: (value: TriLecons) => void;
  formatExport: FiltreFormat | "";
  onFormatChange: (value: FiltreFormat | "") => void;
  tags: Tag[];
  onTagChange: (value: string) => void
  selectedTagId: string;
}

export interface MotLecteur {
  mot_id: string;
  mot_source: string;
  mot_traduction: string | null;
  position: number;
  a_audio_source: boolean;
  a_audio_traduction: boolean;
}

export interface ParametresAudioLecon {
  voix?: string;
  volume?: number;
  vitesse?: number;
  silence?: number;
}

export interface ParametresSortieLecon {
  utiliser_traduction?: boolean;
  langue_traduction?: string;
}

export interface LeconDetail extends LeconResume {
  parametres_audio: ParametresAudioLecon;
  parametres_sortie: ParametresSortieLecon;
  a_fichier_statique: boolean;
  mots: MotLecteur[];
}
