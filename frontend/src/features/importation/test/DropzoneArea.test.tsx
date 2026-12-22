import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DropzoneArea from "@/src/features/importation/components/DropzoneArea";

function creerFichier(nom: string, type: string, taille?: number): File {
  const file = new File(["contenu-test"], nom, { type });
  if (taille !== undefined) {
    Object.defineProperty(file, "size", { value: taille });
  }
  return file;
}

function creerDataTransfer(files: File[]) {
  return {
    files,
    items: files.map((file) => ({
      kind: "file",
      type: file.type,
      getAsFile: () => file,
    })),
    types: ["Files"],
  };
}

describe("DropzoneArea", () => {
  it("affiche les instructions de dépôt sans message d'erreur au rendu initial", () => {
    render(<DropzoneArea onFileUpload={vi.fn()} />);

    expect(
      screen.getByText("Glissez-déposez votre fichier Excel, CSV ou Texte ici")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ou cliquez pour sélectionner (Excel, CSV, Texte — max. 5 Mo)")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Format non supporté ou fichier trop lourd.")
    ).not.toBeInTheDocument();
  });

  it.each([
    [
      "vocabulaire.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ],
    ["vocabulaire.xls", "application/vnd.ms-excel"],
    ["vocabulaire.csv", "text/csv"],
    ["vocabulaire.txt", "text/plain"],
  ])(
    "accepte le format autorisé %s et appelle onFileUpload sans déclencher onError",
    async (nom, mimeType) => {
      const onFileUpload = vi.fn();
      const onError = vi.fn();
      const { container } = render(
        <DropzoneArea onFileUpload={onFileUpload} onError={onError} />
      );

      const fichier = creerFichier(nom, mimeType, 1024);
      const dropzone = container.firstChild as HTMLElement;

      fireEvent.drop(dropzone, { dataTransfer: creerDataTransfer([fichier]) });

      await waitFor(() => {
        expect(onFileUpload).toHaveBeenCalledTimes(1);
      });
      expect(onFileUpload).toHaveBeenCalledWith(fichier);
      expect(onError).not.toHaveBeenCalled();
    }
  );

  it("accepte un fichier dont la taille est exactement à la limite de 5 Mo", async () => {
    const onFileUpload = vi.fn();
    const onError = vi.fn();
    const { container } = render(
      <DropzoneArea onFileUpload={onFileUpload} onError={onError} />
    );

    const fichierLimite = creerFichier("limite.csv", "text/csv", 5 * 1024 * 1024);
    fireEvent.drop(container.firstChild as HTMLElement, {
      dataTransfer: creerDataTransfer([fichierLimite]),
    });

    await waitFor(() => {
      expect(onFileUpload).toHaveBeenCalledWith(fichierLimite);
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it("rejette un fichier dépassant 5 Mo (5 Mo + 1 octet) avec le message de taille", async () => {
    const onFileUpload = vi.fn();
    const onError = vi.fn();
    const { container } = render(
      <DropzoneArea onFileUpload={onFileUpload} onError={onError} />
    );

    const grosFichier = creerFichier(
      "trop-lourd.csv",
      "text/csv",
      5 * 1024 * 1024 + 1
    );
    fireEvent.drop(container.firstChild as HTMLElement, {
      dataTransfer: creerDataTransfer([grosFichier]),
    });

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        "Le fichier est trop volumineux. La taille maximale acceptée est de 5 Mo."
      );
    });
    expect(onFileUpload).not.toHaveBeenCalled();
  });

  it("rejette un format non supporté (ex: PDF) avec le message de format invalide", async () => {
    const onFileUpload = vi.fn();
    const onError = vi.fn();
    const { container } = render(
      <DropzoneArea onFileUpload={onFileUpload} onError={onError} />
    );

    const pdf = creerFichier("cours.pdf", "application/pdf", 2048);
    fireEvent.drop(container.firstChild as HTMLElement, {
      dataTransfer: creerDataTransfer([pdf]),
    });

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        "Format non supporté. Veuillez importer un fichier Excel (.xls, .xlsx) ou CSV/Texte."
      );
    });
    expect(onFileUpload).not.toHaveBeenCalled();
  });

  it("rejette le dépôt de plusieurs fichiers simultanés avec le message générique", async () => {
    const onFileUpload = vi.fn();
    const onError = vi.fn();
    const { container } = render(
      <DropzoneArea onFileUpload={onFileUpload} onError={onError} />
    );

    const f1 = creerFichier("un.csv", "text/csv", 512);
    const f2 = creerFichier("deux.csv", "text/csv", 512);
    fireEvent.drop(container.firstChild as HTMLElement, {
      dataTransfer: creerDataTransfer([f1, f2]),
    });

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith("Le fichier a été rejeté.");
    });
    expect(onFileUpload).not.toHaveBeenCalled();
  });

  it("ne plante pas si un fichier est rejeté sans callback onError fourni", async () => {
    const onFileUpload = vi.fn();
    const { container } = render(<DropzoneArea onFileUpload={onFileUpload} />);

    const pdf = creerFichier("cours.pdf", "application/pdf", 1024);
    fireEvent.drop(container.firstChild as HTMLElement, {
      dataTransfer: creerDataTransfer([pdf]),
    });

    await waitFor(() => {
      expect(onFileUpload).not.toHaveBeenCalled();
    });
  });

  it("affiche l'alerte visuelle pendant le survol d'un fichier invalide puis la retire au dragLeave", async () => {
    const { container } = render(<DropzoneArea onFileUpload={vi.fn()} />);
    const dropzone = container.firstChild as HTMLElement;
    const pdf = creerFichier("interdit.pdf", "application/pdf", 1024);
    const dataTransfer = creerDataTransfer([pdf]);

    fireEvent.dragEnter(dropzone, { dataTransfer });

    expect(
      await screen.findByText("Format non supporté ou fichier trop lourd.")
    ).toBeInTheDocument();

    fireEvent.dragLeave(dropzone, { dataTransfer });

    await waitFor(() => {
      expect(
        screen.queryByText("Format non supporté ou fichier trop lourd.")
      ).not.toBeInTheDocument();
    });
  });

  it("n'affiche pas l'alerte de rejet pendant le survol d'un fichier valide", async () => {
    const { container } = render(<DropzoneArea onFileUpload={vi.fn()} />);
    const dropzone = container.firstChild as HTMLElement;
    const csv = creerFichier("valide.csv", "text/csv", 1024);

    fireEvent.dragEnter(dropzone, { dataTransfer: creerDataTransfer([csv]) });

    await waitFor(() => {
      expect(
        screen.queryByText("Format non supporté ou fichier trop lourd.")
      ).not.toBeInTheDocument();
    });
  });
});