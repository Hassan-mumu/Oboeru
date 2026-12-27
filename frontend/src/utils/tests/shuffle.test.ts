import { afterEach, describe, expect, it, vi } from "vitest";
import { shuffleArray } from "@/src/utils/shuffle";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("shuffleArray (US-406)", () => {
  it("retourne une nouvelle copie sans jamais muter le tableau d'origine", () => {
    const original = ["Neko", "Inu", "Tori", "Sakana"];
    const snapshot = [...original];

    const result = shuffleArray(original);

    expect(result).not.toBe(original);
    expect(original).toEqual(snapshot);
  });

  it("conserve exactement les mêmes éléments sans perte ni doublon", () => {
    const original = [1, 2, 3, 4, 5, 6, 7, 8];

    const result = shuffleArray(original);

    expect(result).toHaveLength(original.length);
    expect([...result].sort((a, b) => a - b)).toEqual(original);
  });

  it("applique Fisher-Yates de façon déterministe quand Math.random est contrôlé", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    // ["A", "B", "C", "D"] avec j=0 à chaque itération :
    // i=3 -> ["D", "B", "C", "A"]
    // i=2 -> ["C", "B", "D", "A"]
    // i=1 -> ["B", "C", "D", "A"]
    expect(shuffleArray(["A", "B", "C", "D"])).toEqual(["B", "C", "D", "A"]);
  });

  it("gère proprement les tableaux vides et à un seul élément", () => {
    const empty: string[] = [];
    const single = ["Unique"];

    const shuffledEmpty = shuffleArray(empty);
    const shuffledSingle = shuffleArray(single);

    expect(shuffledEmpty).toEqual([]);
    expect(shuffledEmpty).not.toBe(empty);
    expect(shuffledSingle).toEqual(["Unique"]);
    expect(shuffledSingle).not.toBe(single);
  });
});