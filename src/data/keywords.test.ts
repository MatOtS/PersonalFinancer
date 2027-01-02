import { describe, expect, it } from "vitest";
import { CATEGORY_GONE } from "./categories";
import { clientWith, json, recording } from "./fake-client";
import {
  createKeywordWithClient,
  DUPLICATE_KEYWORD,
  KEYWORD_TARGET_GONE,
  listKeywordsWithClient,
} from "./keywords";

const error = (code: string) =>
  json(409, { code, message: "boom", details: null, hint: null });

describe("The words of the user", () => {
  it("are listed in the order they were added", async () => {
    const { fetchImpl, requests } = recording(() =>
      json(200, [
        {
          id: "1",
          keyword: "mercadona",
          category_id: "c1",
          subcategory_id: null,
        },
        {
          id: "2",
          keyword: "carrefour",
          category_id: "c1",
          subcategory_id: "s1",
        },
      ]),
    );
    expect(await listKeywordsWithClient(clientWith(fetchImpl))).toEqual([
      { id: "1", keyword: "mercadona", categoryId: "c1", subcategoryId: null },
      { id: "2", keyword: "carrefour", categoryId: "c1", subcategoryId: "s1" },
    ]);
    expect(requests[0]?.query).toContain("order=created_at");
  });

  it("are saved with their key, which ignores capitals and accents", async () => {
    const { fetchImpl, requests } = recording(() =>
      json(201, {
        id: "k1",
        keyword: "Cafetería",
        category_id: "c1",
        subcategory_id: null,
      }),
    );
    await createKeywordWithClient(
      clientWith(fetchImpl),
      "Cafetería",
      "c1",
      null,
    );
    expect(requests[0]?.body).toEqual({
      keyword: "Cafetería",
      keyword_key: "cafeteria",
      category_id: "c1",
      subcategory_id: null,
    });
  });

  it("are saved with their subcategory and give back the saved word", async () => {
    const { fetchImpl, requests } = recording(() =>
      json(201, {
        id: "k2",
        keyword: "Carrefour",
        category_id: "c1",
        subcategory_id: "s1",
      }),
    );
    const result = await createKeywordWithClient(
      clientWith(fetchImpl),
      "Carrefour",
      "c1",
      "s1",
    );
    expect(requests[0]?.body).toMatchObject({ subcategory_id: "s1" });
    expect(result).toEqual({
      ok: true,
      keyword: {
        id: "k2",
        keyword: "Carrefour",
        categoryId: "c1",
        subcategoryId: "s1",
      },
    });
  });

  it("say when the word exists or the category is gone", async () => {
    expect(
      await createKeywordWithClient(
        clientWith(recording(() => error("23505")).fetchImpl),
        "x",
        "c1",
        null,
      ),
    ).toEqual({ ok: false, error: DUPLICATE_KEYWORD });
    expect(
      await createKeywordWithClient(
        clientWith(recording(() => error("23503")).fetchImpl),
        "x",
        "c1",
        null,
      ),
    ).toEqual({ ok: false, error: CATEGORY_GONE });
  });

  it("say the category or the subcategory is gone when the word has a subcategory", async () => {
    expect(
      await createKeywordWithClient(
        clientWith(recording(() => error("23503")).fetchImpl),
        "x",
        "c1",
        "s1",
      ),
    ).toEqual({ ok: false, error: KEYWORD_TARGET_GONE });
    expect(KEYWORD_TARGET_GONE).toBe(
      "Esta categoría o subcategoría ya no existe",
    );
  });
});
