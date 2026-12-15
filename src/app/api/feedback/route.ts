import { getSignedInUser } from "@/data/auth";
import { buildIssue, reportPage, validateReport } from "@/domain/feedback";
import { todayInMadrid } from "@/domain/movements";
import { createIssue } from "@/lib/github/issues";

function readReport(value: unknown) {
  if (typeof value !== "object" || value === null) return null;
  const { type, title, message, page } = value as Record<string, unknown>;
  if (typeof type !== "string") return null;
  if (typeof title !== "string") return null;
  if (typeof message !== "string") return null;
  if (typeof page !== "string") return null;
  return { type, title, message, page };
}

// Creates an issue in GitHub from the report form. The proxy does not cover
// `/api`, so this route checks the session itself, before anything else.
// Answers: 200 `{ ok: true }`, 401 no session, 403 bad request, 422
// `{ errors }`, 502 GitHub failed, 503 the service is not configured.
export async function POST(request: Request): Promise<Response> {
  const user = await getSignedInUser();
  if (!user) return new Response("No autenticado", { status: 401 });

  const contentType = request.headers.get("Content-Type");
  if (!contentType?.startsWith("application/json"))
    return new Response(null, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 403 });
  }
  const input = readReport(body);
  if (input === null) return new Response(null, { status: 403 });

  const check = validateReport(input);
  if ("errors" in check) {
    return Response.json({ errors: check.errors }, { status: 422 });
  }

  const issue = buildIssue(
    check.report,
    reportPage(input.page),
    todayInMadrid(),
  );

  const token = process.env.GITHUB_ISSUES_TOKEN;
  const result = await createIssue(issue, token);
  if (result.ok) return Response.json({ ok: true });
  if (result.reason === "not-configured")
    return new Response(null, { status: 503 });
  return new Response(null, { status: 502 });
}
