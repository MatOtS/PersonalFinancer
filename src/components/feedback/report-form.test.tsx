import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PUBLIC_NOTICE, ReportForm } from "./report-form";

const EMPTY = { type: "", title: "", message: "" };

const render = (props: Partial<React.ComponentProps<typeof ReportForm>>) =>
  renderToStaticMarkup(
    <ReportForm
      values={EMPTY}
      errors={{}}
      failure={null}
      sending={false}
      onChange={() => {}}
      onSubmit={() => {}}
      onCancel={() => {}}
      {...props}
    />,
  );

describe("The form asks for the report", () => {
  it.each([
    ["the type", "Error"],
    ["the type", "Mejora"],
    ["the title", "Título (describe brevemente el caso)"],
    ["the message", "Mensaje"],
    ["the way to send", "Enviar"],
    ["the way to cancel", "Cancelar"],
  ])("asks for %s (%s)", (_what, label) => {
    const html = render({});
    expect(html).toContain(label);
  });

  it("shows the fixed notice that reports are public", () => {
    const html = render({});
    expect(html).toContain(PUBLIC_NOTICE);
  });
});

describe("The form shows what it is given", () => {
  it("shows the values that were typed", () => {
    const html = render({
      values: { type: "bug", title: "El botón no responde", message: "Hola" },
    });
    expect(html).toContain('value="El botón no responde"');
    expect(html).toContain(">Hola<");
  });

  it("shows the error of each wrong field", () => {
    const html = render({
      errors: {
        type: "Elige el tipo de reporte",
        title: "Escribe el título",
        message: "Escribe el mensaje",
      },
    });
    expect(html).toContain(">Elige el tipo de reporte<");
    expect(html).toContain(">Escribe el título<");
    expect(html).toContain(">Escribe el mensaje<");
  });

  it("shows the failure of the whole report as an alert", () => {
    const html = render({ failure: "No se pudo enviar el reporte" });
    expect(html).toContain('role="alert"');
    expect(html).toContain(">No se pudo enviar el reporte<");
  });

  it("shows no alert when there is no failure", () => {
    const html = render({});
    expect(html).not.toContain('role="alert"');
  });
});

describe("Sending", () => {
  it("has the send button enabled when it is not sending", () => {
    const html = render({ sending: false });
    expect(html).not.toContain('disabled=""');
  });

  it("has the send button disabled while it is sending", () => {
    const html = render({ sending: true });
    expect(html).toContain('disabled=""');
  });
});
