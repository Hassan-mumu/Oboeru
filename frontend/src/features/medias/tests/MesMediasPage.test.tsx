import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MesMediasPage from "@/src/app/mes-medias/page";
import { getMesLecons } from "@/src/api/lecons";
import { getMesTags } from "@/src/api/tags";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import {UserResponse} from '@/src/types/auth'
import { LeconResume } from "@/src/types/lecons";

const mockReplace = vi.fn();
const mockRouter = { replace: mockReplace };

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));


vi.mock("@/src/features/auth/context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/src/api/lecons", () => ({
  getMesLecons: vi.fn(),
}));

vi.mock("@/src/api/tags", () => ({
  getMesTags: vi.fn(),
  creerTag: vi.fn(),
  supprimerTag: vi.fn(),
  assignerTagsLecon: vi.fn(),
}));

const MOCK_USER : UserResponse = {
  user_id: "123e4567-e89b-12d3-a456-426614174000",
  email: "alice@oboeru.be",
  nom_complet: "Alice Dupont",
  role: "apprenant",
  plan_abonnement: "gratuit",
  preferences_globales: {
    voix: "nova",
    volume: 100,
    vitesse: 1.0,
    silence: 3.0,
    utiliser_traduction: true,
    langue_traduction: "",
  },
  date_creation: "2026-12-22T15:00:00Z",
};

const MOCK_LECONS: LeconResume[] = [
  {
    lecon_id: "123e4567-e89b-12d3-a456-426614174001",
    titre: "Vocab_test",
    format_export: "mp3",
    source_import: "excel",
    nb_ecoutes: 0,
    nb_mots: 14,
    date_creation: "2026-12-21T12:00:00Z",
    tags: []
  },
  {
    lecon_id: "123e4567-e89b-12d3-a456-426614174002",
    titre: "JLPT N5 - Verbes",
    format_export: "mp4",
    source_import: "csv",
    nb_ecoutes: 2,
    nb_mots: 20,
    date_creation: "2026-12-20T12:00:00Z",
    tags: []
  },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

 beforeEach(() => {
  vi.mocked(getMesTags).mockResolvedValue([]);
});

describe("MesMediasPage", () => {
  it("affiche le loader pendant la vérification de session sans appeler l'API", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      isLoading: true,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });

    render(<MesMediasPage />);

    expect(screen.getByText("Chargement de vos médias...")).toBeTruthy();
    expect(getMesLecons).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("redirige vers /login si l'utilisateur n'est pas connecté", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      isLoading: false,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });

    render(<MesMediasPage />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
    expect(getMesLecons).not.toHaveBeenCalled();
  });

  it("affiche l'état vide avec le lien Nouveau Projet quand l'utilisateur n'a aucune leçon", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: MOCK_USER,
      isLoading: false,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(getMesLecons).mockResolvedValue([]);

    render(<MesMediasPage />);

    expect(
      await screen.findByText("Aucun média généré pour le moment")
    ).toBeTruthy();

    const lienNouveauProjet = screen.getByRole("link", {
      name: /nouveau projet/i,
    });
    expect(lienNouveauProjet.getAttribute("href")).toBe("/");
  });

  it("affiche la grille de cartes quand les leçons sont chargées", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: MOCK_USER,
      isLoading: false,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(getMesLecons).mockResolvedValue(MOCK_LECONS);

    render(<MesMediasPage />);

    expect(await screen.findByText("Vocab_test")).toBeTruthy();
    expect(screen.getByText("JLPT N5 - Verbes")).toBeTruthy();
  });

  it("affiche ErrorState en cas d'échec et recharge les médias au clic sur Réessayer", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: MOCK_USER,
      isLoading: false,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(getMesLecons)
      .mockRejectedValueOnce(new Error("Serveur indisponible"))
      .mockResolvedValueOnce(MOCK_LECONS);

    render(<MesMediasPage />);

    expect(
      await screen.findByText("Impossible de charger vos médias")
    ).toBeTruthy();
    expect(screen.getByText("Serveur indisponible")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /réessayer/i }));

    expect(await screen.findByText("Vocab_test")).toBeTruthy();
    expect(getMesLecons).toHaveBeenCalledTimes(2);
  });

  it("applique le tri et le filtre de format en rappelant getMesLecons avec les bons paramètres", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: MOCK_USER,
      isLoading: false,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(getMesLecons).mockResolvedValue(MOCK_LECONS);

    render(<MesMediasPage />);
    expect(await screen.findByText("Vocab_test")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Trier les projets"), {
      target: { value: "titre_asc" },
    });

    await waitFor(() => {
      expect(getMesLecons).toHaveBeenLastCalledWith({
        search: undefined,
        format_export: undefined,
        sort: "titre_asc",
        tag_id: undefined
      });
    });

    fireEvent.change(screen.getByLabelText("Filtrer par format"), {
      target: { value: "mp4" },
    });

    await waitFor(() => {
      expect(getMesLecons).toHaveBeenLastCalledWith({
        search: undefined,
        format_export: "mp4",
        sort: "titre_asc",
        tag_id: undefined
      });
    });
  });

  it("applique un debounce sur la recherche avant d'appeler getMesLecons", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: MOCK_USER,
      isLoading: false,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(getMesLecons).mockResolvedValue(MOCK_LECONS);

    render(<MesMediasPage />);
    expect(await screen.findByText("Vocab_test")).toBeTruthy();
    expect(getMesLecons).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText("Rechercher un projet"), {
      target: { value: "japon" },
    });

    // Pas d'appel immédiat avant la fin du délai de 300 ms
    expect(getMesLecons).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(getMesLecons).toHaveBeenLastCalledWith({
        search: "japon",
        format_export: undefined,
        sort: "date_desc",
        tag_id: undefined
      });
    });
  });

  it("affiche l'état 'aucun résultat' quand un filtre actif ne renvoie rien et réinitialise les filtres au clic", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: MOCK_USER,
      isLoading: false,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(getMesLecons)
      .mockResolvedValueOnce(MOCK_LECONS)
      .mockResolvedValueOnce(MOCK_LECONS)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(MOCK_LECONS);

    render(<MesMediasPage />);
    expect(await screen.findByText("Vocab_test")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Trier les projets"), {
      target: { value: "date_asc" },
    });
    fireEvent.change(screen.getByLabelText("Filtrer par format"), {
      target: { value: "mp4" },
    });

    expect(
      await screen.findByText("Aucun média ne correspond à vos critères")
    ).toBeTruthy();
    expect(
      screen.queryByText("Aucun média généré pour le moment")
    ).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Réinitialiser les filtres" })
    );

    expect(await screen.findByText("Vocab_test")).toBeTruthy();
    expect(getMesLecons).toHaveBeenLastCalledWith({
      search: undefined,
      format_export: undefined,
      sort: "date_desc",
      tag_id: undefined
    });
  });

  it("charge les tags de l'utilisateur et filtre les leçons par tag_id", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: MOCK_USER,
      isLoading: false,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    vi.mocked(getMesTags).mockResolvedValue([
      { tag_id: "t-1", nom: "JLPT N5", couleur: "#2a5b45" },
    ]);
    vi.mocked(getMesLecons).mockResolvedValue(MOCK_LECONS);

    render(<MesMediasPage />);
    expect(await screen.findByText("Vocab_test")).toBeTruthy();
    expect(await screen.findByText("Tag : JLPT N5")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Filtrer par tag"), {
      target: { value: "t-1" },
    });

    await waitFor(() => {
      expect(getMesLecons).toHaveBeenLastCalledWith({
        search: undefined,
        format_export: undefined,
        sort: "date_desc",
        tag_id: "t-1",
      });
    });
  });
  
});