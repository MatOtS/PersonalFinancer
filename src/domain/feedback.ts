// Rules of the feedback report (work item 013). The form, the endpoint and the
// call to GitHub all use them. What the user writes goes to a public issue, so
// the issue only holds what is listed here: no data of the user.

export const MAX_TITLE_LENGTH = 200;
export const MAX_MESSAGE_LENGTH = 65000;

export const MISSING_TYPE = "Elige el tipo de reporte";
export const MISSING_TITLE = "Escribe el título";
export const MISSING_MESSAGE = "Escribe el mensaje";
export const TITLE_TOO_LONG = "El título no puede superar los 200 caracteres";
export const MESSAGE_TOO_LONG =
  "El mensaje no puede superar los 65.000 caracteres";

export const REPORT_TYPES = ["bug", "improvement"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

// The label of each type in the repository, and who gets every issue.
export const ISSUE_LABELS: Record<ReportType, string> = {
  bug: "bug",
  improvement: "enhancement",
};
export const ISSUE_ASSIGNEE = "MatOtS";

// What the form sends, all as text.
export type ReportInput = {
  type: string;
  title: string;
  message: string;
};

export type ReportErrors = Partial<Record<keyof ReportInput, string>>;

// A checked report: the type is one of the two, the texts are cleaned.
export type Report = {
  type: ReportType;
  title: string;
  message: string;
};

export type ReportCheck = { errors: ReportErrors } | { report: Report };

// What is sent to GitHub to create the issue.
export type GithubIssue = {
  title: string;
  body: string;
  labels: string[];
  assignees: string[];
};

// Checks the whole report and reports every wrong field at once.
export function validateReport(input: ReportInput): ReportCheck {
  const errors: ReportErrors = {};
  const title = input.title.trim();
  const message = input.message.trim();
  if (title === "") errors.title = MISSING_TITLE;
  if (message === "") errors.message = MISSING_MESSAGE;
  if (!REPORT_TYPES.includes(input.type as ReportType))
    errors.type = MISSING_TYPE;
  if ([...title].length > MAX_TITLE_LENGTH) errors.title = TITLE_TOO_LONG;
  if ([...message].length > MAX_MESSAGE_LENGTH)
    errors.message = MESSAGE_TOO_LONG;

  if (Object.keys(errors).length !== 0) return { errors };
  return { report: { title, message, type: input.type as ReportType } };
}

// The page where the user was, as it goes to the issue: only the route, with no
// "?" part, and every invoice page cut to "/facturas".
export function reportPage(pathname: string): string {
  const head = pathname.split("?")[0] ?? "";
  if (head.startsWith("/facturas/")) return "/facturas";
  return head;
}

// The issue for a checked report. `today` is `yyyy-mm-dd` (Madrid) and goes to
// the body as `dd/mm/aaaa`; `page` comes from `reportPage`.
export function buildIssue(
  report: Report,
  page: string,
  today: string,
): GithubIssue {
  const sortedDate = today.split("-").reverse().join("/");
  return {
    title: report.title,
    body: `${report.message}\n\n---\nPágina: ${page}\nFecha: ${sortedDate}`,
    labels: [ISSUE_LABELS[report.type]],
    assignees: [ISSUE_ASSIGNEE],
  };
}
