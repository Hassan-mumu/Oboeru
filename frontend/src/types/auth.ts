export interface RegisterPayload {
  email: string;
  mot_de_passe: string;
  nom_complet?: string;
}

export interface LoginPayload {
  email: string;
  mot_de_passe: string;
}

export interface AuthSplitLayoutProps {
  panelTitle: string;
  panelDescription: string;
  formTitle: string;
  switchPrompt: string;
  switchLinkLabel: string;
  switchLinkHref: string;
  children: React.ReactNode;
}

export interface UserResponse {
  user_id: string;
  email: string;
  nom_complet: string | null;
  role: string;
  plan_abonnement: string;
  preferences_globales: PreferencesGlobales
  date_creation: string;
}

export interface AuthContextType {
  user: UserResponse | null;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

export interface UpdateProfilePayload {
  nom_complet?: string;
  email?: string;
}

// preference

export type VoixAudio = "nova" | "alloy" | "onyx";
export type LangueTraduction = "" | "fr" | "en";

export const VITESSES_DISPONIBLES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type VitesseAudio = (typeof VITESSES_DISPONIBLES)[number];

export interface PreferencesGlobales {
  voix: VoixAudio;
  volume: number;
  vitesse: VitesseAudio;
  silence: number;
  utiliser_traduction: boolean;
  langue_traduction: LangueTraduction;
}

export type UpdatePreferencesPayload = Partial<PreferencesGlobales>;