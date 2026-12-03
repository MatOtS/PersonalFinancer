import { describe, expect, it } from "vitest";
import {
  buildIssue,
  ISSUE_ASSIGNEE,
  MAX_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
  MESSAGE_TOO_LONG,
  MISSING_MESSAGE,
  MISSING_TITLE,
  MISSING_TYPE,
  reportPage,
  TITLE_TOO_LONG,
  validateReport,
  type Report,
  type ReportInput,
} from "./feedback";

const VALID: ReportInput = {
  type: "bug",
  title: "El botón no responde",
  message: "Al pulsar Guardar en Ajustes no pasa nada.",
};

describe("The type, the title and the message are required", () => {
  it("an empty form has an error in each field", () => {
    const check = validateReport({ type: "", title: "", message: "" });
    expect(check).toEqual({
      errors: {
        type: MISSING_TYPE,
        title: MISSING_TITLE,
        message: MISSING_MESSAGE,
      },
    });
  });

  it("a type that is not one of the two is refused", () => {
    const check = validateReport({ ...VALID, type: "otra-cosa" });
    expect(check).toEqual({ errors: { type: MISSING_TYPE } });
  });

  it("a title or a message of only spaces counts as empty", () => {
    const check = validateReport({ ...VALID, title: "   ", message: "\t\n" });
    expect(check).toEqual({
      errors: { title: MISSING_TITLE, message: MISSING_MESSAGE },
    });
  });

  it("a valid report comes back with the type and the cleaned texts", () => {
    const check = validateReport({
      ...VALID,
      title: "  El botón no responde  ",
    });
    expect(check).toEqual({
      report: {
        title: "El botón no responde",
        type: VALID.type,
        message: VALID.message,
      },
    });
  });
});

describe("The title has a maximum length", () => {
  it("accepts exactly 200 characters", () => {
    const check = validateReport({
      ...VALID,
      title: "a".repeat(MAX_TITLE_LENGTH),
    });
    expect(check).toHaveProperty("report");
  });

  it("refuses 201 characters", () => {
    const check = validateReport({
      ...VALID,
      title: "a".repeat(MAX_TITLE_LENGTH + 1),
    });
    expect(check).toEqual({ errors: { title: TITLE_TOO_LONG } });
  });
});

describe("The message has a maximum length", () => {
  it("accepts exactly 65.000 characters", () => {
    const check = validateReport({
      ...VALID,
      message: "a".repeat(MAX_MESSAGE_LENGTH),
    });
    expect(check).toHaveProperty("report");
  });

  it("refuses 65.001 characters", () => {
    const check = validateReport({
      ...VALID,
      message: "a".repeat(MAX_MESSAGE_LENGTH + 1),
    });
    expect(check).toEqual({ errors: { message: MESSAGE_TOO_LONG } });
  });
});

describe("The text of the user is sent as it was written", () => {
  it("mentions, links and Markdown are not changed", () => {
    const message =
      "Hola @MatOtS, mira [esto](https://example.com) y #12 **ya**";
    const check = validateReport({ ...VALID, message });
    expect(check).toHaveProperty("report.message", message);
  });
});

describe("The page where the user was", () => {
  it("is only the route, without what goes after the question mark", () => {
    expect(reportPage("/freelance?from=2026-11-01&to=2026-11-30")).toBe(
      "/freelance",
    );
  });

  it("an invoice page is cut to /facturas, without the identifier", () => {
    expect(reportPage("/facturas/9f1c2a5e-0000-4000-8000-000000000000")).toBe(
      "/facturas",
    );
  });

  it("any other route stays as it is", () => {
    expect(reportPage("/ajustes")).toBe("/ajustes");
  });
});

describe("The issue", () => {
  const report: Report = {
    type: "bug",
    title: "El botón no responde",
    message: "Al pulsar Guardar no pasa nada.",
  };

  it("has the title the user wrote and the message first in the body", () => {
    const issue = buildIssue(report, "/ajustes", "2026-11-30");
    expect(issue.title).toEqual(report.title);
    expect(issue.body.startsWith(report.message)).toBe(true);
  });

  it("adds the page and the date (dd/mm/aaaa) after a line with ---", () => {
    const issue = buildIssue(report, "/ajustes", "2026-11-30");
    expect(issue.body).toBe(
      `${report.message}\n\n---\nPágina: /ajustes\nFecha: 30/11/2026`,
    );
  });

  it("a bug has the label bug and an improvement the label enhancement", () => {
    const bug = buildIssue(report, "/", "2026-11-30");
    const improvement = buildIssue(
      { ...report, type: "improvement" },
      "/",
      "2026-11-30",
    );
    expect(bug.labels).toEqual(["bug"]);
    expect(improvement.labels).toEqual(["enhancement"]);
  });

  it("is assigned to the maintainer", () => {
    const issue = buildIssue(report, "/", "2026-11-30");
    expect(issue.assignees).toEqual([ISSUE_ASSIGNEE]);
  });

  it("holds nothing but the title, the body, the labels and the assignees", () => {
    const issue = buildIssue(report, "/", "2026-11-30");
    const keys = Object.keys(issue);
    expect(keys.sort()).toEqual(["assignees", "body", "labels", "title"]);
  });
});
