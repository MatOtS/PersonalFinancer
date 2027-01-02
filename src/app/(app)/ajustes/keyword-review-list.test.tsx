import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatCents } from "@/domain/money";
import type { Proposal } from "@/domain/categorize";
import { KeywordReviewList } from "./keyword-review-list";

const NAMES = new Map([
  ["food", "Comida"],
  ["groceries", "Supermercado"],
  ["leisure", "Ocio"],
]);

const proposal = (id: string, extra: Partial<Proposal> = {}): Proposal => ({
  id,
  description: `COMPRA CARREFOUR ${id}`,
  date: "2026-12-01",
  amountCents: 1250,
  kind: "expense",
  categoryId: null,
  subcategoryId: null,
  next: { categoryId: "food", subcategoryId: "groceries" },
  overwrites: false,
  ...extra,
});

const render = (proposals: Proposal[], selected: string[]) =>
  renderToStaticMarkup(
    <KeywordReviewList
      proposals={proposals}
      selected={new Set(selected)}
      onToggle={() => {}}
      names={NAMES}
    />,
  );

describe("The list of movements that a new word would change", () => {
  it("shows the date, description, amount and the new category and subcategory", () => {
    const html = render([proposal("m1")], ["m1"]);
    expect(html).toContain("01/12/2026");
    expect(html).toContain("COMPRA CARREFOUR m1");
    expect(html).toContain(formatCents(1250));
    expect(html).toContain("Comida / Supermercado");
  });

  it("has one checkbox per movement, checked only when it is selected", () => {
    const html = render([proposal("m1"), proposal("m2")], ["m1"]);
    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
    expect(html.match(/checked=""/g)).toHaveLength(1);
  });

  it("names the category the movement has now, only when it has one", () => {
    const html = render(
      [
        proposal("m1"),
        proposal("m2", { categoryId: "leisure", overwrites: true }),
      ],
      [],
    );
    expect(html.match(/Ahora: /g)).toHaveLength(1);
    expect(html).toContain("Ahora: Ocio");
  });

  it("shows the category alone when the word has no subcategory", () => {
    const html = render(
      [proposal("m1", { next: { categoryId: "food", subcategoryId: null } })],
      [],
    );
    expect(html).toContain("Comida");
    expect(html).not.toContain("Comida /");
  });
});
