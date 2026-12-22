import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AudioPreferencesCard from "@/src/features/profile/components/AudioPreferencesCard";
import { updatePreferences } from "@/src/api/auth";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { PreferencesGlobales, UserResponse } from "@/src/types/auth";

const refreshUserMock = vi.fn();

vi.mock("@/src/api/auth", () => ({
  updatePreferences: vi.fn(),
}));

vi.mock("@/src/features/auth/context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

// Doublures légères pour isoler la logique métier d'AudioPreferencesCard
vi.mock("@/src/components/ui/SegmentedBar", () => ({
  default: ({
    label,
    value,
    min,
    max,
    step,
    onChange,
    formatValue,
  }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (v: number) => void;
    formatValue: (v: number) => string;
  }) => (
    <div>
      <label htmlFor={`bar-${label}`}>{label}</label>
      <span data-testid={`display-${label}`}>{formatValue(value)}</span>
      <input
        id={`bar-${label}`}
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  ),
}));

vi.mock("@/src/components/ui/SpeedSelector", () => ({
  default: ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: number;
    onChange: (v: number) => void;
  }) => (
    <div>
      <label htmlFor="mock-speed">{label}</label>
      <select
        id="mock-speed"
        value={String(value)}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => (
          <option key={speed} value={String(speed)}>
            {speed}x
          </option>
        ))}
      </select>
    </div>
  ),
}));

function creerUser(prefsOverrides: Partial<PreferencesGlobales> = {}): UserResponse {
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
      ...prefsOverrides,
    },
    date_creation: "2026-12-22T15:00:00Z",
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

describe("AudioPreferencesCard", () => {
  it("initialise tous les contrôles avec les préférences utilisateur et désactive le bouton sans modification", () => {
    render(<AudioPreferencesCard user={creerUser()} />);

    expect(screen.getByLabelText("Type de voix")).toHaveValue("nova");
    expect(screen.getByTestId("display-Volume")).toHaveTextContent("100%");
    expect(screen.getByLabelText("Vitesse de lecture")).toHaveValue("1");
    expect(screen.getByTestId("display-Silence entre les phrases")).toHaveTextContent("3 sec");
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.getByLabelText("Langue de traduction par défaut")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Enregistrer les préférences" })).toBeDisabled();
  });

  it("active le sélecteur de langue quand utiliser_traduction est décoché, et le redésactive quand recoché", async () => {
    const user = userEvent.setup();
    render(<AudioPreferencesCard user={creerUser({ utiliser_traduction: true })} />);

    const checkbox = screen.getByRole("checkbox");
    const langueSelect = screen.getByLabelText("Langue de traduction par défaut");

    expect(langueSelect).toBeDisabled();

    await user.click(checkbox);
    expect(checkbox).not.toBeChecked();
    expect(langueSelect).toBeEnabled();

    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(langueSelect).toBeDisabled();
  });

  it("active le sélecteur de langue dès le rendu si utiliser_traduction vaut false en base", () => {
    render(
      <AudioPreferencesCard
        user={creerUser({ utiliser_traduction: false, langue_traduction: "fr" })}
      />
    );

    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(screen.getByLabelText("Langue de traduction par défaut")).toBeEnabled();
    expect(screen.getByLabelText("Langue de traduction par défaut")).toHaveValue("fr");
  });

  it("redésactive le bouton d'enregistrement si une modification est annulée", async () => {
    const user = userEvent.setup();
    render(<AudioPreferencesCard user={creerUser()} />);

    const voixSelect = screen.getByLabelText("Type de voix");
    const submitBtn = screen.getByRole("button", { name: "Enregistrer les préférences" });

    await user.selectOptions(voixSelect, "onyx");
    expect(submitBtn).toBeEnabled();

    await user.selectOptions(voixSelect, "nova");
    expect(submitBtn).toBeDisabled();
  });

  it("n'envoie que la voix si seule la voix a été modifiée", async () => {
    const user = userEvent.setup();
    vi.mocked(updatePreferences).mockResolvedValueOnce(creerUser({ voix: "onyx" }));
    render(<AudioPreferencesCard user={creerUser()} />);

    await user.selectOptions(screen.getByLabelText("Type de voix"), "onyx");
    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(await screen.findByText("Les préférences ont été mises à jour.")).toBeInTheDocument();
    expect(updatePreferences).toHaveBeenCalledWith({ voix: "onyx" });
    expect(refreshUserMock).toHaveBeenCalledTimes(1);
  });

  it("n'envoie que le volume si seul le volume a changé", async () => {
    const user = userEvent.setup();
    vi.mocked(updatePreferences).mockResolvedValueOnce(creerUser({ volume: 75 }));
    render(<AudioPreferencesCard user={creerUser()} />);

    fireEvent.change(screen.getByLabelText("Volume"), { target: { value: "75" } });
    expect(screen.getByTestId("display-Volume")).toHaveTextContent("75%");

    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(await screen.findByText("Les préférences ont été mises à jour.")).toBeInTheDocument();
    expect(updatePreferences).toHaveBeenCalledWith({ volume: 75 });
  });

  it("n'envoie que la vitesse si seule la vitesse a changé", async () => {
    const user = userEvent.setup();
    vi.mocked(updatePreferences).mockResolvedValueOnce(creerUser({ vitesse: 1.5 }));
    render(<AudioPreferencesCard user={creerUser()} />);

    await user.selectOptions(screen.getByLabelText("Vitesse de lecture"), "1.5");
    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(await screen.findByText("Les préférences ont été mises à jour.")).toBeInTheDocument();
    expect(updatePreferences).toHaveBeenCalledWith({ vitesse: 1.5 });
  });

  it("n'envoie que le silence si seul le silence a changé", async () => {
    const user = userEvent.setup();
    vi.mocked(updatePreferences).mockResolvedValueOnce(creerUser({ silence: 5.5 }));
    render(<AudioPreferencesCard user={creerUser()} />);

    fireEvent.change(screen.getByLabelText("Silence entre les phrases"), {
      target: { value: "5.5" },
    });
    expect(screen.getByTestId("display-Silence entre les phrases")).toHaveTextContent("5.5 sec");

    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(await screen.findByText("Les préférences ont été mises à jour.")).toBeInTheDocument();
    expect(updatePreferences).toHaveBeenCalledWith({ silence: 5.5 });
  });

  it("envoie utiliser_traduction=false et langue_traduction sélectionnée ensemble", async () => {
    const user = userEvent.setup();
    vi.mocked(updatePreferences).mockResolvedValueOnce(
      creerUser({ utiliser_traduction: false, langue_traduction: "en" })
    );
    render(<AudioPreferencesCard user={creerUser()} />);

    await user.click(screen.getByRole("checkbox"));
    await user.selectOptions(screen.getByLabelText("Langue de traduction par défaut"), "en");
    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(await screen.findByText("Les préférences ont été mises à jour.")).toBeInTheDocument();
    expect(updatePreferences).toHaveBeenCalledWith({
      utiliser_traduction: false,
      langue_traduction: "en",
    });
  });

  it("envoie plusieurs préférences modifiées en un seul PATCH partiel", async () => {
    const user = userEvent.setup();
    vi.mocked(updatePreferences).mockResolvedValueOnce(creerUser());
    render(<AudioPreferencesCard user={creerUser()} />);

    await user.selectOptions(screen.getByLabelText("Type de voix"), "alloy");
    fireEvent.change(screen.getByLabelText("Volume"), { target: { value: "60" } });
    await user.selectOptions(screen.getByLabelText("Vitesse de lecture"), "0.75");
    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(await screen.findByText("Les préférences ont été mises à jour.")).toBeInTheDocument();
    expect(updatePreferences).toHaveBeenCalledWith({
      voix: "alloy",
      volume: 60,
      vitesse: 0.75,
    });
  });

  it("affiche 'Enregistrement...' pendant la requête puis le message de succès", async () => {
    const user = userEvent.setup();
    let resolvePrefs!: () => void;
    vi.mocked(updatePreferences).mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePrefs = () => resolve(creerUser({ voix: "alloy" }));
      })
    );

    render(<AudioPreferencesCard user={creerUser()} />);
    await user.selectOptions(screen.getByLabelText("Type de voix"), "alloy");
    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(screen.getByRole("button", { name: /Enregistrement/i })).toBeDisabled();

    resolvePrefs();
    expect(await screen.findByText("Les préférences ont été mises à jour.")).toBeInTheDocument();
  });

  it("affiche le message d'erreur serveur sans rafraîchir en cas d'échec", async () => {
    const user = userEvent.setup();
    vi.mocked(updatePreferences).mockRejectedValueOnce(new Error("Paramètre vocal invalide."));
    render(<AudioPreferencesCard user={creerUser()} />);

    await user.selectOptions(screen.getByLabelText("Type de voix"), "onyx");
    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(await screen.findByText("Paramètre vocal invalide.")).toBeInTheDocument();
    expect(screen.queryByText("Les préférences ont été mises à jour.")).not.toBeInTheDocument();
    expect(refreshUserMock).not.toHaveBeenCalled();
  });

  it("affiche le message de repli si une erreur non-Error est levée", async () => {
    const user = userEvent.setup();
    vi.mocked(updatePreferences).mockRejectedValueOnce("panne-inconnue");
    render(<AudioPreferencesCard user={creerUser()} />);

    await user.selectOptions(screen.getByLabelText("Type de voix"), "onyx");
    await user.click(screen.getByRole("button", { name: "Enregistrer les préférences" }));

    expect(
      await screen.findByText("Une erreur est survenue lors de l'envoi.")
    ).toBeInTheDocument();
  });
});