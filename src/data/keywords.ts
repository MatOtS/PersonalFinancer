import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_GONE } from "./categories";
import { nameKey } from "@/domain/names";

type Client = SupabaseClient<Database>;

export type KeywordRecord = {
  id: string;
  keyword: string;
  categoryId: string;
  subcategoryId: string | null;
};
export type KeywordResult =
  { ok: true; keyword: KeywordRecord } | { ok: false; error: string };

export const DUPLICATE_KEYWORD = "Ya tienes esa palabra";
export const KEYWORD_GONE = "Esta palabra ya no existe";
// With a subcategory, error 23503 can mean the category, the subcategory or
// that the subcategory belongs to another category: the database does not say.
export const KEYWORD_TARGET_GONE = "Esta categoría o subcategoría ya no existe";

// Same layout as accounts.ts: the function with the client holds the logic and
// is what the tests call; the plain one creates the real client.

// In the order they were added: the first word that matches wins.
export async function listKeywordsWithClient(
  supabase: Client,
): Promise<KeywordRecord[]> {
  const { data, error } = await supabase
    .from("category_keywords")
    .select("id, keyword, category_id, subcategory_id")
    .order("created_at")
    .order("id");
  if (error) throw new Error(`Could not load the words, error: ${error}`);
  return data.map((row) => ({
    id: row.id,
    keyword: row.keyword,
    categoryId: row.category_id,
    subcategoryId: row.subcategory_id,
  }));
}

export async function createKeywordWithClient(
  supabase: Client,
  keyword: string,
  categoryId: string,
  subcategoryId: string | null,
): Promise<KeywordResult> {
  const { data, error } = await supabase
    .from("category_keywords")
    .insert({
      keyword,
      keyword_key: nameKey(keyword),
      category_id: categoryId,
      subcategory_id: subcategoryId,
    })
    .select("id, keyword, category_id, subcategory_id")
    .single();
  if (error?.code === "23505") return { ok: false, error: DUPLICATE_KEYWORD };
  if (error?.code === "23503") {
    return {
      ok: false,
      error: subcategoryId ? KEYWORD_TARGET_GONE : CATEGORY_GONE,
    };
  }
  if (error) throw new Error(`Could not save the word, error: ${error}`);
  return {
    ok: true,
    keyword: {
      id: data.id,
      keyword: data.keyword,
      categoryId: data.category_id,
      subcategoryId: data.subcategory_id,
    },
  };
}

export async function listKeywords(): Promise<KeywordRecord[]> {
  return listKeywordsWithClient(await createClient());
}

export async function createKeyword(
  keyword: string,
  categoryId: string,
  subcategoryId: string | null,
): Promise<KeywordResult> {
  return createKeywordWithClient(
    await createClient(),
    keyword,
    categoryId,
    subcategoryId,
  );
}
