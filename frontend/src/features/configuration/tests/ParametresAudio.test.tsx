import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ParametresAudio from "@/src/features/configuration/components/ParametresAudio";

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
  static nextPlayPromise: Promise<void> | null = null;

  src: string;
  volume = 1;
  playbackRate = 1;
  play = vi.fn(() => MockAudio.nextPlayPromise ?? Promise.resolve());
  pause = vi.fn();
  removeAttribute = vi.fn((attr: string) => {
    if (attr === "src") {
      this.src = "";
    }
  });
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.src = url;
    MockAudio.instances.push(this);
  }
}

function creerProps(
  overrides: Partial<React.ComponentProps<typeof ParametresAudio>> = {}
) {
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
  MockAudio.nextPlayPromise = null;
  vi.stubGlobal("Audio", MockAudio);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("ParametresAudio", () => {
  it("affiche les réglages initiaux et le bouton 'Écouter un aperçu' sans erreur", () => {
    render(<ParametresAudio {...creerProps()} />);

    expect(screen.getByLabelText("Type de voix")).toHaveValue("nova");
    expect(screen.getByTestId("display-Volume")).toHaveTextContent("80%");
    expect(screen.getByLabelText("Vitesse de lecture")).toHaveValue("1.25");
    expect(
      screen.getByTestId("display-Silence entre les phrases")
    ).toHaveTextContent("2.5 sec");
    expect(
      screen.getByRole("button", { name: "Écouter l'aperçu" })
    ).toBeEnabled();
    expect(
      screen.queryByText(/Impossible de charger/i)
    ).not.toBeInTheDocument();
  });

  it("propage les changements de voix, volume, vitesse et silence aux setters", async () => {
    const user = userEvent.setup();
    const props = creerProps();
    render(<ParametresAudio {...props} />);

    await user.selectOptions(screen.getByLabelText("Type de voix"), "onyx");
    fireEvent.change(screen.getByLabelText("Volume"), {
      target: { value: "60" },
    });
    await user.selectOptions(
      screen.getByLabelText("Vitesse de lecture"),
      "1.5"
    );
    fireEvent.change(screen.getByLabelText("Silence entre les phrases"), {
      target: { value: "4" },
    });

    expect(props.setVoix).toHaveBeenCalledWith("onyx");
    expect(props.setVolume).toHaveBeenCalledWith(60);
    expect(props.setVitesse).toHaveBeenCalledWith(1.5);
    expect(props.setSilence).toHaveBeenCalledWith(4);
  });

  it("affiche l'état de chargement tant que play() n'est pas résolu puis passe à 'Arrêter l'aperçu'", async () => {
    let resolvePlay!: () => void;
    MockAudio.nextPlayPromise = new Promise<void>((resolve) => {
      resolvePlay = resolve;
    });

    render(
      <ParametresAudio
        {...creerProps({ voix: "alloy", volume: 75, vitesse: 1.5 })}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));

    expect(MockAudio.instances).toHaveLength(1);
    const audio = MockAudio.instances[0];
    expect(audio.src).toContain("/test-tts/");
    expect(audio.src).toContain("voix=alloy");
    expect(audio.src).toContain("partie=source");
    expect(audio.volume).toBe(0.75);
    expect(audio.playbackRate).toBe(1.5);
    expect(audio.play).toHaveBeenCalledTimes(1);

    expect(screen.getByText("Chargement de l'aperçu...")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Arrêter l'aperçu" })
    ).toBeDisabled();

    await act(async () => {
      resolvePlay();
    });

    expect(
      screen.getByRole("button", { name: "Arrêter l'aperçu" })
    ).toBeEnabled();
    expect(screen.getByText("Arrêter l'aperçu")).toBeInTheDocument();
  });

  it("borne le volume entre 0 et 1 même si une valeur hors limites est reçue", async () => {
    const { rerender } = render(
      <ParametresAudio {...creerProps({ volume: 150 })} />
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });
    expect(MockAudio.instances[0].volume).toBe(1);

    rerender(<ParametresAudio {...creerProps({ volume: -20 })} />);
    expect(MockAudio.instances[0].volume).toBe(0);
  });

  it("enchaîne piste source -> silence dynamique -> piste traduction puis revient à l'état initial", async () => {
    vi.useFakeTimers();
    render(
      <ParametresAudio
        {...creerProps({ voix: "nova", volume: 80, vitesse: 1.25, silence: 2.5 })}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });

    expect(MockAudio.instances).toHaveLength(1);
    expect(MockAudio.instances[0].src).toContain("partie=source");
    expect(screen.getByText("1/2 — Mot source...")).toBeInTheDocument();

    // Fin piste 1 -> phase de silence
    act(() => {
      MockAudio.instances[0].onended?.();
    });
    expect(screen.getByText("Silence (2.5 sec)...")).toBeInTheDocument();
    expect(MockAudio.instances).toHaveLength(1);

    // Fin du silence (2500 ms) -> piste 2 (traduction)
    await act(async () => {
      vi.advanceTimersByTime(2500);
    });
    expect(MockAudio.instances).toHaveLength(2);
    expect(MockAudio.instances[1].src).toContain("voix=nova");
    expect(MockAudio.instances[1].src).toContain("partie=traduction");
    expect(screen.getByText("2/2 — Traduction...")).toBeInTheDocument();

    // Fin piste 2 -> retour à l'état initial
    act(() => {
      MockAudio.instances[1].onended?.();
    });
    expect(screen.getByText("Écouter un aperçu")).toBeInTheDocument();
    expect(screen.queryByText(/Traduction/i)).not.toBeInTheDocument();
  });

  it("enchaîne immédiatement la traduction sans timer quand silence vaut 0", async () => {
    vi.useFakeTimers();
    render(<ParametresAudio {...creerProps({ silence: 0 })} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });

    await act(async () => {
      MockAudio.instances[0].onended?.();
    });

    expect(MockAudio.instances).toHaveLength(2);
    expect(MockAudio.instances[1].src).toContain("partie=traduction");
  });

  it("arrête l'aperçu au clic pendant la lecture sans recréer d'objet Audio", async () => {
    render(<ParametresAudio {...creerProps()} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });
    const audio = MockAudio.instances[0];

    fireEvent.click(screen.getByRole("button", { name: "Arrêter l'aperçu" }));

    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(audio.removeAttribute).toHaveBeenCalledWith("src");
    expect(MockAudio.instances).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Écouter l'aperçu" })
    ).toBeEnabled();
  });

  it("affiche une erreur si le chargement audio échoue (onerror) et l'efface à la tentative suivante", async () => {
    render(<ParametresAudio {...creerProps()} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });
    act(() => {
      MockAudio.instances[0].onerror?.();
    });

    expect(
      screen.getByText(
        "Impossible de charger l'aperçu audio. Vérifiez que le backend est lancé."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Écouter l'aperçu" })
    ).toBeEnabled();

    // Nouvelle tentative : l'erreur disparaît et un nouvel audio est lancé
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });
    expect(MockAudio.instances[0].pause).toHaveBeenCalledTimes(1);
    expect(MockAudio.instances).toHaveLength(2);
    expect(
      screen.queryByText(/Impossible de charger/i)
    ).not.toBeInTheDocument();
  });

  it("met à jour le volume et la vitesse en direct sur l'audio en cours de lecture", async () => {
    const props = creerProps({ volume: 80, vitesse: 1.0 });
    const { rerender } = render(<ParametresAudio {...props} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });
    const audio = MockAudio.instances[0];

    rerender(<ParametresAudio {...props} volume={35} vitesse={1.75} />);

    expect(audio.volume).toBe(0.35);
    expect(audio.playbackRate).toBe(1.75);
    expect(MockAudio.instances).toHaveLength(1);
  });

  it("interrompt la lecture, annule le silence et efface l'erreur lors d'un changement de voix", async () => {
    vi.useFakeTimers();
    const props = creerProps({ silence: 3 });
    render(<ParametresAudio {...props} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });
    const audio = MockAudio.instances[0];

    // Passage en phase de silence
    act(() => {
      audio.onended?.();
    });
    expect(screen.getByText("Silence (3 sec)...")).toBeInTheDocument();

    // Changement de voix pendant le silence
    fireEvent.change(screen.getByLabelText("Type de voix"), {
      target: { value: "onyx" },
    });

    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(props.setVoix).toHaveBeenCalledWith("onyx");

    // Même après 5 s, la piste traduction ne se déclenche jamais
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(MockAudio.instances).toHaveLength(1);
  });

  it("met l'audio en pause et annule le timer au démontage du composant", async () => {
    vi.useFakeTimers();
    const { unmount } = render(<ParametresAudio {...creerProps({ silence: 3 })} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Écouter l'aperçu" }));
    });
    const audio = MockAudio.instances[0];
    act(() => {
      audio.onended?.();
    });

    unmount();
    expect(audio.pause).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(MockAudio.instances).toHaveLength(1);
  });

  it("se démonte proprement sans erreur lorsqu'aucun aperçu n'a jamais été lancé", () => {
    const { unmount } = render(<ParametresAudio {...creerProps()} />);
    expect(() => unmount()).not.toThrow();
  });
});