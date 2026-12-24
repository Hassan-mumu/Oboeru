import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { assignerTagsLecon, creerTag, supprimerTag } from "@/src/api/tags";
import { TagManagerModal } from "@/src/features/medias/components/TagManagerModal";
import { LeconResume } from "@/src/types/lecons";
import { Tag } from "@/src/types/tags";

vi.mock("@/src/api/tags", () => ({
  creerTag: vi.fn(),
  supprimerTag: vi.fn(),
  assignerTagsLecon: vi.fn(),
}));

const TAG_OK: Tag = { tag_id: "t-1", nom: "OK", couleur: "#be185d" };
const TAG_TEST: Tag = { tag_id: "t-2", nom: "test", couleur: "#1d4ed8" };

const MOCK_LECON: LeconResume = {
  lecon_id: "l-1",
  titre: "Vocab_test",
  format_export: "mp3",
  source_import: "excel",
  nb_ecoutes: 0,
  nb_mots: 14,
  date_creation: "2026-12-21T10:00:00Z",
  tags: [TAG_OK],
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TagManagerModal", () => {
  it("permet de cocher un tag supplémentaire et d'enregistrer l'assignation", async () => {
    const onClose = vi.fn();
    const onTagsSaved = vi.fn();
    vi.mocked(assignerTagsLecon).mockResolvedValue([TAG_OK, TAG_TEST]);

    render(
      <TagManagerModal
        lecon={MOCK_LECON}
        tagsDisponibles={[TAG_OK, TAG_TEST]}
        onClose={onClose}
        onTagsSaved={onTagsSaved}
        onTagCreated={vi.fn()}
        onTagDeleted={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText("test"));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(assignerTagsLecon).toHaveBeenCalledWith("l-1", ["t-1", "t-2"]);
      expect(onTagsSaved).toHaveBeenCalledWith("l-1", [TAG_OK, TAG_TEST]);
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("crée un nouveau tag et affiche l'erreur en cas d'échec API", async () => {
    const onTagCreated = vi.fn();
    const nouveauTag: Tag = {
      tag_id: "t-3",
      nom: "JLPT N5",
      couleur: "#2a5b45",
    };
    vi.mocked(creerTag).mockResolvedValueOnce(nouveauTag);

    render(
      <TagManagerModal
        lecon={MOCK_LECON}
        tagsDisponibles={[TAG_OK]}
        onClose={vi.fn()}
        onTagsSaved={vi.fn()}
        onTagCreated={onTagCreated}
        onTagDeleted={vi.fn()}
      />
    );

    const input = screen.getByLabelText("Nom du nouveau tag");
    fireEvent.change(input, { target: { value: "JLPT N5" } });
    fireEvent.click(screen.getByRole("button", { name: /Créer/i }));

    await waitFor(() => {
      expect(creerTag).toHaveBeenCalledWith({
        nom: "JLPT N5",
        couleur: "#2a5b45",
      });
      expect(onTagCreated).toHaveBeenCalledWith(nouveauTag);
    });

    // Cas d'erreur (doublon)
    vi.mocked(creerTag).mockRejectedValueOnce(
      new Error("Un tag portant ce nom existe déjà.")
    );
    fireEvent.change(input, { target: { value: "OK" } });
    fireEvent.click(screen.getByRole("button", { name: /Créer/i }));

    expect(
      await screen.findByText("Un tag portant ce nom existe déjà.")
    ).toBeTruthy();
  });

  it("demande une double confirmation avant de supprimer un tag", async () => {
    const onTagDeleted = vi.fn();
    vi.mocked(supprimerTag).mockResolvedValue(undefined);

    render(
      <TagManagerModal
        lecon={MOCK_LECON}
        tagsDisponibles={[TAG_OK, TAG_TEST]}
        onClose={vi.fn()}
        onTagsSaved={vi.fn()}
        onTagCreated={vi.fn()}
        onTagDeleted={onTagDeleted}
      />
    );

    // 1er clic : affiche la confirmation sans appeler l'API
    fireEvent.click(screen.getByRole("button", { name: "Supprimer le tag OK" }));
    expect(
      screen.getByText(/Supprimer « OK » de toutes les leçons/i)
    ).toBeTruthy();
    expect(supprimerTag).not.toHaveBeenCalled();

    // 2e clic sur "Supprimer" : déclenche réellement la suppression
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));

    await waitFor(() => {
      expect(supprimerTag).toHaveBeenCalledWith("t-1");
      expect(onTagDeleted).toHaveBeenCalledWith("t-1");
    });
  });
});