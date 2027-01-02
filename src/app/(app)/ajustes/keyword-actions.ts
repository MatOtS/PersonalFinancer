"use server";

import { revalidatePath } from "next/cache";
import { createKeyword, KEYWORD_GONE, listKeywords } from "@/data/keywords";
import { listMovements, patchMovements } from "@/data/movements";
import {
  proposeForKeyword,
  validateKeyword,
  type Proposal,
} from "@/domain/categorize";

// What a new word would change in the movements already saved (work item 014).
export type KeywordProposal = {
  keywordId: string;
  keyword: string;
  proposals: Proposal[];
  overwriteCount: number;
};

export type KeywordFormState = {
  values: { keyword: string; categoryId: string; subcategoryId: string };
  errors: { keyword?: string; category?: string };
  message: string | null;
  saved: boolean;
  // Null when no saved movement would change.
  proposed: KeywordProposal | null;
};

export type ApplyKeywordResult =
  { ok: true; changed: number } | { ok: false; error: string };

const text = (value: FormDataEntryValue | null) =>
  typeof value === "string" ? value : "";

// Every date a movement can have, to read all of them.
const EVERY_DATE = { from: "0001-01-01", to: "9999-12-31" };

export async function addKeywordAction(
  _previousState: KeywordFormState,
  formData: FormData,
): Promise<KeywordFormState> {
  const values = {
    keyword: text(formData.get("keyword")),
    categoryId: text(formData.get("categoryId")),
    subcategoryId: text(formData.get("subcategoryId")),
  };
  const check = validateKeyword(values.keyword, values.categoryId);
  if ("errors" in check) {
    return {
      values,
      errors: check.errors,
      message: null,
      saved: false,
      proposed: null,
    };
  }

  const subcategoryId = values.subcategoryId.trim() || null;
  const result = await createKeyword(
    check.keyword,
    check.categoryId,
    subcategoryId,
  );
  if (!result.ok) {
    return {
      values,
      errors: {},
      message: result.error,
      saved: false,
      proposed: null,
    };
  }
  revalidatePath("/ajustes");
  revalidatePath("/importar");

  // The word is saved already: the movements it would change are only proposed.
  const [keywords, movements] = await Promise.all([
    listKeywords(),
    listMovements(EVERY_DATE),
  ]);
  const older = keywords.filter((item) => item.id !== result.keyword.id);
  const { proposals, overwriteCount } = proposeForKeyword(
    result.keyword,
    older,
    movements,
  );
  return {
    values: {
      keyword: "",
      categoryId: values.categoryId,
      subcategoryId: values.subcategoryId,
    },
    errors: {},
    message: null,
    saved: true,
    proposed:
      proposals.length === 0
        ? null
        : {
            keywordId: result.keyword.id,
            keyword: result.keyword.keyword,
            proposals,
            overwriteCount,
          },
  };
}

// Writes the category and subcategory of the word in the movements the user
// left selected, and only in those.
export async function applyKeywordAction(
  keywordId: string,
  movementIds: string[],
): Promise<ApplyKeywordResult> {
  const word = (await listKeywords()).find((item) => item.id === keywordId);
  if (!word) return { ok: false, error: KEYWORD_GONE };

  const result = await patchMovements(movementIds, {
    categoryId: word.categoryId,
    subcategoryId: word.subcategoryId,
  });
  if (!result.ok) return result;
  revalidatePath("/");
  return { ok: true, changed: movementIds.length };
}
