import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {CountdownTimer} from "@/src/features/player/components/CountdownTimer";

// Doit correspondre à la géométrie du SVG : RADIUS = (84 - 6) / 2 = 39
const EXPECTED_CIRCUMFERENCE = 2 * Math.PI * 39;

describe("CountdownTimer (US-402)", () => {
  it("affiche un anneau plein et les secondes arrondies à l'entier supérieur au départ", () => {
    const { container } = render(
      <CountdownTimer remainingMs={3000} totalMs={3000} isPlaying={true} />
    );

    const timer = screen.getByRole("timer", {
      name: "Temps restant : 3 secondes",
    });
    expect(timer).toHaveAttribute("aria-live", "off");
    expect(screen.getByText("3")).toBeInTheDocument();

    const circles = container.querySelectorAll("circle");
    expect(circles).toHaveLength(2);

    const progressCircle = circles[1];
    expect(Number(progressCircle.getAttribute("stroke-dashoffset"))).toBeCloseTo(
      0,
      2
    );
    expect(progressCircle).toHaveClass("stroke-[#2A5B45]");
  });

  it("vide l'anneau proportionnellement et arrondit à l'entier supérieur (Math.ceil)", () => {
    // 1500 ms sur 3000 ms = 50 % écoulé -> Math.ceil(1.5) = 2 secondes affichées
    const { container } = render(
      <CountdownTimer remainingMs={1500} totalMs={3000} isPlaying={true} />
    );

    expect(
      screen.getByRole("timer", { name: "Temps restant : 2 secondes" })
    ).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();

    const progressCircle = container.querySelectorAll("circle")[1];
    expect(Number(progressCircle.getAttribute("stroke-dashoffset"))).toBeCloseTo(
      EXPECTED_CIRCUMFERENCE * 0.5,
      2
    );
  });

  it("accorde 'seconde' au singulier sous 1 seconde restante", () => {
    render(
      <CountdownTimer remainingMs={250} totalMs={3000} isPlaying={true} />
    );

    expect(
      screen.getByRole("timer", { name: "Temps restant : 1 seconde" })
    ).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("applique le style atténué et indique la pause dans l'aria-label quand isPlaying est false", () => {
    const { container } = render(
      <CountdownTimer remainingMs={1800} totalMs={3000} isPlaying={false} />
    );

    expect(
      screen.getByRole("timer", {
        name: "Temps restant : 2 secondes (en pause)",
      })
    ).toBeInTheDocument();

    const progressCircle = container.querySelectorAll("circle")[1];
    expect(progressCircle).toHaveClass("stroke-slate-400");
    expect(screen.getByText("2")).toHaveClass("text-slate-400");
  });

  it("gère proprement les cas limites (totalMs = 0 et remainingMs négatif) sans NaN", () => {
    const { container, rerender } = render(
      <CountdownTimer remainingMs={0} totalMs={0} isPlaying={true} />
    );

    expect(
      screen.getByRole("timer", { name: "Temps restant : 0 seconde" })
    ).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();

    let progressCircle = container.querySelectorAll("circle")[1];
    expect(Number(progressCircle.getAttribute("stroke-dashoffset"))).toBeCloseTo(
      EXPECTED_CIRCUMFERENCE,
      2
    );

    rerender(
      <CountdownTimer remainingMs={-500} totalMs={3000} isPlaying={true} />
    );
    expect(screen.getByText("0")).toBeInTheDocument();

    progressCircle = container.querySelectorAll("circle")[1];
    expect(Number(progressCircle.getAttribute("stroke-dashoffset"))).toBeCloseTo(
      EXPECTED_CIRCUMFERENCE,
      2
    );
  });
});