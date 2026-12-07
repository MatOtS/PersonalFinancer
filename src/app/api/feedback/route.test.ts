import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSignedInUser } from "@/data/auth";
import { createIssue } from "@/lib/github/issues";
import { POST } from "./route";
import { MISSING_TITLE, MISSING_TYPE } from "@/domain/feedback";

// The session and GitHub are replaced: only what the route does is tested.
vi.mock("@/data/auth", () => ({ getSignedInUser: vi.fn() }));
vi.mock("@/lib/github/issues", () => ({ createIssue: vi.fn() }));

const USER = { id: "user-1", email: "someone@example.test" };
const REPORT = {
  type: "bug",
  title: "El botón no responde",
  message: "Al pulsar Guardar no pasa nada.",
  page: "/ajustes?from=2026-11-01",
};

// A POST to the route with a JSON body (or any other content type).
function post(body: unknown, contentType = "application/json") {
  return POST(
    new Request("http://localhost/api/feedback", {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getSignedInUser).mockResolvedValue(USER);
  vi.mocked(createIssue).mockResolvedValue({ ok: true });
});

describe("The session", () => {
  it("answers 401 and creates nothing when the session has ended", async () => {
    vi.mocked(getSignedInUser).mockResolvedValue(null);
    const response = await post(REPORT);
    expect(response.status).toBe(401);
    expect(vi.mocked(createIssue)).not.toHaveBeenCalled();
  });
});

describe("A request that is not what the form sends", () => {
  it("answers 403 when the content type is not JSON", async () => {
    const response = await post("hola", "text/plain");
    expect(response.status).toBe(403);
    expect(vi.mocked(createIssue)).not.toHaveBeenCalled();
  });

  it("answers 403 when the body is not valid JSON", async () => {
    const response = await post("{esto no es json");
    expect(response.status).toBe(403);
    expect(vi.mocked(createIssue)).not.toHaveBeenCalled();
  });
  it("answers 403 when the body is not what the form sends", async () => {
    const response = await post({ type: "bug", title: "x", message: "y" });
    expect(response.status).toBe(403);
    expect(vi.mocked(createIssue)).not.toHaveBeenCalled();
  });
});

describe("The validation is repeated on the server", () => {
  it("answers 422 with the errors of each field and creates nothing", async () => {
    const response = await post({ ...REPORT, type: "", title: "  " });
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body).toEqual({
      errors: { type: MISSING_TYPE, title: MISSING_TITLE },
    });
    expect(vi.mocked(createIssue)).not.toHaveBeenCalled();
  });
});

describe("Creating the issue", () => {
  it("answers 200 and sends the issue to GitHub with the token of the server", async () => {
    vi.stubEnv("GITHUB_ISSUES_TOKEN", "test-token");
    const response = await post(REPORT);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ ok: true });
    expect(vi.mocked(createIssue)).toHaveBeenCalledWith(
      expect.objectContaining({ title: REPORT.title }),
      "test-token",
    );
  });

  it("puts the route without the query in the issue", async () => {
    await post(REPORT);
    const issue = vi.mocked(createIssue).mock.calls[0]?.[0];
    expect(issue?.body).toContain("Página: /ajustes\n");
  });

  it("has nothing of the user in the issue", async () => {
    await post(REPORT);
    const issue = vi.mocked(createIssue).mock.calls[0]?.[0];
    expect(JSON.stringify(issue)).not.toContain(USER.id);
    expect(JSON.stringify(issue)).not.toContain(USER.email);
  });
});

describe("GitHub does not create the issue", () => {
  it("answers 502 when GitHub fails", async () => {
    vi.mocked(createIssue).mockResolvedValue({ ok: false, reason: "failed" });
    const response = await post(REPORT);
    expect(response.status).toBe(502);
  });

  it("answers 503 when the service is not configured", async () => {
    vi.mocked(createIssue).mockResolvedValue({
      ok: false,
      reason: "not-configured",
    });
    const response = await post(REPORT);
    expect(response.status).toBe(503);
  });
});
