import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RegisterForm from "@/src/features/auth/components/RegisterForm";
import { registerUser } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";

const pushMock = vi.fn();
const refreshUserMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/src/api/auth", () => ({
  registerUser: vi.fn(),
}));

vi.mock("@/src/features/auth/context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  refreshUserMock.mockResolvedValue(undefined);
  vi.mocked(useAuth).mockReturnValue({
    user: null,
    isLoading: false,
    refreshUser: refreshUserMock,
    logout: vi.fn(),
  });
});

describe("RegisterForm", () => {
  it("rend le nom complet optionnel et l'e-mail / mot de passe obligatoires", () => {
    render(<RegisterForm />);

    expect(screen.getByPlaceholderText("Nom complet")).not.toBeRequired();
    expect(screen.getByPlaceholderText("Adresse e-mail")).toBeRequired();
    expect(screen.getByPlaceholderText("Mot de passe")).toBeRequired();
    expect(screen.getByPlaceholderText("Mot de passe")).toHaveAttribute("type", "password");
  });

  it("bascule la visibilité du mot de passe entre masqué et affiché", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    const passwordInput = screen.getByPlaceholderText("Mot de passe");
    await user.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Masquer le mot de passe" }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("bloque l'envoi côté client si le mot de passe fait moins de 8 caractères (7 caractères)", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "1234567");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(
      screen.getByText("Le mot de passe doit contenir au moins 8 caractères.")
    ).toBeInTheDocument();
    expect(registerUser).not.toHaveBeenCalled();
    expect(refreshUserMock).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("accepte un mot de passe d'exactement 8 caractères et envoie nom_complet renseigné", async () => {
    const user = userEvent.setup();
    vi.mocked(registerUser).mockResolvedValueOnce({} as never);
    render(<RegisterForm />);

    await user.type(screen.getByPlaceholderText("Nom complet"), "Alice Dupont");
    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "12345678");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });

    expect(registerUser).toHaveBeenCalledWith({
      email: "alice@oboeru.be",
      mot_de_passe: "12345678",
      nom_complet: "Alice Dupont",
    });
    expect(refreshUserMock).toHaveBeenCalledTimes(1);
  });

  it("envoie nom_complet à undefined lorsqu'il est laissé vide", async () => {
    const user = userEvent.setup();
    vi.mocked(registerUser).mockResolvedValueOnce({} as never);
    render(<RegisterForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "sansnom@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "Oboeru2026!");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });

    expect(registerUser).toHaveBeenCalledWith({
      email: "sansnom@oboeru.be",
      mot_de_passe: "Oboeru2026!",
      nom_complet: undefined,
    });
  });

  it("affiche l'état de chargement pendant l'inscription puis le réinitialise", async () => {
    const user = userEvent.setup();
    let resolveRegister!: () => void;
    vi.mocked(registerUser).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRegister = () => resolve({} as never);
      })
    );

    render(<RegisterForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "Oboeru2026!");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(screen.getByRole("button", { name: /Création en cours/i })).toBeDisabled();

    resolveRegister();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Créer mon compte" })).toBeEnabled();
    });
  });

  it("affiche le message d'erreur serveur (ex: 409) sans rafraîchir ni rediriger", async () => {
    const user = userEvent.setup();
    vi.mocked(registerUser).mockRejectedValueOnce(
      new Error("Un compte existe déjà avec cette adresse e-mail.")
    );
    render(<RegisterForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "Oboeru2026!");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(
      await screen.findByText("Un compte existe déjà avec cette adresse e-mail.")
    ).toBeInTheDocument();
    expect(refreshUserMock).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("affiche le message de repli si une erreur non-Error est levée", async () => {
    const user = userEvent.setup();
    vi.mocked(registerUser).mockRejectedValueOnce({ code: 500 });
    render(<RegisterForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "Oboeru2026!");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(await screen.findByText("Une erreur est survenue.")).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("efface l'erreur de mot de passe court dès qu'une tentative valide est soumise", async () => {
    const user = userEvent.setup();
    vi.mocked(registerUser).mockResolvedValueOnce({} as never);
    render(<RegisterForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "court");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(
      screen.getByText("Le mot de passe doit contenir au moins 8 caractères.")
    ).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText("Mot de passe"), "12345");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    await waitFor(() => {
      expect(
        screen.queryByText("Le mot de passe doit contenir au moins 8 caractères.")
      ).not.toBeInTheDocument();
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("n'appelle pas registerUser si l'e-mail requis est vide", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByPlaceholderText("Mot de passe"), "Oboeru2026!");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(registerUser).not.toHaveBeenCalled();
  });
});