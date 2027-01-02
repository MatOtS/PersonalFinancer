import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { expectNoConsoleErrors, watchConsole } from "./support/console-errors";
import {
  choose,
  createAccount,
  createCategory,
  fillRequired,
  openForm,
  save,
} from "./support/movement-form";
import { uniqueName } from "./support/names";
import { savedUserASession } from "./support/session-cookies";

// Spec 014: saving a word proposes its category and subcategory for the
// movements already saved, and only the ones the user keeps selected change.

const apiUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1`;
const apiKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

test.beforeEach(({ page }) => watchConsole(page));
test.afterEach(({ page }) => expectNoConsoleErrors(page));

// Saves a movement of 10 euros with a description through the form, with a
// category and subcategory when they are given.
async function saveMovement(
  page: Page,
  account: string,
  description: string,
  category?: { name: string; sub: string },
) {
  const dialog = await openForm(page);
  await fillRequired(page, dialog, account);
  if (category) {
    await choose(page, dialog, "Categoría", category.name);
    await choose(page, dialog, "Subcategoría", category.sub);
  }
  await dialog.getByLabel("Descripción").fill(description);
  await save(page, dialog);
  await expect(
    page.getByText("Movimiento añadido con éxito").first(),
  ).toBeVisible();
}

// Fills the word form and presses "Añadir palabra".
async function addWord(
  page: Page,
  word: string,
  category: string,
  subcategory: string,
) {
  await page.goto("/ajustes");
  const form = page.getByRole("form", { name: "Añadir palabra" });
  await form.getByLabel("Palabra").fill(word);
  await choose(page, form, "Categoría", category);
  await choose(page, form, "Subcategoría", subcategory);
  await form.getByRole("button", { name: "Añadir palabra" }).click();
}

// What the database keeps of the movements of one account, by description.
async function savedMovements(request: APIRequestContext, account: string) {
  const headers = {
    apikey: apiKey,
    Authorization: `Bearer ${savedUserASession().access_token}`,
  };
  const found = await request.get(
    `${apiUrl}/accounts?name=eq.${encodeURIComponent(account)}&select=id`,
    { headers },
  );
  const id = ((await found.json()) as { id: string }[])[0]!.id;
  const response = await request.get(
    `${apiUrl}/movements?account_id=eq.${id}&select=description,category_id,subcategory_id`,
    { headers },
  );
  return (await response.json()) as {
    description: string;
    category_id: string | null;
    subcategory_id: string | null;
  }[];
}

test("saving a word, deselecting one movement and applying changes only the selected ones", async ({
  page,
  request,
}) => {
  const word = uniqueName("tiendaxyz").toLowerCase().replace(/\s/g, "");
  const account = uniqueName("Cuenta");
  const category = uniqueName("Cat");
  const sub = uniqueName("Sub");
  const kept = `COMPRA ${word.toUpperCase()} 1`;
  const skipped = `COMPRA ${word.toUpperCase()} 2`;

  await createAccount(page, account);
  await createCategory(page, category, sub);
  await saveMovement(page, account, kept);
  await saveMovement(page, account, skipped);

  await addWord(page, word, category, sub);
  const review = page.getByRole("dialog", {
    name: "Movimientos que cambiarían",
  });
  await expect(review).toBeVisible();
  await expect(review.getByRole("checkbox", { name: /COMPRA/ })).toHaveCount(2);

  await review.getByRole("checkbox", { name: new RegExp(skipped) }).uncheck();
  await review.getByRole("button", { name: "Aplicar a 1 movimiento" }).click();
  await expect(review).toBeHidden();
  await expect(
    page.getByText("Se actualizó 1 movimiento").first(),
  ).toBeVisible();

  const rows = await savedMovements(request, account);
  const byDescription = Object.fromEntries(
    rows.map((row) => [row.description, row]),
  );
  expect(byDescription[kept]!.category_id).not.toBeNull();
  expect(byDescription[kept]!.subcategory_id).not.toBeNull();
  expect(byDescription[skipped]!.category_id).toBeNull();
  expect(byDescription[skipped]!.subcategory_id).toBeNull();
});

test("a word that matches no saved movement opens no list", async ({
  page,
}) => {
  const word = uniqueName("nadaxyz").toLowerCase().replace(/\s/g, "");
  const category = uniqueName("Cat");
  const sub = uniqueName("Sub");
  await createCategory(page, category, sub);

  await addWord(page, word, category, sub);
  await expect(
    page.locator("#palabras").getByRole("listitem").filter({ hasText: word }),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Movimientos que cambiarían" }),
  ).toHaveCount(0);
});

// Two saved movements already have another category and one has none.
async function overwriteSetup(page: Page) {
  const word = uniqueName("tiendaxyz").toLowerCase().replace(/\s/g, "");
  const account = uniqueName("Cuenta");
  const old = { name: uniqueName("Vieja"), sub: uniqueName("SubVieja") };
  const next = { name: uniqueName("Nueva"), sub: uniqueName("SubNueva") };
  const text = (n: number) => `COMPRA ${word.toUpperCase()} ${n}`;

  await createAccount(page, account);
  await createCategory(page, old.name, old.sub);
  await createCategory(page, next.name, next.sub);
  await saveMovement(page, account, text(1), old);
  await saveMovement(page, account, text(2), old);
  await saveMovement(page, account, text(3));

  await addWord(page, word, next.name, next.sub);
  const review = page.getByRole("dialog", {
    name: "Movimientos que cambiarían",
  });
  await expect(review).toBeVisible();
  return { word, account, review, text };
}

test("overwriting a category asks first and cancelling keeps the selection", async ({
  page,
  request,
}) => {
  const { account, review } = await overwriteSetup(page);
  const before = await savedMovements(request, account);
  const oldIds = new Set(before.map((row) => row.category_id));

  await review.getByRole("button", { name: "Aplicar a 3 movimientos" }).click();
  const warning = page.getByRole("dialog", {
    name: "¿Sobrescribir categorías?",
  });
  await expect(warning).toContainText(
    "2 de los movimientos seleccionados ya tienen categoría",
  );

  // Cancelling leaves the list open with the same selection and writes nothing.
  await warning.getByRole("button", { name: "Cancelar" }).click();
  await expect(warning).toBeHidden();
  await expect(review).toBeVisible();
  await expect(review.getByRole("checkbox", { name: /COMPRA/ })).toHaveCount(3);
  await expect(
    review.getByRole("button", { name: "Aplicar a 3 movimientos" }),
  ).toBeEnabled();
  expect(await savedMovements(request, account)).toEqual(before);

  // Escape and a click on the backdrop close only the warning, never the list.
  await review.getByRole("button", { name: "Aplicar a 3 movimientos" }).click();
  await expect(warning).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(warning).toBeHidden();
  await expect(review).toBeVisible();
  await expect(review.getByRole("checkbox", { name: /COMPRA/ })).toHaveCount(3);

  // Accepting writes the three movements.
  await review.getByRole("button", { name: "Aplicar a 3 movimientos" }).click();
  await warning.getByRole("button", { name: "Sobrescribir" }).click();
  await expect(review).toBeHidden();
  await expect(
    page.getByText("Se actualizaron 3 movimientos").first(),
  ).toBeVisible();
  const after = await savedMovements(request, account);
  const categories = new Set(after.map((row) => row.category_id));
  expect(categories.size).toBe(1);
  expect(oldIds.has([...categories][0]!)).toBe(false);
});

test("no warning when the selected movements have no category", async ({
  page,
  request,
}) => {
  const { account, review, text } = await overwriteSetup(page);

  await review.getByRole("checkbox", { name: new RegExp(text(1)) }).uncheck();
  await review.getByRole("checkbox", { name: new RegExp(text(2)) }).uncheck();
  await review.getByRole("button", { name: "Aplicar a 1 movimiento" }).click();

  await expect(review).toBeHidden();
  await expect(
    page.getByRole("dialog", { name: "¿Sobrescribir categorías?" }),
  ).toHaveCount(0);
  const rows = await savedMovements(request, account);
  expect(
    rows.find((row) => row.description === text(3))!.category_id,
  ).not.toBeNull();
});
