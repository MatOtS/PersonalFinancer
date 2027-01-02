import { describe, expect, it } from "vitest";
import {
  countSelectedOverwrites,
  matchCategory,
  proposeForKeyword,
  validateKeyword,
} from "./categorize";

const WORDS = [
  { keyword: "mercadona", categoryId: "food" },
  { keyword: "compra", categoryId: "shopping" },
];

describe("The category from the description", () => {
  it("is the one of the first word that the description contains, ignoring capitals", () => {
    expect(matchCategory("COMPRA MERCADONA 1234", WORDS)).toBe("food");
    expect(matchCategory("Compra en tienda", WORDS)).toBe("shopping");
  });

  it("with no word that matches, or no description, there is no category", () => {
    expect(matchCategory("Nómina", WORDS)).toBeNull();
    expect(matchCategory(null, WORDS)).toBeNull();
    expect(matchCategory("algo", [])).toBeNull();
  });
});

describe("A word of the user", () => {
  it("needs the word and a category, and is cleaned of spaces", () => {
    expect(validateKeyword("  Mercadona ", "c1")).toEqual({
      keyword: "Mercadona",
      categoryId: "c1",
    });
    expect(validateKeyword(" ", "")).toEqual({
      errors: {
        keyword: "Introduce una palabra",
        category: "Elige una categoría",
      },
    });
  });

  it("has a limit of 50 characters", () => {
    expect(validateKeyword("a".repeat(50), "c1")).toHaveProperty("keyword");
    expect(validateKeyword("a".repeat(51), "c1")).toHaveProperty(
      "errors.keyword",
    );
  });
});

// The movements a new word could categorize (work item 014).
const movement = (
  id: string,
  description: string | null,
  extra: Partial<{
    kind: "expense" | "income";
    categoryId: string | null;
    subcategoryId: string | null;
  }> = {},
) => ({
  id,
  description,
  date: "2026-12-01",
  amountCents: 1000,
  kind: "expense" as const,
  categoryId: null,
  subcategoryId: null,
  ...extra,
});

const NEW_WORD = {
  keyword: "carrefour",
  categoryId: "food",
  subcategoryId: "groceries",
};

describe("The movements that a new word proposes", () => {
  it("are the ones whose description contains it, ignoring capitals", () => {
    const result = proposeForKeyword(
      NEW_WORD,
      [],
      [
        movement("m1", "COMPRA CARREFOUR 1234"),
        movement("m2", "Nómina"),
        movement("m3", "carrefour express"),
      ],
    );
    expect(result.proposals.map((p) => p.id)).toEqual(["m1", "m3"]);
  });

  it("carry the category and the subcategory of the word", () => {
    const [proposal] = proposeForKeyword(
      NEW_WORD,
      [],
      [movement("m1", "Carrefour")],
    ).proposals;
    expect(proposal?.next).toEqual({
      categoryId: "food",
      subcategoryId: "groceries",
    });
  });

  it("include income as well as expenses", () => {
    const result = proposeForKeyword(
      NEW_WORD,
      [],
      [movement("m1", "Carrefour", { kind: "income" })],
    );
    expect(result.proposals.map((p) => p.id)).toEqual(["m1"]);
  });

  it("leave out a movement that an older word also matches", () => {
    const older = [{ keyword: "compra", categoryId: "shopping" }];
    const result = proposeForKeyword(NEW_WORD, older, [
      movement("m1", "COMPRA CARREFOUR"),
      movement("m2", "Carrefour"),
    ]);
    expect(result.proposals.map((p) => p.id)).toEqual(["m2"]);
  });

  it("leave out a movement with no description", () => {
    const result = proposeForKeyword(NEW_WORD, [], [movement("m1", null)]);
    expect(result.proposals).toEqual([]);
  });

  it("are none when nothing matches or the movement already has them", () => {
    const result = proposeForKeyword(
      NEW_WORD,
      [],
      [
        movement("m1", "Nómina"),
        movement("m2", "Carrefour", {
          categoryId: "food",
          subcategoryId: "groceries",
        }),
      ],
    );
    expect(result).toEqual({ proposals: [], overwriteCount: 0 });
  });

  it("count the ones that already have another category as overwrites", () => {
    const result = proposeForKeyword(
      NEW_WORD,
      [],
      [
        movement("m1", "Carrefour"),
        movement("m2", "Carrefour", { categoryId: "shopping" }),
        movement("m3", "Carrefour", {
          categoryId: "food",
          subcategoryId: "snacks",
        }),
      ],
    );
    expect(result.proposals.map((p) => p.overwrites)).toEqual([
      false,
      true,
      true,
    ]);
    expect(result.overwriteCount).toBe(2);
  });

  it("do not count as overwrite filling the subcategory of the same category", () => {
    const result = proposeForKeyword(
      NEW_WORD,
      [],
      [movement("m1", "Carrefour", { categoryId: "food" })],
    );
    expect(result.proposals.map((p) => p.id)).toEqual(["m1"]);
    expect(result.proposals[0]?.overwrites).toBe(false);
    expect(result.overwriteCount).toBe(0);
  });
});

describe("countSelectedOverwrites", () => {
  const result = proposeForKeyword(
    { keyword: "carrefour", categoryId: "food", subcategoryId: "groceries" },
    [],
    [
      movement("m1", "Carrefour"),
      movement("m2", "Carrefour", { categoryId: "shopping" }),
      movement("m3", "Carrefour", { categoryId: "leisure" }),
    ],
  );

  it("counts only the selected movements that already have another category", () => {
    expect(
      countSelectedOverwrites(result.proposals, new Set(["m1", "m2", "m3"])),
    ).toBe(2);
    expect(
      countSelectedOverwrites(result.proposals, new Set(["m1", "m3"])),
    ).toBe(1);
  });

  it("is zero when no selected movement would overwrite", () => {
    expect(countSelectedOverwrites(result.proposals, new Set(["m1"]))).toBe(0);
    expect(countSelectedOverwrites(result.proposals, new Set())).toBe(0);
  });
});
