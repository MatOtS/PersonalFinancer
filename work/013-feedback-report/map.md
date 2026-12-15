# Map 013: Feedback report

Spec: `work/013-feedback-report/spec.md`

## Explored context
- The modal pattern exists: `src/components/movements/new-movement-button.tsx` (button + `Modal` + `useToast`, focus back to the button through `returnFocusTo`). `Modal` (`src/components/ui/dialog.tsx`) unmounts its content when closed, so what the user typed must live in the component that holds the button, not in the form.
- `ToastProvider` wraps the whole protected layout (`src/app/(app)/layout.tsx`), so the `Sidebar` can use `useToast` through a client component. The toast is green and lasts 3 s (`toast.tsx`, `timeout={3000}`).
- The sidebar (`src/components/shell/sidebar.tsx`) is a Server Component; its bottom block (`mt-auto`) holds `ThemeControl`, the email and `SignOutButton`.
- The proxy (`src/proxy.ts`) redirects any request without a session, including Server Actions (backlog 30). Its matcher excludes `/api`, so an API route is not intercepted: it checks the session itself with `getSignedInUser` (`src/data/auth.ts`), as `src/app/api/invoices/[id]/pdf/route.tsx` does.
- Rules of validation live in `src/domain` as pure functions with tests next to them (`names.ts` is the sibling: `cleanName`, `validateName`, characters counted with `[...text].length`). Dates in Madrid: `todayInMadrid` (`src/domain/movements.ts`).
- Design system: `TextField` (label always visible, error under the field), `SegmentedControl` (type chosen with radio buttons, `error` prop). There is no multi-line field.
- CSP: `default-src 'self'`; the browser only calls its own origin (`/api/feedback`); GitHub is called from the server.
- No data model change, no new dependency (so no ADR). The only new configuration is the secret `GITHUB_ISSUES_TOKEN`.
- Knowledge gate: owner chose `core` for this work item (project level stays `off`). Ramp: tech profile has Next.js, Vitest and Playwright at `basic`, attributes at level 1 -> a solved example of similar code before each new piece, one small `TODO(human)` at a time, hints after each attempt.

## Change map
| File | Action | Functions and signatures | Scenarios |
|---|---|---|---|
| `src/domain/feedback.ts` | create | `MAX_TITLE_LENGTH = 200`, `MAX_MESSAGE_LENGTH = 65000`; `validateReport(input: ReportInput): { errors: ReportErrors } \| { report: Report }`; `reportPage(pathname: string): string`; `buildIssue(report: Report, page: string, today: string): GithubIssue` (title, body, labels, assignee); the Spanish messages as constants | required fields, title max, message max, text as written, page (route only, invoice cut), issue content, no user data |
| `src/domain/feedback.test.ts` | create | one test per rule and boundary (200 / 201, 65.000 / 65.001, spaces only, `/facturas/123` -> `/facturas`, `?from=` removed, labels, assignee, body layout) | same |
| `src/lib/github/issues.ts` | create | `createIssue(issue: GithubIssue, token: string \| undefined, fetchImpl = fetch): Promise<CreateIssueResult>`; `CreateIssueResult = { ok: true } \| { ok: false, reason: "not-configured" \| "failed" }`; owner, repo and assignee as constants; 15 s timeout | not configured, GitHub fails, sends the report |
| `src/lib/github/issues.test.ts` | create | fake `fetch`: request (URL, headers, body), 201 ok, 4xx and 5xx, network error, timeout, no token (no call) | same |
| `src/app/api/feedback/route.ts` | create | `POST(request: Request)`: needs `application/json`; `getSignedInUser` (401 "Tu sesión ha terminado…"); `validateReport` again (422 with errors per field); `reportPage`, `todayInMadrid`, `buildIssue`, `createIssue` with `process.env.GITHUB_ISSUES_TOKEN`; 200 `{ ok: true }`, 503 not configured, 502 failed | session ended, server repeats validation, no user data, GitHub fails, not configured |
| `src/app/api/feedback/route.test.ts` | create | mocks of `getSignedInUser` and `createIssue`; each status; the issue sent has no user data | same |
| `src/components/ui/text-area-field.tsx` | create | `TextAreaField` (same label, error and ids as `TextField`, `<textarea>`) | form fields |
| `src/components/feedback/report-form.tsx` | create | `ReportForm({ values, errors, message, sending, onChange, onSubmit, onCancel })`: `SegmentedControl` (Error / Mejora), `TextField` title "Título (describe brevemente el caso)", `TextAreaField` message, fixed public notice, "Enviar" disabled while sending | opens with the form, required fields, double click |
| `src/components/feedback/report-button.tsx` | create | `ReportButton()`: state of the typed values (kept while closed), `Modal`, `fetch("/api/feedback")` with `usePathname()`, maps 401 / 422 / 502 / 503 / network error to messages, success: clear the state, close, `toast("Reporte enviado con éxito")` | all UI scenarios |
| `src/components/shell/sidebar.tsx` | modify | adds `<ReportButton />` at the top of the bottom block, above `ThemeControl` and the email | button in the sidebar, keyboard |
| `.env.example`, `docs/architecture.md`, `docs/deploy.md` | modify | document `GITHUB_ISSUES_TOKEN` (optional, secret, never public) and the endpoint | non-functional |
| `tests/e2e/feedback.spec.ts` | create | browser-level mock of `/api/feedback` (success, 401, 422, 502, 503), double click (one request), keyboard, unsent text kept and lost on reload | UI scenarios |
| `tests/e2e/shell.spec.ts`, `tests/e2e/keyboard.spec.ts` | modify | the new button enters the Tab order after "Ajustes" | keyboard |

## Slices
Each slice: at most 200 changed lines, in dependency order; about one hour each in `core`.
- [x] **S1. Rules of the report (domain).** Scenarios: required fields, title max, message max, text as written, page, issue content. Files: `src/domain/feedback.ts`, `src/domain/feedback.test.ts`.
  - Done when: the unit tests of every rule and boundary are green and `npm run check` passes.
- [x] **S2. The call to GitHub.** Scenarios: sends the report, GitHub fails, not configured. Files: `src/lib/github/issues.ts`, `src/lib/github/issues.test.ts`.
  - Done when: tests with a fake `fetch` prove the request (URL, headers, body with labels and assignee), the two failures and that nothing is called without a token.
- [x] **S3. The endpoint.** Scenarios: session ended, validation repeated on the server, no user data, GitHub fails, not configured. Files: `src/app/api/feedback/route.ts`, `route.test.ts`.
  - Done when: route tests are green for every status and the issue sent has no user data.
- [x] **S4. The button and the form.** Scenarios: opens with the form, required fields (displayed), double click, keeps what was written, empty after sending or reloading, success toast, keyboard. Files: `text-area-field.tsx`, `report-form.tsx`, `report-button.tsx`, `sidebar.tsx`, `.env.example`.
  - Done when: unit tests of the form pass, and the button works in the browser at 1280 px, light and dark, with zero console errors. If it goes over 200 lines, split it into the form (S4a) and the button with the sidebar (S4b).
- [x] **S5. Browser tests and documentation.** Scenarios: all UI scenarios in the browser. Files: `tests/e2e/feedback.spec.ts`, `shell.spec.ts`, `keyboard.spec.ts`, `docs/architecture.md`, `docs/deploy.md`.
  - Done when: `npm run check`, `npm run test:e2e` (also with `CI=1`) are green; manual: a real report from the app creates the issue (needs the token in Vercel).

## Data
None. No migration, no stored data. The secret `GITHUB_ISSUES_TOKEN` lives in `.env.local` and in Vercel (Production), never in the repository.

## Decisions
| Decision point | Type | Decided | Discarded alternatives | Reason (the user's words) | Decided by |
|---|---|---|---|---|---|
| Talk to GitHub | one-way | Node `fetch` against the GitHub REST API, no library | `@octokit/rest` | "D1 con fetch usando la API de Github" | owner |
| How the report reaches the server | one-way | An API route (`/api/feedback`) that checks the session itself | A Server Action (needs a change in the proxy that affects 003 and 004) | "la menos costosa de hacer" | owner |
| Access to GitHub | one-way | Secret `GITHUB_ISSUES_TOKEN`, fine-grained token for this repository with Issues read and write; owner/repo (`MatOtS/PersonalFinancer`) and assignee (`MatOtS`) fixed in the code | Variables for owner and assignee; the name `GITHUB_TOKEN` | "la primera opción, el dueño y el asignado fijos en el codigo", "vamos con GITHUB_ISSUES_TOKEN" | owner |
| Where the code lives | reversible | Validation in `src/domain/feedback.ts`; GitHub call in `src/lib/github/`; route in `src/app/api/feedback/`; components in `src/components/feedback/` | Everything in `src/data` | "acepto d4" | owner |
| Button | reversible | Text "Reportar", `LightbulbIcon`, modal title "Reportar"; top of the bottom block of the sidebar, above the theme control and the email | In the menu list; between theme control and email | "Reportar, el icono ... de idea", "b pero no entre el control de tema y el email, arriba del email" | owner |
| How the flow is tested | reversible | Unit tests with a fake `fetch`; e2e with the browser intercepting `/api/feedback`; the real issue is a manual check | Unit tests only plus one e2e for "not configured" | "p1 A" | owner |
| Wait for GitHub | reversible | 15 seconds, then "No se pudo enviar el reporte…" | 5 s, 10 s | "p2 15 segundos" | owner |
| Body of the issue | reversible | The message as written, then `---`, `Página: <route>`, `Fecha: dd/mm/aaaa` (Madrid) | Data first, then the message | "p3 a" | owner |
| Timeout of the GitHub call | reversible | Reuse `createFetchWithTimeout` (`src/lib/supabase/fetch-with-timeout.ts`) with 15 s from `createIssue` | Own `AbortSignal` inside `createIssue` | "A" | owner |
| Bad request to the endpoint | reversible | A `Content-Type` that is not `application/json`, or a body that is not valid JSON or not an object with `type`, `title`, `message` and `page` as texts, answers 403 with no body and creates nothing | Other codes (400, 415) | "que devuelva 403, y nada más, no quiero gastar tiempo en algo así" | owner |
| Order of the checks in the endpoint | reversible | Session first (401), then content type and body (403), then validation (422), then GitHub (200, 502, 503) | Body first | Existing: the session check is the first line of the route (Risks of this map) | owner (map approved) |
| Size of S4 | reversible | S4 stays as one slice (about 335 changed lines, over the 200-line budget); no split into S4a and S4b | Split into the form (S4a) and the button with the sidebar (S4b) | "No, sin corte todo en S4, da igual el tamaño" | owner |
| Messages of the form for a failed request | reversible | In `src/components/feedback/report-failure.ts`, a pure function from the response status (or no status for a network failure) to the text shown as `failure`: 401, 502 and network failure, and 503 as in the spec; 403 "No tienes permiso para esta acción"; any other status "Ha ocurrido un error, revisa la consola", and the caller logs it with `console.error` | Reuse one of the three spec messages for the rest | "el 403 podemos poner 'no tienes permiso para esta acción' / para el resto, mensaje genérico de 'ha ocurrido un error, revisa la consola', y hacemos un console.error del error" | owner |
| Tests of `ReportButton` | reversible | Unit tests only for the status-to-message function; the whole flow with a mocked `fetch` is covered by the browser tests of S5 | Also a component test with a mocked `fetch` | "solo el mapa de códigos a mensajes" | owner |
| Failure shown while sending again | reversible | The `failure` message is cleared as soon as a new sending starts (before the response) | Keep it visible until the new response arrives | "desaparece cuando empieza el nuevo envío" | owner |
| Which statuses are logged | reversible | `ReportButton` writes `console.error(response.status, ...)` for every status that is not 200 or 422 (the known 401, 403, 502 and 503 included), not only the unknown ones; supersedes the narrower rule in "Messages of the form for a failed request" | Log only the statuses that `failureMessage` does not know | "lo mantengo como está" | owner |
| Where the Artificer v0.5 upgrade goes | reversible | The changes of `/artificer-upgrade` (`STATUS.md`, project `CLAUDE.md`, the heading of the 013 spec) go in the same work item and PR as 013, not in a separate `chore/` PR | A separate `chore/artificer-upgrade-v0.5` PR from `main` | "metemos lo del upgrade de Artificer en la 013" | owner |
| Field errors while sending again | reversible | `ReportButton` does not clear `errors` when a new sending starts; they are replaced by the next 422 or emptied by a success | Clear `errors` together with `failure` at the start of each sending | "dejamos eso" (after seeing the 502 message in the form) | owner |
| Console watch in the report tests | reversible | Only the happy path and the keyboard test of `feedback.spec.ts` use `watchConsole`/`expectNoConsoleErrors`; the failure tests do not, because `ReportButton` writes `console.error` and the browser logs the failed request by itself | Watch the console in every test and filter those messages | "si, hacemos así" | owner |
| Level for this work | framework setting | `core`, sessions of about one hour | stay in `off` | "vamos a hacerlo en core, ... sesiones de aprox 1 hora" | owner |

Existing decisions that apply: ADR-20 (Base UI `Modal` and toast), dates in Europe/Madrid, principles 3 (logic apart from the UI), 4 (tests as a gate), 5 (no user data in the issue; the repository is public) and 6 (UI in Spanish), the conventions of `src/app/api/invoices/[id]/pdf/route.tsx` (session checked in the route).
Revisited: none. The proxy and backlog 30 are not touched.

## Risks
- **Session is only checked in the route** (the proxy skips `/api`): a missing check would let anyone create issues. Mitigated: the check is the first line of the route and has a test; the route also requires `Content-Type: application/json`, which a cross-site form cannot send.
- **Public repository:** whatever the user writes is public and GitHub reads Markdown, so a `@mention` notifies that person (the owner chose "tal cual"). Mitigated with the fixed notice in the form.
- **The token:** a leaked token can create issues. It must be fine-grained, limited to this repository and Issues only. If `GITHUB_ISSUES_TOKEN` is missing, the app keeps working and only the report says it is not configured.
- **Typed text is lost if the closed state is kept in the form:** the content of `Modal` unmounts, so the state must live in `ReportButton`. A test covers closing and opening again.
- **Double sending:** the button disables while sending, but a slow response plus a second attempt after an error creates a second issue only if the first reached GitHub. Accepted (owner: only the double click is protected).
- **Existing browser tests:** the new button changes the Tab order of `shell.spec.ts` and `keyboard.spec.ts` (S5).
