import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ParametresAudio from "@/src/features/configuration/components/ParametresAudio";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Doublures légères pour isoler la logique de ParametresAudio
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

class MockAudio {
  static instances: MockAudio[] = [];

  src: string;
  volume = 1;
  playbackRate = 1;
  play = vi.fn().mockResolvedValue(undefined);
  pause = vi.fn();
  onloadeddata: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.src = url;
    MockAudio.instances.push(this);
  }
}

function creerProps(overrides: Partial<React.ComponentProps<typeof ParametresAudio>> = {}) {
  return {
    voix: "nova",
    setVoix: vi.fn(),
    volume: 80,
    setVolume: vi.fn(),
    vitesse: 1.25,
    setVitesse: vi.fn(),
    silence: 2.5,
    setSilence: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  MockAudio.instances = [];
  vi.stubGlobal("Audio", MockAudio);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("ParametresAudio", () => {
  it("affiche les réglages initiaux et le bouton 'Écouter un aperçu' sans erreur", () => {
    render(<ParametresAudio {...creerProps()} />);

    expect(screen.getByLabelText("Type de voix")).toHaveValue("nova");
    expect(screen.getByTestId("display-Volume")).toHaveTextContent("80%");
    expect(screen.getByLabelText("Vitesse de lecture")).toHaveValue("1.25");
    expect(screen.getByTestId("display-Silence entre les phrases")).toHaveTextContent("2.5 sec");
    expect(screen.getByRole("button", { name: "Écouter l'aperçu" })).toBeEnabled();
    expect(screen.queryByText(/Impossible de charger/i)).not.toBeInTheDocument();
  });

  it("propage les changements de voix, volume, vitesse et silence aux setters", async () => {
    const user = userEvent.setup();
    const props = creerProps();
    render(<ParametresAudio {...props} />);

    await user.selectOptions(screen.getByLabelText("Type de voix"), "onyx");
    fireEvent.change(screen.getByLabelText("Volume"), { target: { value: "60" } });
    await user.selectOptions(screen.getByLabelText("Vitesse de lecture"), "1.5");
    fireEvent.change(screen.getByLabelText("Silence entre les phrases"), {
      target: { value: "4" },
    });

    expect(props.setVoix).toHaveBeenCalledWith("onyx");
    expect(props.setVolume).toHaveBeenCalledWith(60);
    expect(props.setVitesse).toHaveBeenCalledWith(1.5);
    expect(props.setSilence).toHaveBeenCalledWith(4);
  });

  it("lance le chargement de l'aperçu sur /test-tts/ avec la voix, le volume et la vitesse configurés", async () => {
    const user = userEvent.setup();
    render(<ParametresAudio {...creerProps({ voix: "alloy", volume: 75, vitesse: 1.5 })} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));

    expect(MockAudio.instances).toHaveLength(1);
    const audio = MockAudio.instances[0];
    expect(audio.src).toBe(`${API_BASE_URL}/test-tts/?voix=alloy`);
    expect(audio.volume).toBe(0.75);
    expect(audio.playbackRate).toBe(1.5);
    expect(audio.play).not.toHaveBeenCalled();

    // Bouton en état de chargement tant que onloadeddata n'est pas arrivé
    expect(screen.getByText("Génération de l'audio...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Écouter l'aperçu" })).toBeDisabled();
  });

  it("borne le volume entre 0 et 1 même si une valeur hors limites est reçue", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ParametresAudio {...creerProps({ volume: 150 })} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    expect(MockAudio.instances[0].volume).toBe(1);

    rerender(<ParametresAudio {...creerProps({ volume: -20 })} />);
    expect(MockAudio.instances[0].volume).toBe(0);
  });

  it("ignore un second clic pendant que l'audio est déjà en cours de chargement", async () => {
    const user = userEvent.setup();
    render(<ParametresAudio {...creerProps()} />);

    const btn = screen.getByRole("button", { name: "Écouter l'aperçu" });
    await user.click(btn);
    fireEvent.click(btn);

    expect(MockAudio.instances).toHaveLength(1);
  });

  it("démarre la lecture à onloadeddata et bascule le bouton vers 'Mettre en pause'", async () => {
    const user = userEvent.setup();
    render(<ParametresAudio {...creerProps()} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    const audio = MockAudio.instances[0];

    act(() => {
      audio.onloadeddata?.();
    });

    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Mettre l'aperçu en pause" })).toBeEnabled();
    expect(screen.getByText("Mettre en pause")).toBeInTheDocument();
  });

  it("met l'aperçu en pause au clic pendant la lecture sans recréer d'objet Audio", async () => {
    const user = userEvent.setup();
    render(<ParametresAudio {...creerProps()} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    const audio = MockAudio.instances[0];
    act(() => {
      audio.onloadeddata?.();
    });

    await user.click(screen.getByRole("button", { name: "Mettre l'aperçu en pause" }));

    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(MockAudio.instances).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Écouter l'aperçu" })).toBeEnabled();
  });

  it("revient à l'état 'Écouter un aperçu' automatiquement lorsque la lecture se termine (onended)", async () => {
    const user = userEvent.setup();
    render(<ParametresAudio {...creerProps()} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    const audio = MockAudio.instances[0];

    act(() => {
      audio.onloadeddata?.();
    });
    expect(screen.getByText("Mettre en pause")).toBeInTheDocument();

    act(() => {
      audio.onended?.();
    });
    expect(screen.getByText("Écouter un aperçu")).toBeInTheDocument();
  });

  it("affiche une erreur si le chargement audio échoue (onerror) et l'efface à la tentative suivante", async () => {
    const user = userEvent.setup();
    render(<ParametresAudio {...creerProps()} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    act(() => {
      MockAudio.instances[0].onerror?.();
    });

    expect(
      screen.getByText(
        "Impossible de charger l'aperçu audio. Vérifiez que le backend est lancé."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Écouter l'aperçu" })).toBeEnabled();

    // Nouvelle tentative : l'ancien audio est mis en pause et l'erreur est effacée
    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    expect(MockAudio.instances[0].pause).toHaveBeenCalledTimes(1);
    expect(MockAudio.instances).toHaveLength(2);
    expect(screen.queryByText(/Impossible de charger/i)).not.toBeInTheDocument();
  });

  it("met à jour le volume et la vitesse en direct sur l'audio en cours de lecture", async () => {
    const user = userEvent.setup();
    const props = creerProps({ volume: 80, vitesse: 1.0 });
    const { rerender } = render(<ParametresAudio {...props} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    const audio = MockAudio.instances[0];
    act(() => {
      audio.onloadeddata?.();
    });

    rerender(<ParametresAudio {...props} volume={35} vitesse={1.75} />);

    expect(audio.volume).toBe(0.35);
    expect(audio.playbackRate).toBe(1.75);
  });

  it("interrompt la lecture en cours et efface une éventuelle erreur lors d'un changement de voix", async () => {
    const user = userEvent.setup();
    const props = creerProps();
    render(<ParametresAudio {...props} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    const audio = MockAudio.instances[0];
    act(() => {
      audio.onerror?.();
    });
    expect(screen.getByText(/Impossible de charger/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Type de voix"), "onyx");

    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(props.setVoix).toHaveBeenCalledWith("onyx");
    expect(screen.queryByText(/Impossible de charger/i)).not.toBeInTheDocument();
  });

  it("met l'audio en pause au démontage du composant", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ParametresAudio {...creerProps()} />);

    await user.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    const audio = MockAudio.instances[0];
    act(() => {
      audio.onloadeddata?.();
    });

    unmount();
    expect(audio.pause).toHaveBeenCalledTimes(1);
  });

  it("se démonte proprement sans erreur lorsqu'aucun aperçu n'a jamais été lancé", () => {
    const { unmount } = render(<ParametresAudio {...creerProps()} />);
    expect(() => unmount()).not.toThrow();
  });
});