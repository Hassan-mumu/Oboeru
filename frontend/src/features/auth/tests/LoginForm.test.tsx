import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginForm from "@/src/features/auth/components/LoginForm";
import { loginUser } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";

const pushMock = vi.fn();
const refreshUserMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/src/api/auth", () => ({
  loginUser: vi.fn(),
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

describe("LoginForm", () => {
  it("affiche les champs requis et masque le mot de passe par défaut", () => {
    render(<LoginForm />);

    const emailInput = screen.getByPlaceholderText("Adresse e-mail");
    const passwordInput = screen.getByPlaceholderText("Mot de passe");

    expect(emailInput).toBeRequired();
    expect(emailInput).toHaveAttribute("type", "email");
    expect(passwordInput).toBeRequired();
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled();
  });

  it("bascule la visibilité du mot de passe entre masqué et affiché", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    const passwordInput = screen.getByPlaceholderText("Mot de passe");
    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(passwordInput).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Masquer le mot de passe" }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("connecte l'utilisateur, rafraîchit la session et redirige vers '/' en cas de succès", async () => {
    const user = userEvent.setup();
    vi.mocked(loginUser).mockResolvedValueOnce({} as never);
    render(<LoginForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "Oboeru2026!");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/");
    });

    expect(loginUser).toHaveBeenCalledWith({
      email: "alice@oboeru.be",
      mot_de_passe: "Oboeru2026!",
    });
    expect(refreshUserMock).toHaveBeenCalledTimes(1);
  });

  it("affiche l'état de chargement pendant la requête puis le retire", async () => {
    const user = userEvent.setup();
    let resolveLogin!: () => void;
    vi.mocked(loginUser).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveLogin = () => resolve({} as never);
      })
    );

    render(<LoginForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "Oboeru2026!");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(screen.getByRole("button", { name: /Connexion en cours/i })).toBeDisabled();

    resolveLogin();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled();
    });
  });

  it("affiche le message d'erreur du backend et ne redirige pas si loginUser rejette une Error", async () => {
    const user = userEvent.setup();
    vi.mocked(loginUser).mockRejectedValueOnce(
      new Error("Adresse e-mail ou mot de passe incorrect.")
    );
    render(<LoginForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "MauvaisMdp!");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(
      await screen.findByText("Adresse e-mail ou mot de passe incorrect.")
    ).toBeInTheDocument();
    expect(refreshUserMock).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("affiche le message générique si une erreur non-Error est levée", async () => {
    const user = userEvent.setup();
    vi.mocked(loginUser).mockRejectedValueOnce("erreur-inconnue");
    render(<LoginForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "Oboeru2026!");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(await screen.findByText("Une erreur est survenue.")).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("efface l'erreur précédente lors d'une nouvelle soumission réussie", async () => {
    const user = userEvent.setup();
    vi.mocked(loginUser)
      .mockRejectedValueOnce(new Error("Mot de passe incorrect."))
      .mockResolvedValueOnce({} as never);

    render(<LoginForm />);

    await user.type(screen.getByPlaceholderText("Adresse e-mail"), "alice@oboeru.be");
    await user.type(screen.getByPlaceholderText("Mot de passe"), "FauxMdp!");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(await screen.findByText("Mot de passe incorrect.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    await waitFor(() => {
      expect(screen.queryByText("Mot de passe incorrect.")).not.toBeInTheDocument();
      expect(pushMock).toHaveBeenCalledWith("/");
    });
  });

  it("n'appelle pas loginUser si le formulaire est soumis avec des champs requis vides", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    await user.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(loginUser).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });
});