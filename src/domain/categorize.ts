// The category of a movement from its description (work item 005): the first
// word of the user that the description contains, ignoring capitals.

export type Keyword = {
  keyword: string;
  categoryId: string;
  subcategoryId?: string | null;
};

export function matchCategory(
  description: string | null,
  keywords: Keyword[],
): string | null {
  if (!description) return null;
  const text = description.toLowerCase();
  const match = keywords.find((item) =>
    text.includes(item.keyword.toLowerCase()),
  );
  return match?.categoryId ?? null;
}

// What a new word proposes for the movements already saved (work item 014).
export type MovementToCategorize = {
  id: string;
  description: string | null;
  date: string;
  amountCents: number;
  kind: "expense" | "income";
  categoryId: string | null;
  subcategoryId: string | null;
};

export type Proposal = MovementToCategorize & {
  next: { categoryId: string; subcategoryId: string | null };
  overwrites: boolean;
};

// A movement is overwritten when it already has another category, or the same
// category with another subcategory. Filling an empty subcategory is not.
function overwrites(
  movement: MovementToCategorize,
  next: Proposal["next"],
): boolean {
  if (movement.categoryId === null) return false;
  if (movement.categoryId !== next.categoryId) return true;
  return (
    movement.subcategoryId !== null &&
    movement.subcategoryId !== next.subcategoryId
  );
}

// The movements whose description contains the new word, any kind. A movement
// that an older word also matches is left out (the older word wins, as in the
// import), and so is one that already has the category and subcategory.
export function proposeForKeyword(
  keyword: Keyword,
  olderKeywords: Keyword[],
  movements: MovementToCategorize[],
): { proposals: Proposal[]; overwriteCount: number } {
  const next = {
    categoryId: keyword.categoryId,
    subcategoryId: keyword.subcategoryId ?? null,
  };
  const word = keyword.keyword.toLowerCase();
  const proposals: Proposal[] = [];
  for (const movement of movements) {
    if (!movement.description) continue;
    if (!movement.description.toLowerCase().includes(word)) continue;
    if (matchCategory(movement.description, olderKeywords) !== null) continue;
    if (
      movement.categoryId === next.categoryId &&
      movement.subcategoryId === next.subcategoryId
    ) {
      continue;
    }
    proposals.push({
      ...movement,
      next,
      overwrites: overwrites(movement, next),
    });
  }
  return {
    proposals,
    overwriteCount: proposals.filter((p) => p.overwrites).length,
  };
}

// How many of the selected proposals would overwrite a category the movement
// already has. The warning only counts what is still selected.
export function countSelectedOverwrites(
  proposals: Proposal[],
  selected: ReadonlySet<string>,
): number {
  return proposals.filter((p) => p.overwrites && selected.has(p.id)).length;
}

export const MAX_KEYWORD_LENGTH = 50;
export const EMPTY_KEYWORD = "Introduce una palabra";
export const MISSING_KEYWORD_CATEGORY = "Elige una categoría";

// The word is cleaned of the spaces around it, and its key (what makes two
// words the same) ignores capitals and accents.
export function validateKeyword(
  raw: string,
  categoryId: string,
):
  | { errors: { keyword?: string; category?: string } }
  | { keyword: string; categoryId: string } {
  const errors: { keyword?: string; category?: string } = {};
  const keyword = raw.trim();
  if (keyword === "") errors.keyword = EMPTY_KEYWORD;
  else if ([...keyword].length > MAX_KEYWORD_LENGTH) {
    errors.keyword = `La palabra es demasiado larga (máximo ${MAX_KEYWORD_LENGTH} caracteres)`;
  }
  if (categoryId.trim() === "") errors.category = MISSING_KEYWORD_CATEGORY;
  if (errors.keyword || errors.category) return { errors };
  return { keyword, categoryId: categoryId.trim() };
}
