import type { GithubIssue } from "@/domain/feedback";
import { createFetchWithTimeout } from "@/lib/supabase/fetch-with-timeout";

// Where the reports go: the repository of the project (fixed in the code).
export const GITHUB_OWNER = "MatOtS";
export const GITHUB_REPO = "PersonalFinancer";
export const ISSUES_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/issues`;

// How long GitHub may take to answer before the report counts as failed.
export const ISSUE_TIMEOUT_MS = 15_000;

export type CreateIssueResult =
  { ok: true } | { ok: false; reason: "not-configured" | "failed" };

// Creates the issue in GitHub. `token` is the secret GITHUB_ISSUES_TOKEN (it may
// be missing: then nothing is sent). `fetchImpl` lets the tests replace the
// network. It never throws: every problem comes back as `{ ok: false }`.
export async function createIssue(
  issue: GithubIssue,
  token: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<CreateIssueResult> {
  if (!token) return { ok: false, reason: "not-configured" };
  try {
    const fetchWithTimeout = createFetchWithTimeout(
      ISSUE_TIMEOUT_MS,
      fetchImpl,
    );
    const response = await fetchWithTimeout(ISSUES_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(issue),
    });
    if (!response.ok) {
      console.error("GitHub responded with: ", response.status);
      return { ok: false, reason: "failed" };
    }
  } catch (error) {
    // Only the error is logged: the token and the report text never are.
    console.error("GitHub issue could not be created:", error);
    return { ok: false, reason: "failed" };
  }
  return { ok: true };
}
