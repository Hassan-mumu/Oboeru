import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/src/features/auth/context/AuthContext";
import { getMe, logoutUser } from "@/src/api/auth";
import { UserResponse } from "@/src/types/auth";

vi.mock("@/src/api/auth", () => ({
  getMe: vi.fn(),
  logoutUser: vi.fn(),
}));

const MOCK_USER: UserResponse = {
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

function AuthConsumer({ onLogoutError }: { onLogoutError?: (msg: string) => void }) {
  const { user, isLoading, refreshUser, logout } = useAuth();

  return (
    <div>
      <span data-testid="loading">{isLoading ? "chargement" : "pret"}</span>
      <span data-testid="user">{user ? user.email : "anonyme"}</span>
      <button type="button" onClick={() => refreshUser()}>
        Rafraichir
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            await logout();
          } catch (err) {
            onLogoutError?.(err instanceof Error ? err.message : "erreur");
          }
        }}
      >
        Deconnexion
      </button>
    </div>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("AuthContext / AuthProvider", () => {
  it("charge l'utilisateur connecté au montage et passe isLoading à false", async () => {
    vi.mocked(getMe).mockResolvedValueOnce(MOCK_USER);

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    expect(screen.getByTestId("loading")).toHaveTextContent("chargement");

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("pret");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("alice@oboeru.be");
    expect(getMe).toHaveBeenCalledTimes(1);
  });

  it("laisse user à null et passe isLoading à false quand getMe renvoie null (non connecté)", async () => {
    vi.mocked(getMe).mockResolvedValueOnce(null);

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("pret");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("anonyme");
  });

  it("réinitialise user à null et termine le chargement si getMe lève une erreur", async () => {
    vi.mocked(getMe).mockRejectedValueOnce(new Error("Serveur indisponible"));

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("pret");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("anonyme");
  });

  it("refreshUser met à jour le profil utilisateur en mémoire après un changement de session", async () => {
    const userEventInstance = userEvent.setup();
    vi.mocked(getMe)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...MOCK_USER, email: "nouveau@oboeru.be" });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("anonyme");
    });

    await userEventInstance.click(screen.getByRole("button", { name: "Rafraichir" }));

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("nouveau@oboeru.be");
    });
    expect(getMe).toHaveBeenCalledTimes(2);
  });

  it("logout appelle logoutUser et remet user à null en cas de succès", async () => {
    const userEventInstance = userEvent.setup();
    vi.mocked(getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(logoutUser).mockResolvedValueOnce(undefined);

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("alice@oboeru.be");
    });

    await userEventInstance.click(screen.getByRole("button", { name: "Deconnexion" }));

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("anonyme");
    });
    expect(logoutUser).toHaveBeenCalledTimes(1);
  });

  it("logout conserve user et propage l'erreur si logoutUser échoue", async () => {
    const userEventInstance = userEvent.setup();
    const onLogoutError = vi.fn();
    vi.mocked(getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(logoutUser).mockRejectedValueOnce(new Error("Erreur lors de la déconnexion."));

    render(
      <AuthProvider>
        <AuthConsumer onLogoutError={onLogoutError} />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("alice@oboeru.be");
    });

    await userEventInstance.click(screen.getByRole("button", { name: "Deconnexion" }));

    await waitFor(() => {
      expect(onLogoutError).toHaveBeenCalledWith("Erreur lors de la déconnexion.");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("alice@oboeru.be");
  });

  it("useAuth lève une erreur explicite s'il est appelé hors d'un AuthProvider", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<AuthConsumer />)).toThrow(
      "useAuth doit etre utilisé à l'intérieur d'un AuthProvider"
    );

    consoleSpy.mockRestore();
  });
});