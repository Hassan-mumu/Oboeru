export interface GenerationPayload {
  lignes: Record<string, string>[];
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

export interface ModalChargementProps {
  isOpen: boolean;
  pourcentage: number;
  message: string;
  erreur: string | null;
  onFermer: () => void;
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
