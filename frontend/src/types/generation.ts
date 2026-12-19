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