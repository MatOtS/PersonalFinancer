import { describe, expect, it } from "vitest";
import type { GithubIssue } from "@/domain/feedback";
import { createIssue, ISSUES_URL } from "./issues";

const ISSUE: GithubIssue = {
  title: "El botón no responde",
  body: "Al pulsar Guardar no pasa nada.\n\n---\nPágina: /ajustes\nFecha: 30/11/2026",
  labels: ["bug"],
  assignees: ["MatOtS"],
};
const TOKEN = "test-token";

// A fake fetch that answers `answer` and records every call it receives.
function recordingFetch(answer: Response | Error) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { fakeFetch, calls };
}

describe("Without access configured", () => {
  it("does not call GitHub and says the service is not configured", async () => {
    const { fakeFetch, calls } = recordingFetch(
      new Response(null, { status: 201 }),
    );
    const result = await createIssue(ISSUE, undefined, fakeFetch);
    expect(result).toEqual({ ok: false, reason: "not-configured" });
    expect(calls).toHaveLength(0);
  });
});

describe("Sending the report", () => {
  it("posts the issue to the repository with the token", async () => {
    const { fakeFetch, calls } = recordingFetch(
      new Response(null, { status: 201 }),
    );
    await createIssue(ISSUE, TOKEN, fakeFetch);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(ISSUES_URL);
    expect(calls[0]?.init?.method).toBe("POST");
    const headers = new Headers(calls[0]?.init?.headers);
    expect(headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
  });

  it("sends the title, body, labels and assignees as JSON", async () => {
    const { fakeFetch, calls } = recordingFetch(
      new Response(null, { status: 201 }),
    );
    await createIssue(ISSUE, TOKEN, fakeFetch);
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.init?.body as string)).toEqual(ISSUE);
  });

  it("gives the request a signal that can cancel it", async () => {
    const { fakeFetch, calls } = recordingFetch(
      new Response(null, { status: 201 }),
    );
    await createIssue(ISSUE, TOKEN, fakeFetch);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.init?.signal).toBeInstanceOf(AbortSignal);
    expect(calls[0]?.init?.signal?.aborted).toBe(false);
  });

  it("is ok when GitHub creates the issue (201)", async () => {
    const { fakeFetch } = recordingFetch(new Response(null, { status: 201 }));
    const result = await createIssue(ISSUE, TOKEN, fakeFetch);
    expect(result).toEqual({ ok: true });
  });
});

describe("When the report cannot be created", () => {
  it("fails when GitHub refuses the request (4xx)", async () => {
    const { fakeFetch } = recordingFetch(new Response(null, { status: 403 }));
    const result = await createIssue(ISSUE, TOKEN, fakeFetch);
    expect(result).toEqual({ ok: false, reason: "failed" });
  });

  it("fails when GitHub is down (5xx)", async () => {
    const { fakeFetch } = recordingFetch(new Response(null, { status: 503 }));
    const result = await createIssue(ISSUE, TOKEN, fakeFetch);
    expect(result).toEqual({ ok: false, reason: "failed" });
  });

  it("fails, without throwing, when there is no connection", async () => {
    const { fakeFetch } = recordingFetch(new Error("network down"));
    const result = await createIssue(ISSUE, TOKEN, fakeFetch);
    expect(result).toEqual({ ok: false, reason: "failed" });
  });
});
