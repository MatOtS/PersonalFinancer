"use client";

import { useState, useTransition, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import type { CategoryGroups } from "@/data/categories";
import { countSelectedOverwrites } from "@/domain/categorize";
import { applyKeywordAction, type KeywordProposal } from "./keyword-actions";
import { categoryLabel, KeywordReviewList } from "./keyword-review-list";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo: RefObject<HTMLElement | null>;
  proposed: KeywordProposal;
  categories: CategoryGroups;
};

// The name of every category and subcategory, by id.
const namesOf = (groups: CategoryGroups) => {
  const names = new Map<string, string>();
  for (const category of [...groups.expense, ...groups.income]) {
    names.set(category.id, category.name);
    for (const sub of category.subcategories) names.set(sub.id, sub.name);
  }
  return names;
};

const movements = (count: number) =>
  count === 1 ? "1 movimiento" : `${count} movimientos`;

// What a new word would change, for the user to choose. It starts with every
// movement selected; only the selected ones are written. Give it a `key` with
// the id of the word so each word starts with its own selection.
export const KeywordReview = ({
  open,
  onOpenChange,
  returnFocusTo,
  proposed,
  categories,
}: Props) => {
  const { proposals } = proposed;
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(proposals.map((proposal) => proposal.id)),
  );
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState(false);
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const names = namesOf(categories);
  const first = proposals[0];
  const allSelected = selected.size === proposals.length;

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const overwrites = countSelectedOverwrites(proposals, selected);

  // Asks first when a selected movement already has a category.
  const requestApply = () => (overwrites > 0 ? setWarning(true) : apply());

  const apply = () =>
    startTransition(async () => {
      setWarning(false);
      const result = await applyKeywordAction(proposed.keywordId, [
        ...selected,
      ]);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast(
        result.changed === 1
          ? "Se actualizó 1 movimiento"
          : `Se actualizaron ${result.changed} movimientos`,
      );
      onOpenChange(false);
    });

  return (
    <Modal
      open={open}
      // While the warning is open, Escape belongs to the warning: Base UI
      // handles the key first, so the warning is closed here and the list
      // stays open with its selection.
      onOpenChange={(next) => {
        if (!next && warning) {
          setWarning(false);
          return;
        }
        onOpenChange(next);
      }}
      title="Movimientos que cambiarían"
      returnFocusTo={returnFocusTo}
    >
      {first && (
        <p className="mt-2 text-small text-text-muted">
          {`La palabra «${proposed.keyword}» pondría ${categoryLabel(
            names,
            first.next.categoryId,
            first.next.subcategoryId,
          )} en ${movements(proposals.length)}.`}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-small text-negative">
          {error}
        </p>
      )}
      <div className="mt-4 flex items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-3 text-small font-semibold">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={() =>
              setSelected(
                allSelected
                  ? new Set()
                  : new Set(proposals.map((proposal) => proposal.id)),
              )
            }
            className="size-4 accent-accent"
          />
          Seleccionar todos
        </label>
        <span className="text-small text-text-muted">
          {`${selected.size} de ${proposals.length} seleccionados`}
        </span>
      </div>
      <KeywordReviewList
        proposals={proposals}
        selected={selected}
        onToggle={toggle}
        names={names}
      />
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Ahora no
        </Button>
        <Button
          variant="primary"
          disabled={selected.size === 0 || pending}
          onClick={requestApply}
        >
          {`Aplicar a ${movements(selected.size)}`}
        </Button>
      </div>
      <ConfirmDialog
        open={warning}
        title="¿Sobrescribir categorías?"
        description={
          overwrites === 1
            ? "1 de los movimientos seleccionados ya tiene categoría. Si continúas, se reemplazará."
            : `${overwrites} de los movimientos seleccionados ya tienen categoría. Si continúas, se reemplazará.`
        }
        confirmLabel="Sobrescribir"
        onConfirm={apply}
        onCancel={() => setWarning(false)}
      />
    </Modal>
  );
};
