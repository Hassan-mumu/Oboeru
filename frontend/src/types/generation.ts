export interface GenerationPayload {
  titre: string;
  lignes: Record<string, string>[];
  source_import: string;
  colonne_source?: string;
  colonne_traduction?: string;
  parametres_audio: {
    voix: string;
    volume: number;
    vitesse: number;
    silence: number;
  };
  parametres_sortie: {
    utiliser_traduction: boolean;
    langue_traduction: string;
    format: string;
  };

}

export type ModeGeneration = "dynamique" | "statique"

export interface ModalChargementProps {
  isOpen: boolean;
  pourcentage: number;
  mode?: ModeGeneration;
  message: string;
  erreur: string | null;
  onFermer: () => void;
}

export interface ProgressionEvent {
  pourcentage: number
  mode?: ModeGeneration
  lecon_id?: string
  message: string
  termine: boolean
  erreur?: string
}

export interface ParametresAudioProps {
  voix: string;
  setVoix: (val: string) => void;
  volume: number;
  setVolume: (val: number) => void;
  vitesse: number;
  setVitesse: (val: number) => void;
  silence: number;
  setSilence: (val: number) => void;
}

export interface ParametresSortieProps {
  utiliserTraduction: boolean;
  setUtiliserTraduction: (val: boolean) => void;
  langueTraduction: string;
  setLangueTraduction: (val: string) => void;
}