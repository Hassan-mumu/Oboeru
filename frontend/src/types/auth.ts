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
  preferences_globales: Record<string, unknown>;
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