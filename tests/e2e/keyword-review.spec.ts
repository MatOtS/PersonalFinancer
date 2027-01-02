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

// Saves a movement of 10 euros with a description through the form.
async function saveMovement(page: Page, account: string, description: string) {
  const dialog = await openForm(page);
  await fillRequired(page, dialog, account);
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
