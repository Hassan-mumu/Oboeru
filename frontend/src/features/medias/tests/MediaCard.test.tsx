import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MediaCard } from "@/src/features/medias/components/MediaCard";
import { LeconResume } from "@/src/types/lecons";

const BASE_LECON: LeconResume = {
  lecon_id: "123e4567-e89b-12d3-a456-426614174001",
  titre: "Vocab_test",
  format_export: "mp3",
  source_import: "excel",
  nb_ecoutes: 0,
  nb_mots: 14,
  date_creation: "2026-12-21T12:00:00Z",
};

afterEach(() => {
  cleanup();
});

describe("MediaCard", () => {
  it("affiche les informations d'une leçon audio avec le bon formatage et le singulier/pluriel", () => {
    render(<MediaCard lecon={BASE_LECON} />);

    expect(screen.getByText("Vocab_test")).toBeTruthy();
    expect(screen.getByText("MP3")).toBeTruthy();
    expect(screen.getByLabelText("Leçon audio")).toBeTruthy();
    expect(screen.getByText(/21 décembre 2026/i)).toBeTruthy();
    expect(screen.getByText(/14 mots \(excel\)/i)).toBeTruthy();
    expect(screen.getByText(/0 écoute/i)).toBeTruthy();

    const boutonReviser = screen.getByRole("button", { name: "Réviser" });
    expect((boutonReviser as HTMLButtonElement).disabled).toBe(true);
  });

  it("affiche l'icône vidéo pour un format mp4 ainsi que le singulier pour 1 mot et le pluriel pour plusieurs écoutes", () => {
    render(
      <MediaCard
        lecon={{
          ...BASE_LECON,
          titre: "Hiragana - Intro",
          format_export: "mp4",
          nb_mots: 1,
          nb_ecoutes: 5,
        }}
      />
    );

    expect(screen.getByText("Hiragana - Intro")).toBeTruthy();
    expect(screen.getByText("MP4")).toBeTruthy();
    expect(screen.getByLabelText("Leçon vidéo")).toBeTruthy();
    expect(screen.getByText(/1 mot \(excel\)/i)).toBeTruthy();
    expect(screen.getByText(/5 écoutes/i)).toBeTruthy();
  });
});