import { describe, expect, it } from "vitest";
import {
  compareWrittenAnswer,
  extractAcceptedAnswers,
  normalizeAnswer,
} from "@/src/features/player/utils/writtenAnswer";

describe("writtenAnswer utils", () => {
  it("normalise les espaces, la casse et les accents latins sans toucher aux dakuten japonais", () => {
    expect(normalizeAnswer("  L'Éléphant   Bleu  ")).toBe("l'elephant bleu");
    expect(normalizeAnswer("がっこう")).toBe("がっこう");
    expect(normalizeAnswer("がっこう")).not.toBe(normalizeAnswer("かっこう"));
  });

  it("extrait les variantes acceptées pour les mots avec furigana (latins ou japonais)", () => {
    expect(extractAcceptedAnswers("猫(ねこ)")).toEqual(["猫(ねこ)", "猫", "ねこ"]);
    expect(extractAcceptedAnswers("駅（えき）")).toEqual(["駅（えき）", "駅", "えき"]);
    expect(extractAcceptedAnswers("Éléphant")).toEqual(["elephant"]);
    expect(extractAcceptedAnswers("   ")).toEqual([]);
  });

  it("compare correctement les réponses écrites", () => {
    expect(compareWrittenAnswer("elephant", "Éléphant")).toBe(true);
    expect(compareWrittenAnswer("  CHAT  ", "chat")).toBe(true);
    expect(compareWrittenAnswer("ねこ", "猫(ねこ)")).toBe(true);
    expect(compareWrittenAnswer("猫", "猫(ねこ)")).toBe(true);
    expect(compareWrittenAnswer("", "chat")).toBe(false);
    expect(compareWrittenAnswer("   ", "chat")).toBe(false);
    expect(compareWrittenAnswer("chien", "chat")).toBe(false);
    expect(compareWrittenAnswer("か", "が")).toBe(false);
  });
});