import type { Proposal } from "@/domain/categorize";
import { formatCents } from "@/domain/money";

type Props = {
  proposals: Proposal[];
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
  // The name of every category and subcategory, by id.
  names: ReadonlyMap<string, string>;
};

const formatDate = (iso: string) => iso.split("-").reverse().join("/");

// "Comida / Supermercado", or just "Comida" without subcategory.
export const categoryLabel = (
  names: ReadonlyMap<string, string>,
  categoryId: string,
  subcategoryId: string | null,
) =>
  [categoryId, subcategoryId]
    .flatMap((id) => (id ? [names.get(id) ?? ""] : []))
    .filter((name) => name !== "")
    .join(" / ");

// The movements that a new word would change, each with a checkbox. It only
// draws: the selection lives in the modal that holds it.
export const KeywordReviewList = ({
  proposals,
  selected,
  onToggle,
  names,
}: Props) => (
  <ul className="mt-4 divide-y divide-border">
    {proposals.map((proposal) => (
      <li key={proposal.id}>
        <label className="flex cursor-pointer items-start gap-3 py-3">
          <input
            type="checkbox"
            checked={selected.has(proposal.id)}
            onChange={() => onToggle(proposal.id)}
            className="mt-1 size-4 accent-accent"
          />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate font-semibold">
              {proposal.description}
            </span>
            <span className="text-small text-text-muted">
              {formatDate(proposal.date)} · {formatCents(proposal.amountCents)}
            </span>
            <span className="text-small">
              {categoryLabel(
                names,
                proposal.next.categoryId,
                proposal.next.subcategoryId,
              )}
            </span>
            {proposal.categoryId && (
              <span className="text-small text-text-muted">
                {`Ahora: ${categoryLabel(
                  names,
                  proposal.categoryId,
                  proposal.subcategoryId,
                )}`}
              </span>
            )}
          </span>
        </label>
      </li>
    ))}
  </ul>
);
