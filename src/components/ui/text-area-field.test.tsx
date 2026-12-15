import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TextAreaField } from "./text-area-field";

const render = (props: Partial<React.ComponentProps<typeof TextAreaField>>) =>
  renderToStaticMarkup(<TextAreaField label="Mensaje" {...props} />);

describe("TextAreaField", () => {
  it("is a multi-line field with a visible label", () => {
    const html = render({});
    expect(html).toContain("<textarea");
    expect(html).toContain("Mensaje");
  });

  it("links the label to the field", () => {
    const html = render({});
    const labelId = /for="([^"]*)"/.exec(html)?.[1];
    const textareaId = /id="([^"]*)"/.exec(html)?.[1];
    expect(labelId).not.toBe(undefined);
    expect(textareaId).not.toBe(undefined);
    expect(labelId).toBe(textareaId);
  });

  it("shows no error when there is none", () => {
    const html = render({});
    expect(html).not.toContain("aria-describedby");
    expect(html).not.toContain("aria-invalid");
  });

  it("shows the error under the field and marks it as invalid", () => {
    const html = render({ error: "Escribe el mensaje" });
    expect(html).toContain("aria-describedby");
    expect(html).toContain("aria-invalid");
    expect(html).toContain("Escribe el mensaje");
  });

  it("passes the other props to the textarea", () => {
    const html = render({ name: "message", defaultValue: "Hola" });
    expect(html).toContain('name="message"');
    expect(html).toContain(">Hola<");
  });
});
