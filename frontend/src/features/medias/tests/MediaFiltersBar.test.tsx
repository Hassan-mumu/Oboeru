import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MediaFiltersBar } from "@/src/features/medias/components/MediaFiltersBar";

afterEach(() => {
  cleanup();
});

describe("MediaFiltersBar", () => {
  it("affiche les contrôles avec leurs valeurs initiales et masque le bouton d'effacement quand la recherche est vide", () => {
    render(
      <MediaFiltersBar
        search=""
        onSearchChange={vi.fn()}
        sort="date_desc"
        onSortChange={vi.fn()}
        formatExport=""
        onFormatChange={vi.fn()}
        tags={[]}
        selectedTagId=""
        onTagChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText("Rechercher un projet")).toBeTruthy();
    expect(screen.getByLabelText("Trier les projets")).toBeTruthy();
    expect(screen.getByLabelText("Filtrer par format")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Effacer la recherche" })
    ).toBeNull();
  });

  it("remonte les changements de recherche, de tri et de format aux callbacks", () => {
    const onSearchChange = vi.fn();
    const onSortChange = vi.fn();
    const onFormatChange = vi.fn();

    render(
      <MediaFiltersBar
        search=""
        onSearchChange={onSearchChange}
        sort="date_desc"
        onSortChange={onSortChange}
        formatExport=""
        onFormatChange={onFormatChange}
        tags={[]}
        selectedTagId=""
        onTagChange={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText("Rechercher un projet"), {
      target: { value: "japon" },
    });
    expect(onSearchChange).toHaveBeenCalledWith("japon");

    fireEvent.change(screen.getByLabelText("Trier les projets"), {
      target: { value: "titre_asc" },
    });
    expect(onSortChange).toHaveBeenCalledWith("titre_asc");

    fireEvent.change(screen.getByLabelText("Filtrer par format"), {
      target: { value: "mp3" },
    });
    expect(onFormatChange).toHaveBeenCalledWith("mp3");
  });

  it("affiche le bouton d'effacement quand une recherche est saisie et la vide au clic", () => {
    const onSearchChange = vi.fn();

    render(
      <MediaFiltersBar
        search="vocab"
        onSearchChange={onSearchChange}
        sort="date_desc"
        onSortChange={vi.fn()}
        formatExport=""
        onFormatChange={vi.fn()}
        tags={[]}
        selectedTagId=""
        onTagChange={vi.fn()}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Effacer la recherche" })
    );
    expect(onSearchChange).toHaveBeenCalledWith("");
  });

  it("affiche les tags disponibles et remonte le changement de filtre par tag", () => {
    const onTagChange = vi.fn();

    render(
      <MediaFiltersBar
        search=""
        onSearchChange={vi.fn()}
        sort="date_desc"
        onSortChange={vi.fn()}
        formatExport=""
        onFormatChange={vi.fn()}
        tags={[{ tag_id: "t-1", nom: "JLPT N5", couleur: "#2a5b45" }]}
        selectedTagId=""
        onTagChange={onTagChange}
      />
    );

    fireEvent.change(screen.getByLabelText("Filtrer par tag"), {
      target: { value: "t-1" },
    });
    expect(onTagChange).toHaveBeenCalledWith("t-1");
  });
});