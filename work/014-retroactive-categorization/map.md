# Map 014: Retroactive categorization

Spec: `work/014-retroactive-categorization/spec.md`

## Explored context
- Words live in `category_keywords` (`supabase/migrations/20261119140000_import.sql:24-39`): word, comparison key, `category_id`. No subcategory today. RLS is one `for all` policy and the isolation test is in `supabase/tests/database/billing-isolation.test.sql` (lines 45, 63, 88, 184).
- `matchCategory` (`src/domain/categorize.ts:9-19`) returns only a category id; the first word in creation order that the description contains wins. The import wizard calls it (`src/components/import/import-wizard.tsx:224`) and always writes `subcategoryId: null` (line 225).
- A word is saved by `addKeywordAction` (`src/app/(app)/ajustes/keyword-actions.ts:19-47`) which calls `createKeyword` (`src/data/keywords.ts:36-51`) and refreshes `/ajustes` and `/importar`. The form and the list are in `src/app/(app)/ajustes/keywords-section.tsx`.
- Writing a category and a subcategory in many movements already exists: `patchMovementsWithClient` (`src/data/movements.ts:244-274`) and `buildPatch` / `applyPatch` (`src/domain/bulk-edit.ts`). Reading every movement exists: `listMovementsWithClient` takes a date range and pages by itself (`readAll`, `src/data/movements.ts:143-161`).
- `movements` already enforces "a subcategory belongs to its category" with two composite foreign keys (`supabase/migrations/20261118120000_movements.sql:57-68`). Nothing checks that a category has the same kind as the movement, in the form, the import or the data layer.
- UI pieces already available: `Modal` (Base UI, `src/components/ui/dialog.tsx`), `ConfirmDialog` (native `<dialog>`, `src/components/ui/confirm-dialog.tsx`), `useToast` (`src/components/ui/toast.tsx`), `SelectField`, `categoryOptions`. No code uses `localStorage` yet.
- Knowledge gate: the owner chose to continue in `familiar`. `categorize.ts`, `keywords.ts`, `movements.ts` and `bulk-edit.ts` are not in the codemap yet.

## Change map
| File | Action | Functions and signatures | Scenarios |
|---|---|---|---|
| `supabase/migrations/20261230120000_keyword_subcategory.sql` | create | nullable `subcategory_id` in `category_keywords` with the same two composite foreign keys as `movements` | A keyword with a subcategory |
| `supabase/tests/database/billing-isolation.test.sql` | modify | pgTAP: a subcategory of another category or another user is refused; A's keywords stay isolated | A keyword with a subcategory |
| `src/lib/supabase/database.types.ts` | modify (generated) | `npm run db:types` | all |
| `src/domain/categorize.ts` | modify | `Keyword` gets `subcategoryId`; new `proposeForKeyword(keyword, keywords, movements)` returns `{ proposals, overwriteCount }`; each proposal has the movement id, description, date, amount, the category and subcategory it has and the ones it would get | proposing, subcategory, income, overwrite, nothing to change |
| `src/domain/categorize.test.ts` | modify | one test per scenario of S2 | same |
| `src/data/keywords.ts` | modify | `KeywordRecord.subcategoryId`; `createKeywordWithClient(supabase, keyword, categoryId, subcategoryId)` returns the saved word | subcategory |
| `src/app/(app)/ajustes/keyword-actions.ts` | modify | `addKeywordAction` also returns the proposals of the new word; new `applyKeywordAction(keywordId, ids)` writes the word's category and subcategory in `ids` | all but undo |
| `src/app/(app)/ajustes/keywords-section.tsx` | modify | subcategory select in the form; opens the review list after saving | proposing, deselect, nothing to change |
| `src/app/(app)/ajustes/keyword-review.tsx` | create | modal with the list, one checkbox per movement, count, "apply"; keeps the selection in its parent | proposing, deselect |
| `src/app/(app)/ajustes/keyword-review.test.tsx` | create | component tests | proposing, deselect, overwrite, cancel |
| `src/domain/keyword-undo.ts` (+ test) | create | `makeUndo(applied, now)`, `isExpired(undo, now)`, `undoChanges(undo, current)` | undo |
| `src/app/(app)/ajustes/keyword-undo-storage.ts` | create | read, write and clear the undo in `localStorage` | undo |
| `tests/e2e/settings.spec.ts` | modify | save a word, review, apply; overwrite warning; undo | main path and undo |

## Slices
- [x] **S1. A keyword can have a subcategory.** Scenarios: A keyword with a subcategory (data). Files: the migration, `billing-isolation.test.sql`, `database.types.ts`.
  - Done when: `npm run db:reset`, `npm run test:db` green with the new cases, types regenerated, `npm run check` green.
- [x] **S2. Rules that propose the movements.** Scenarios: Saving a keyword proposes the matching movements, A keyword with a subcategory, Income is included, Nothing to change. Files: `categorize.ts`, `categorize.test.ts`. The same rule serves every movement kind; an older word that also matches wins and the movement is not proposed.
  - Done when: one named test per scenario is green.
- [ ] **S3. Save the word with its subcategory and return the proposals; apply the selected ones.** Scenarios: Saving a keyword proposes the matching movements, A keyword with a subcategory, Deselecting one movement and continuing. Files: `keywords.ts` (+ test), `keyword-actions.ts` (+ test).
  - Done when: tests with the data layer faked are green; the apply action writes only the ids it receives.
- [ ] **S4. The form and the review list.** Scenarios: Saving a keyword proposes the matching movements, Deselecting one movement and continuing, Nothing to change. Files: `keywords-section.tsx`, `keyword-review.tsx` (+ test).
  - Done when: component tests green; at 1280 px in light and dark the list scrolls inside the modal.
- [ ] **S5. Overwrite warning.** Scenarios: Overwriting needs a warning, Cancelling the warning keeps the selection. Files: `keyword-review.tsx` (+ test), `keyword-actions.ts` if the server also refuses overwriting without the flag.
  - Done when: tests green; cancelling the warning leaves the same checkboxes checked.
- [ ] **S6. Undo.** Scenarios: Undo the last application. Files: `keyword-undo.ts` (+ test), `keyword-undo-storage.ts`, `keyword-actions.ts`, the toast in `keyword-review.tsx`, `tests/e2e/settings.spec.ts`.
  - Done when: unit tests green; e2e covers save, apply and undo; an expired undo (more than 48 h) is dropped.

## Data
One migration: `category_keywords.subcategory_id uuid` nullable, with the same pair of composite foreign keys as `movements`. Existing words keep it null. No data is moved or deleted. The owner runs the migration in production.

## Decisions
| Decision point | Type | Decided | Discarded alternatives | Reason (the user's words) | Decided by |
|---|---|---|---|---|---|
| How a word stores its subcategory | one-way | Add a nullable `subcategory_id` to `category_keywords`, like the category | none discussed | "igual que con la categoría, añadimos el subcat_id" | owner |
| Where undo lives | one-way | In the browser (`localStorage`), small, cleaned after 48 hours | table in the database | "podemos guardarlo en localStorage o cache del cliente, y que no sea mucho, y se limpie cuando hayan pasado 48hs" | owner |
| Flow between screen and server | one-way | Option B: one call saves the word and returns the proposals; another applies the selected ids | A (the browser computes the list), C (three calls) | Owner asked for the optimal one and said "vamos con esa". The AI's data-based suggestion was B (see below) | owner, from an AI suggestion |
| Kind of movement | reversible, decided early | A word proposes any movement, whatever the kind of its category | same kind only | "sin importar el tipo" | owner |

Basis of the suggestion for B (suggestion, not a rule): the matching rule is pure and already in `src/domain` (principle 3), so it can run on the server; `listMovementsWithClient` already reads every row with paging, so the browser never has to download thousands of movements (option A); the existing save action already returns a state object, so extending it is a smaller change than adding a third call (option C).

Existing decisions that apply: principle 3 (rules in `src/domain`, only `src/data` talks to the database), principle 5 (RLS and a pgTAP test), new migration and never edit an applied one (`CLAUDE.md`), ADR-20 (Base UI wrapped in `src/components/ui`), native `<dialog>` for confirmations.

Reversible, decided while building: what happens to a word when its subcategory is deleted (the movements set it to null); whether the import also uses the word's subcategory; how many proposals the list shows at once; whether the server refuses overwriting without an explicit flag.

## Risks
- **Stale undo (dangerous zone):** undoing 48 hours later could overwrite a manual edit made in between. Mitigation: `undoChanges` restores a movement only if it still has the category and subcategory the application wrote.
- **Overwriting by mistake:** the warning must list how many already have a category and nothing is written until it is accepted (S5).
- **Many proposals:** thousands of rows in one list. Mitigation: parked; the list scrolls and the server limits what it returns if needed.
- **Mixed kinds:** an income can end with an expense category. The dashboard groups expenses by category using only expense movements, so it should not mix them; to be checked in the verification.
- **`localStorage`:** per browser, lost if cleared, and it must hold only ids and category ids, never descriptions or amounts.
