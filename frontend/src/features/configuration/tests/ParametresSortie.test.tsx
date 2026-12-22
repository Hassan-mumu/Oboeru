import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ParametresSortie from "@/src/features/configuration/components/ParametresSortie";

describe("ParametresSortie", () => {
  it("coche la traduction détectée et désactive le sélecteur de langue quand utiliserTraduction est true", () => {
    render(
      <ParametresSortie
        utiliserTraduction={true}
        setUtiliserTraduction={vi.fn()}
        langueTraduction=""
        setLangueTraduction={vi.fn()}
      />
    );

    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.getByLabelText("Langue de traduction souhaitée :")).toBeDisabled();
  });

  it("décoche la traduction détectée et active le sélecteur de langue quand utiliserTraduction est false", () => {
    render(
      <ParametresSortie
        utiliserTraduction={false}
        setUtiliserTraduction={vi.fn()}
        langueTraduction="fr"
        setLangueTraduction={vi.fn()}
      />
    );

    const selectLangue = screen.getByLabelText("Langue de traduction souhaitée :");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(selectLangue).toBeEnabled();
    expect(selectLangue).toHaveValue("fr");
  });

  it("appelle setUtiliserTraduction(false) puis setUtiliserTraduction(true) selon l'état initial", async () => {
    const user = userEvent.setup();
    const setUtiliserTraduction = vi.fn();

    const { rerender } = render(
      <ParametresSortie
        utiliserTraduction={true}
        setUtiliserTraduction={setUtiliserTraduction}
        langueTraduction=""
        setLangueTraduction={vi.fn()}
      />
    );

    await user.click(screen.getByRole("checkbox"));
    expect(setUtiliserTraduction).toHaveBeenLastCalledWith(false);

    rerender(
      <ParametresSortie
        utiliserTraduction={false}
        setUtiliserTraduction={setUtiliserTraduction}
        langueTraduction=""
        setLangueTraduction={vi.fn()}
      />
    );

    await user.click(screen.getByRole("checkbox"));
    expect(setUtiliserTraduction).toHaveBeenLastCalledWith(true);
  });

  it("appelle setLangueTraduction lors du changement de langue quand le sélecteur est actif", async () => {
    const user = userEvent.setup();
    const setLangueTraduction = vi.fn();

    render(
      <ParametresSortie
        utiliserTraduction={false}
        setUtiliserTraduction={vi.fn()}
        langueTraduction=""
        setLangueTraduction={setLangueTraduction}
      />
    );

    const selectLangue = screen.getByLabelText("Langue de traduction souhaitée :");

    await user.selectOptions(selectLangue, "fr");
    expect(setLangueTraduction).toHaveBeenLastCalledWith("fr");

    await user.selectOptions(selectLangue, "en");
    expect(setLangueTraduction).toHaveBeenLastCalledWith("en");

    await user.selectOptions(selectLangue, "");
    expect(setLangueTraduction).toHaveBeenLastCalledWith("");
  });

  it("sélectionne Audio (MP3) par défaut et garde Vidéo (MP4) désactivé", () => {
    render(
      <ParametresSortie
        utiliserTraduction={true}
        setUtiliserTraduction={vi.fn()}
        langueTraduction=""
        setLangueTraduction={vi.fn()}
      />
    );

    const mp3Radio = screen.getByRole("radio", { name: "Audio (MP3)" });
    const mp4Radio = screen.getByRole("radio", { name: "Vidéo (MP4)" });

    expect(mp3Radio).toBeChecked();
    expect(mp3Radio).toBeEnabled();
    expect(mp4Radio).not.toBeChecked();
    expect(mp4Radio).toBeDisabled();
  });

  it("empêche la sélection de Vidéo (MP4) au clic (MP3 reste cochée)", async () => {
    const user = userEvent.setup();
    render(
      <ParametresSortie
        utiliserTraduction={true}
        setUtiliserTraduction={vi.fn()}
        langueTraduction=""
        setLangueTraduction={vi.fn()}
      />
    );

    const mp3Radio = screen.getByRole("radio", { name: "Audio (MP3)" });
    const mp4Radio = screen.getByRole("radio", { name: "Vidéo (MP4)" });

    await user.click(mp4Radio);

    expect(mp4Radio).not.toBeChecked();
    expect(mp3Radio).toBeChecked();
  });
});