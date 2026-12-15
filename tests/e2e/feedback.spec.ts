import { expect, test, type Page } from "@playwright/test";
import { expectNoConsoleErrors, watchConsole } from "./support/console-errors";
import { PUBLIC_NOTICE } from "@/components/feedback/report-form";

// Scenarios of spec 013: the report button of the sidebar and its form. The
// endpoint is simulated (`mockFeedback`): no issue is ever created in GitHub
// and the real validation of the route is covered by its own unit tests.

const button = (page: Page) => page.getByRole("button", { name: "Reportar" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Reportar" });

// Answers every POST to /api/feedback with the given status and body, and
// returns the list of bodies the page sent (one item per request).
async function mockFeedback(page: Page, status: number, body?: unknown) {
  const sent: unknown[] = [];
  await page.route("**/api/feedback", async (route) => {
    sent.push(route.request().postDataJSON());
    if (body === undefined) await route.fulfill({ status });
    else await route.fulfill({ status, json: body });
  });
  return sent;
}

// Fills the form with a valid report, without sending it.
async function fillReport(page: Page) {
  await dialog(page).getByText("Error", { exact: true }).click();
  await dialog(page)
    .getByLabel("Título (describe brevemente el caso)")
    .fill("El botón no responde");
  await dialog(page)
    .getByLabel("Mensaje")
    .fill("Al pulsar Guardar no pasa nada");
}

// The console is watched from the start (the page must not write errors while
// it loads); only the tests that must stay silent check it at the end.
test.beforeEach(async ({ page }) => {
  watchConsole(page);
  await page.goto("/");
});

test.describe("The form opens and asks for the report", () => {
  test.afterEach(({ page }) => expectNoConsoleErrors(page));

  test("the report button opens a modal with the form and the public notice", async ({
    page,
  }) => {
    await button(page).click();
    await expect(dialog(page)).toBeVisible();
    await expect(
      page.getByText("Título (describe brevemente el caso)"),
    ).toBeVisible();
    await expect(page.getByText("Mensaje")).toBeVisible();
    await expect(page.getByRole("group", { name: "Tipo" })).toBeVisible();
    await expect(page.getByText(PUBLIC_NOTICE)).toBeVisible();
  });

  test("a report that is sent closes the modal and shows the success toast", async ({
    page,
  }) => {
    const sent = await mockFeedback(page, 200, { ok: true });
    await button(page).click();
    await fillReport(page);
    await dialog(page).getByRole("button", { name: "Enviar" }).click();
    await expect(dialog(page)).not.toBeVisible();
    await expect(page.getByText("Reporte enviado con éxito")).toBeVisible();
    expect(sent[0]).toEqual({
      type: "bug",
      title: "El botón no responde",
      message: "Al pulsar Guardar no pasa nada",
      page: "/",
    });
    expect(sent).toHaveLength(1);
  });

  test("after a report is sent the form is empty", async ({ page }) => {
    await mockFeedback(page, 200, { ok: true });
    await button(page).click();
    await fillReport(page);
    await dialog(page).getByRole("button", { name: "Enviar" }).click();
    await button(page).click();
    await expect(
      page.getByLabel("Título (describe brevemente el caso)"),
    ).toHaveValue("");
    await expect(page.getByLabel("Mensaje")).toHaveValue("");
    await expect(page.getByRole("radio", { name: "Error" })).not.toBeChecked();
    await expect(page.getByRole("radio", { name: "Mejora" })).not.toBeChecked();
  });
});

test.describe("The report is refused or fails", () => {
  test("the fields with a problem show their error", async ({ page }) => {
    await mockFeedback(page, 422, {
      errors: {
        type: "Elige el tipo de reporte",
        title: "Escribe el título",
        message: "Escribe el mensaje",
      },
    });
    await button(page).click();
    await dialog(page).getByRole("button", { name: "Enviar" }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(
      dialog(page).getByText("Elige el tipo de reporte"),
    ).toBeVisible();
    await expect(dialog(page).getByText("Escribe el título")).toBeVisible();
    await expect(dialog(page).getByText("Escribe el mensaje")).toBeVisible();
  });

  test("GitHub fails (502): the message shows and nothing written is lost", async ({
    page,
  }) => {
    await mockFeedback(page, 502);
    await button(page).click();
    await fillReport(page);
    await dialog(page).getByRole("button", { name: "Enviar" }).click();
    await expect(
      dialog(page).getByText(
        "No se pudo enviar el reporte. Inténtalo de nuevo más tarde",
      ),
    ).toBeVisible();
    await expect(dialog(page)).toBeVisible();
    await expect(
      dialog(page).getByLabel("Título (describe brevemente el caso)"),
    ).toHaveValue("El botón no responde");
    await expect(dialog(page).getByLabel("Mensaje")).toHaveValue(
      "Al pulsar Guardar no pasa nada",
    );
  });

  test("the service is not configured (503)", async ({ page }) => {
    await mockFeedback(page, 503);
    await button(page).click();
    await fillReport(page);
    await dialog(page).getByRole("button", { name: "Enviar" }).click();
    await expect(
      dialog(page).getByText("El servicio de reportes no está configurado"),
    ).toBeVisible();
    await expect(
      dialog(page).getByText(
        "No se pudo enviar el reporte. Inténtalo de nuevo más tarde",
      ),
    ).toBeHidden();
  });

  test("the session ended (401)", async ({ page }) => {
    await mockFeedback(page, 401);
    await button(page).click();
    await fillReport(page);
    await dialog(page).getByRole("button", { name: "Enviar" }).click();
    await expect(
      dialog(page).getByText("Tu sesión ha terminado. Vuelve a iniciar sesión"),
    ).toBeVisible();
    await expect(dialog(page)).toBeVisible();
  });

  test("pressing send twice sends only one report", async ({ page }) => {
    // The answer is slow on purpose: the first sending must still be going on
    // when the second click arrives (a mock that answers at once would end the
    // first sending before the second click, and that is not a double click).
    const sent: unknown[] = [];
    await page.route("**/api/feedback", async (route) => {
      sent.push(route.request().postDataJSON());
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.fulfill({ status: 200, json: { ok: true } });
    });
    await button(page).click();
    await fillReport(page);
    const send = dialog(page).getByRole("button", { name: "Enviar" });
    await send.dblclick();
    await expect(send).toBeDisabled();
    await expect(page.getByText("Reporte enviado con éxito")).toBeVisible();
    expect(sent).toHaveLength(1);
  });
});

test.describe("What was written", () => {
  test("closing the form with Escape keeps what was written", async ({
    page,
  }) => {
    await button(page).click();
    await fillReport(page);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await button(page).click();
    await expect(
      dialog(page).getByLabel("Título (describe brevemente el caso)"),
    ).toHaveValue("El botón no responde");
    await expect(dialog(page).getByLabel("Mensaje")).toHaveValue(
      "Al pulsar Guardar no pasa nada",
    );
    await expect(
      dialog(page).getByRole("radio", { name: "Error" }),
    ).toBeChecked();
  });

  test("reloading the page loses an unsent report", async ({ page }) => {
    await button(page).click();
    await fillReport(page);
    await page.keyboard.press("Escape");
    await page.reload();
    await button(page).click();
    await expect(
      dialog(page).getByLabel("Título (describe brevemente el caso)"),
    ).toHaveValue("");
    await expect(dialog(page).getByLabel("Mensaje")).toHaveValue("");
    await expect(
      dialog(page).getByRole("radio", { name: "Error" }),
    ).not.toBeChecked();
    await expect(
      dialog(page).getByRole("radio", { name: "Mejora" }),
    ).not.toBeChecked();
  });
});

test.describe("The keyboard alone", () => {
  test.afterEach(({ page }) => expectNoConsoleErrors(page));

  test("Tab reaches the button, Enter opens the form and Escape gives the focus back", async ({
    page,
  }) => {
    // Tab until the button has the focus (the exact order of the sidebar is
    // checked in shell.spec.ts, here only that the button can be reached).
    for (let step = 0; step < 10; step++) {
      if (await button(page).evaluate((el) => el === document.activeElement))
        break;
      await page.keyboard.press("Tab");
    }
    await expect(button(page)).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).locator(":focus")).toHaveCount(1);

    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(button(page)).toBeFocused();
  });

  test("after a report is sent the focus goes back to the button", async ({
    page,
  }) => {
    await mockFeedback(page, 200, { ok: true });
    await button(page).click();
    await fillReport(page);
    await dialog(page).getByRole("button", { name: "Enviar" }).click();
    await expect(page.getByText("Reporte enviado con éxito")).toBeVisible();
    await expect(button(page)).toBeFocused();
  });
});
