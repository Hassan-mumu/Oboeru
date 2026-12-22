import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProfileInfoCard from "@/src/features/profile/components/ProfileInfoCard";
import { updateProfile } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { UserResponse } from "@/src/types/auth";

const refreshUserMock = vi.fn();

vi.mock("@/src/api/auth", () => ({
  updateProfile: vi.fn(),
}));

vi.mock("@/src/features/auth/context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

function creerUser(overrides: Partial<UserResponse> = {}): UserResponse {
  return {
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
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  refreshUserMock.mockResolvedValue(undefined);
  vi.mocked(useAuth).mockReturnValue({
    user: creerUser(),
    isLoading: false,
    refreshUser: refreshUserMock,
    logout: vi.fn(),
  });
});

describe("ProfileInfoCard", () => {
  it("pré-remplit les champs, affiche le plan en lecture seule et désactive les boutons sans changement", () => {
    render(<ProfileInfoCard user={creerUser()} />);

    expect(screen.getByLabelText("Nom")).toHaveValue("Alice Dupont");
    expect(screen.getByLabelText("Email")).toHaveValue("alice@oboeru.be");
    expect(screen.getByLabelText("Type de compte")).toHaveValue("Plan gratuit");
    expect(screen.getByLabelText("Type de compte")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Modifier le profil" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Changer le mot de passe" })).toBeDisabled();
  });

  it("gère un utilisateur dont nom_complet est null en laissant le champ vide", () => {
    render(<ProfileInfoCard user={creerUser({ nom_complet: null })} />);

    expect(screen.getByLabelText("Nom")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Modifier le profil" })).toBeDisabled();
  });

  it("reste désactivé si seules des espaces ou la casse changent (aucune vraie modification)", async () => {
    const user = userEvent.setup();
    render(<ProfileInfoCard user={creerUser()} />);

    const nomInput = screen.getByLabelText("Nom");
    const emailInput = screen.getByLabelText("Email");
    const submitBtn = screen.getByRole("button", { name: "Modifier le profil" });

    await user.clear(nomInput);
    await user.type(nomInput, "   Alice Dupont   ");
    await user.clear(emailInput);
    await user.type(emailInput, "  ALICE@OBOERU.BE  ");

    expect(submitBtn).toBeDisabled();
  });

  it("active le bouton dès qu'un champ change puis le redésactive si on revient à la valeur initiale", async () => {
    const user = userEvent.setup();
    render(<ProfileInfoCard user={creerUser()} />);

    const nomInput = screen.getByLabelText("Nom");
    const submitBtn = screen.getByRole("button", { name: "Modifier le profil" });

    await user.type(nomInput, " Junior");
    expect(submitBtn).toBeEnabled();

    await user.clear(nomInput);
    await user.type(nomInput, "Alice Dupont");
    expect(submitBtn).toBeDisabled();
  });

  it("n'envoie que nom_complet nettoyé si seul le nom a changé", async () => {
    const user = userEvent.setup();
    vi.mocked(updateProfile).mockResolvedValueOnce(creerUser({ nom_complet: "Alice Vroman" }));
    render(<ProfileInfoCard user={creerUser()} />);

    const nomInput = screen.getByLabelText("Nom");
    await user.clear(nomInput);
    await user.type(nomInput, "  Alice Vroman  ");
    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    expect(await screen.findByText("Le profil a bien été modifié.")).toBeInTheDocument();
    expect(updateProfile).toHaveBeenCalledWith({ nom_complet: "Alice Vroman" });
    expect(refreshUserMock).toHaveBeenCalledTimes(1);
  });

  it("n'envoie que email normalisé en minuscules si seul l'e-mail a changé", async () => {
    const user = userEvent.setup();
    vi.mocked(updateProfile).mockResolvedValueOnce(creerUser({ email: "nouveau@oboeru.be" }));
    render(<ProfileInfoCard user={creerUser()} />);

    const emailInput = screen.getByLabelText("Email");
    await user.clear(emailInput);
    await user.type(emailInput, "  NOUVEAU@OBOERU.BE  ");
    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    expect(await screen.findByText("Le profil a bien été modifié.")).toBeInTheDocument();
    expect(updateProfile).toHaveBeenCalledWith({ email: "nouveau@oboeru.be" });
    expect(refreshUserMock).toHaveBeenCalledTimes(1);
  });

  it("envoie les deux champs lorsque le nom et l'e-mail ont tous deux changé", async () => {
    const user = userEvent.setup();
    vi.mocked(updateProfile).mockResolvedValueOnce(creerUser());
    render(<ProfileInfoCard user={creerUser()} />);

    await user.clear(screen.getByLabelText("Nom"));
    await user.type(screen.getByLabelText("Nom"), "Bob Martin");
    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "bob@oboeru.be");
    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    expect(await screen.findByText("Le profil a bien été modifié.")).toBeInTheDocument();
    expect(updateProfile).toHaveBeenCalledWith({
      nom_complet: "Bob Martin",
      email: "bob@oboeru.be",
    });
  });

  it("permet d'effacer son nom complet en envoyant une chaîne vide", async () => {
    const user = userEvent.setup();
    vi.mocked(updateProfile).mockResolvedValueOnce(creerUser({ nom_complet: null }));
    render(<ProfileInfoCard user={creerUser()} />);

    await user.clear(screen.getByLabelText("Nom"));
    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    await waitFor(() => {
      expect(updateProfile).toHaveBeenCalledWith({ nom_complet: "" });
    });
  });

  it("affiche l'état de chargement 'Enregistrement...' pendant la soumission", async () => {
    const user = userEvent.setup();
    let resolveUpdate!: () => void;
    vi.mocked(updateProfile).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveUpdate = () => resolve(creerUser());
      })
    );

    render(<ProfileInfoCard user={creerUser()} />);
    await user.type(screen.getByLabelText("Nom"), " X");
    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    expect(screen.getByRole("button", { name: /Enregistrement/i })).toBeDisabled();

    resolveUpdate();
    expect(await screen.findByText("Le profil a bien été modifié.")).toBeInTheDocument();
  });

  it("affiche l'erreur serveur sans rafraîchir ni afficher de succès si updateProfile échoue", async () => {
    const user = userEvent.setup();
    vi.mocked(updateProfile).mockRejectedValueOnce(
      new Error("Cette adresse e-mail est déjà utilisée.")
    );
    render(<ProfileInfoCard user={creerUser()} />);

    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "pris@oboeru.be");
    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    expect(
      await screen.findByText("Cette adresse e-mail est déjà utilisée.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Le profil a bien été modifié.")).not.toBeInTheDocument();
    expect(refreshUserMock).not.toHaveBeenCalled();
  });

  it("affiche le message de repli si une erreur non-Error est levée", async () => {
    const user = userEvent.setup();
    vi.mocked(updateProfile).mockRejectedValueOnce(null);
    render(<ProfileInfoCard user={creerUser()} />);

    await user.type(screen.getByLabelText("Nom"), " Test");
    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    expect(
      await screen.findByText("Une erreur est survenue lors de la soumission.")
    ).toBeInTheDocument();
  });

  it("efface un message d'erreur précédent lors d'une nouvelle soumission réussie", async () => {
    const user = userEvent.setup();
    vi.mocked(updateProfile)
      .mockRejectedValueOnce(new Error("Erreur temporaire"))
      .mockResolvedValueOnce(creerUser());

    render(<ProfileInfoCard user={creerUser()} />);
    await user.type(screen.getByLabelText("Nom"), " Bis");
    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    expect(await screen.findByText("Erreur temporaire")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Modifier le profil" }));

    expect(await screen.findByText("Le profil a bien été modifié.")).toBeInTheDocument();
    expect(screen.queryByText("Erreur temporaire")).not.toBeInTheDocument();
  });
});