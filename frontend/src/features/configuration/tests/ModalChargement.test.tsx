import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ModalChargement from "@/src/features/configuration/components/ModalChargement";

describe("ModalChargement", () => {
  it("ne rend rien dans le DOM lorsque isOpen est false (même avec 100% ou erreur)", () => {
    const { container } = render(
      <ModalChargement
        isOpen={false}
        pourcentage={100}
        message="Terminé"
        erreur="Une erreur"
        mode="statique"
        onFermer={vi.fn()}
      />
    );

    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("affiche la progression, le message et aucun bouton d'action tant que la génération est en cours", () => {
    const { container } = render(
      <ModalChargement
        isOpen={true}
        pourcentage={45}
        message="Synthèse du mot 3/6..."
        erreur={null}
        mode={undefined}
        onFermer={vi.fn()}
      />
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("Création de votre leçon...")).toBeInTheDocument();
    expect(screen.getByText("Synthèse du mot 3/6...")).toBeInTheDocument();
    expect(screen.getByText("Génération en cours...")).toBeInTheDocument();
    expect(screen.getByText("45%")).toBeInTheDocument();
    expect(container.querySelector('[style*="width: 45%"]')).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("n'affiche pas de sous-titre vide si message est vide pendant le chargement", () => {
    render(
      <ModalChargement
        isOpen={true}
        pourcentage={0}
        message=""
        erreur={null}
        mode={undefined}
        onFermer={vi.fn()}
      />
    );

    expect(screen.getByText("Création de votre leçon...")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("affiche l'état de succès en mode statique et appelle onFermer au clic sur le bouton", async () => {
    const user = userEvent.setup();
    const onFermer = vi.fn();

    render(
      <ModalChargement
        isOpen={true}
        pourcentage={100}
        message="Mixage terminé"
        erreur={null}
        mode="statique"
        onFermer={onFermer}
      />
    );

    expect(screen.getByText("Votre leçon est prête !")).toBeInTheDocument();
    expect(
      screen.getByText("Le téléchargement de votre fichier MP3 a démarré.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Génération en cours...")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retour à l'accueil" }));
    expect(onFermer).toHaveBeenCalledTimes(1);
  });

  it("affiche l'état de succès en mode dynamique avec son titre et sous-titre dédiés", async () => {
    const user = userEvent.setup();
    const onFermer = vi.fn();

    render(
      <ModalChargement
        isOpen={true}
        pourcentage={100}
        message="Enregistré"
        erreur={null}
        mode="dynamique"
        onFermer={onFermer}
      />
    );

    expect(screen.getByText("Leçon enregistrée !")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Votre collection audio a été enregistrée dans votre espace personnel."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText("Votre leçon est prête !")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retour à l'accueil" }));
    expect(onFermer).toHaveBeenCalledTimes(1);
  });

  it("retombe sur le message fourni en sous-titre de succès si mode est null", () => {
    render(
      <ModalChargement
        isOpen={true}
        pourcentage={100}
        message="Traitement terminé avec succès."
        erreur={null}
        mode={undefined}
        onFermer={vi.fn()}
      />
    );

    expect(screen.getByText("Votre leçon est prête !")).toBeInTheDocument();
    expect(screen.getByText("Traitement terminé avec succès.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retour à l'accueil" })).toBeInTheDocument();
  });

  it("affiche l'état d'erreur, masque la progression et appelle onFermer via 'Fermer et réessayer'", async () => {
    const user = userEvent.setup();
    const onFermer = vi.fn();

    render(
      <ModalChargement
        isOpen={true}
        pourcentage={40}
        message="Erreur serveur"
        erreur="Quota OpenAI dépassé"
        mode={undefined}
        onFermer={onFermer}
      />
    );

    expect(screen.getByText("Oups ! Un problème est survenu")).toBeInTheDocument();
    expect(screen.getByText("Quota OpenAI dépassé")).toBeInTheDocument();
    expect(screen.queryByText("Génération en cours...")).not.toBeInTheDocument();
    expect(screen.queryByText("Retour à l'accueil")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Fermer et réessayer" }));
    expect(onFermer).toHaveBeenCalledTimes(1);
  });

  it("donne la priorité à l'état d'erreur si pourcentage vaut 100 mais qu'une erreur est présente", () => {
    render(
      <ModalChargement
        isOpen={true}
        pourcentage={100}
        message="Échec final"
        erreur="Impossible de sauvegarder la leçon."
        mode="dynamique"
        onFermer={vi.fn()}
      />
    );

    expect(screen.getByText("Oups ! Un problème est survenu")).toBeInTheDocument();
    expect(screen.getByText("Impossible de sauvegarder la leçon.")).toBeInTheDocument();
    expect(screen.queryByText("Leçon enregistrée !")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fermer et réessayer" })).toBeInTheDocument();
  });
});