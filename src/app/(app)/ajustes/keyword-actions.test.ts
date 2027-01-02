import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createKeyword, listKeywords } from "@/data/keywords";
import { listMovements, patchMovements } from "@/data/movements";
import {
  addKeywordAction,
  applyKeywordAction,
  type KeywordFormState,
} from "./keyword-actions";

// The data layer and Next's cache are replaced: only what the actions do
// themselves is tested (work item 014).
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/data/keywords", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/data/keywords")>()),
  createKeyword: vi.fn(),
  listKeywords: vi.fn(),
}));
vi.mock("@/data/movements", () => ({
  listMovements: vi.fn(),
  patchMovements: vi.fn(),
}));

const EMPTY: KeywordFormState = {
  values: { keyword: "", categoryId: "", subcategoryId: "" },
  errors: {},
  message: null,
  saved: false,
  proposed: null,
};

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

const NEW_WORD = {
  id: "k2",
  keyword: "Carrefour",
  categoryId: "c1",
  subcategoryId: "s1",
};

const movement = (id: string, description: string) => ({
  id,
  description,
  date: "2026-12-01",
  amountCents: 1000,
  kind: "expense" as const,
  accountId: "a1",
  categoryId: null,
  subcategoryId: null,
  workKind: "personal" as const,
  isFixed: false,
  clientId: null,
  source: "manual",
});

beforeEach(() => {
  vi.mocked(createKeyword).mockReset();
  vi.mocked(listKeywords).mockReset();
  vi.mocked(listMovements).mockReset();
  vi.mocked(patchMovements).mockReset();
  vi.mocked(revalidatePath).mockReset();
});

describe("addKeywordAction", () => {
  it("saves the word with its subcategory and proposes the movements that match", async () => {
    vi.mocked(createKeyword).mockResolvedValue({ ok: true, keyword: NEW_WORD });
    vi.mocked(listKeywords).mockResolvedValue([NEW_WORD]);
    vi.mocked(listMovements).mockResolvedValue([
      movement("m1", "COMPRA CARREFOUR"),
      movement("m2", "Nómina"),
    ]);
    const state = await addKeywordAction(
      EMPTY,
      form({ keyword: "Carrefour", categoryId: "c1", subcategoryId: "s1" }),
    );
    expect(createKeyword).toHaveBeenCalledWith("Carrefour", "c1", "s1");
    expect(revalidatePath).toHaveBeenCalledWith("/ajustes");
    expect(state.saved).toBe(true);
    expect(state.proposed?.keywordId).toBe("k2");
    expect(state.proposed?.proposals.map((p) => p.id)).toEqual(["m1"]);
  });

  it("saves a word without subcategory when the field is empty", async () => {
    vi.mocked(createKeyword).mockResolvedValue({
      ok: true,
      keyword: { ...NEW_WORD, subcategoryId: null },
    });
    vi.mocked(listKeywords).mockResolvedValue([]);
    vi.mocked(listMovements).mockResolvedValue([]);
    await addKeywordAction(
      EMPTY,
      form({ keyword: "Carrefour", categoryId: "c1", subcategoryId: "" }),
    );
    expect(createKeyword).toHaveBeenCalledWith("Carrefour", "c1", null);
  });

  it("leaves out a movement that an older word also matches", async () => {
    vi.mocked(createKeyword).mockResolvedValue({ ok: true, keyword: NEW_WORD });
    vi.mocked(listKeywords).mockResolvedValue([
      { id: "k1", keyword: "compra", categoryId: "c9", subcategoryId: null },
      NEW_WORD,
    ]);
    vi.mocked(listMovements).mockResolvedValue([
      movement("m1", "COMPRA CARREFOUR"),
      movement("m2", "Carrefour"),
    ]);
    const state = await addKeywordAction(
      EMPTY,
      form({ keyword: "Carrefour", categoryId: "c1", subcategoryId: "s1" }),
    );
    expect(state.proposed?.proposals.map((p) => p.id)).toEqual(["m2"]);
  });

  it("proposes nothing when no movement matches, but the word is saved", async () => {
    vi.mocked(createKeyword).mockResolvedValue({ ok: true, keyword: NEW_WORD });
    vi.mocked(listKeywords).mockResolvedValue([NEW_WORD]);
    vi.mocked(listMovements).mockResolvedValue([movement("m1", "Nómina")]);
    const state = await addKeywordAction(
      EMPTY,
      form({ keyword: "Carrefour", categoryId: "c1", subcategoryId: "s1" }),
    );
    expect(state.saved).toBe(true);
    expect(state.proposed).toBeNull();
  });

  it("reads no movements when the word is not saved", async () => {
    vi.mocked(createKeyword).mockResolvedValue({
      ok: false,
      error: "Ya tienes esa palabra",
    });
    const state = await addKeywordAction(
      EMPTY,
      form({ keyword: "Carrefour", categoryId: "c1", subcategoryId: "" }),
    );
    expect(state.saved).toBe(false);
    expect(state.message).toBe("Ya tienes esa palabra");
    expect(listMovements).not.toHaveBeenCalled();
  });
});

describe("applyKeywordAction", () => {
  it("writes the category and subcategory of the word only in the movements it receives", async () => {
    vi.mocked(listKeywords).mockResolvedValue([NEW_WORD]);
    vi.mocked(patchMovements).mockResolvedValue({ ok: true });
    const result = await applyKeywordAction("k2", ["m1", "m3"]);
    expect(patchMovements).toHaveBeenCalledWith(["m1", "m3"], {
      categoryId: "c1",
      subcategoryId: "s1",
    });
    expect(result).toEqual({ ok: true, changed: 2 });
  });

  it("changes nothing when the word no longer exists", async () => {
    vi.mocked(listKeywords).mockResolvedValue([]);
    const result = await applyKeywordAction("k2", ["m1"]);
    expect(result.ok).toBe(false);
    expect(patchMovements).not.toHaveBeenCalled();
  });
});
