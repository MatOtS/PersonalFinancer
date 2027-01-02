"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import {
  categoryOptions,
  subcategoryOptions,
} from "@/components/movements/movement-form-options";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import type { CategoryGroups } from "@/data/categories";
import type { KeywordRecord } from "@/data/keywords";
import {
  addKeywordAction,
  type KeywordFormState,
  type KeywordProposal,
} from "./keyword-actions";
import { KeywordReview } from "./keyword-review";

type Props = { keywords: KeywordRecord[]; categories: CategoryGroups };

// The words that give a category to a movement when its description contains
// them, in the import. They are added here (a word is not changed or deleted:
// the previous app did not either).
export const KeywordsSection = ({ keywords, categories }: Props) => {
  const [values, setValues] = useState({
    keyword: "",
    categoryId: "",
    subcategoryId: "",
  });
  // What the word just saved would change in the movements already saved.
  const [review, setReview] = useState<KeywordProposal | null>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const [state, formAction, pending] = useActionState(
    async (previous: KeywordFormState, formData: FormData) => {
      const next = await addKeywordAction(previous, formData);
      setValues(next.values);
      if (next.proposed) setReview(next.proposed);
      return next;
    },
    {
      values,
      errors: {},
      message: null,
      saved: false,
      proposed: null,
    } satisfies KeywordFormState,
  );
  const names = new Map<string, string>();
  for (const category of [...categories.expense, ...categories.income]) {
    names.set(category.id, category.name);
    for (const sub of category.subcategories) names.set(sub.id, sub.name);
  }

  return (
    <section
      id="palabras"
      aria-labelledby="palabras-title"
      className="mt-6 rounded-lg border border-border bg-surface p-6 shadow-card"
    >
      <h2 id="palabras-title" className="text-h2 font-semibold">
        Palabras para categorizar
      </h2>
      <p className="mt-1 text-small text-text-muted">
        Al importar, si la descripción de un movimiento contiene la palabra, se
        le pone la categoría. Gana la primera palabra que coincide.
      </p>
      <form
        aria-label="Añadir palabra"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
        className="mt-4 flex flex-wrap items-start gap-3"
      >
        {state.message && (
          <p role="alert" className="w-full text-small text-negative">
            {state.message}
          </p>
        )}
        <div className="w-56">
          <TextField
            label="Palabra"
            name="keyword"
            autoComplete="off"
            value={values.keyword}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                keyword: event.target.value,
              }))
            }
            error={state.errors.keyword}
          />
        </div>
        <div className="w-56">
          <SelectField
            label="Categoría"
            name="categoryId"
            options={categoryOptions(categories)}
            value={values.categoryId || null}
            onValueChange={(id) =>
              // The subcategory belongs to the category: a new one clears it.
              setValues((current) => ({
                ...current,
                categoryId: id ?? "",
                subcategoryId: "",
              }))
            }
            placeholder="Categoría de la palabra"
            error={state.errors.category}
          />
        </div>
        <div className="w-56">
          <SelectField
            label="Subcategoría"
            name="subcategoryId"
            options={subcategoryOptions(categories, values.categoryId || null)}
            value={values.subcategoryId || null}
            onValueChange={(id) =>
              setValues((current) => ({ ...current, subcategoryId: id ?? "" }))
            }
            placeholder="Subcategoría (opcional)"
          />
        </div>
        <div className="pt-[26px]">
          <Button
            ref={submitRef}
            type="submit"
            variant="primary"
            disabled={pending}
          >
            Añadir palabra
          </Button>
        </div>
      </form>
      {keywords.length === 0 ? (
        <p className="mt-6 text-small text-text-muted">
          Aún no tienes palabras.
        </p>
      ) : (
        <ul className="mt-6">
          {keywords.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 border-b border-border py-2 last:border-b-0"
            >
              <span className="font-semibold">{item.keyword}</span>
              <span className="text-small text-text-muted">
                {[item.categoryId, item.subcategoryId]
                  .flatMap((id) => (id ? [names.get(id) ?? ""] : []))
                  .join(" / ")}
              </span>
            </li>
          ))}
        </ul>
      )}
      {review && (
        <KeywordReview
          key={review.keywordId}
          open
          onOpenChange={(open) => {
            if (!open) setReview(null);
          }}
          returnFocusTo={submitRef}
          proposed={review}
          categories={categories}
        />
      )}
    </section>
  );
};
