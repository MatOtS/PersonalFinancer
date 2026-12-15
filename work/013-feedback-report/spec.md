# 013: Feedback report

Status: done (verified by the owner's manual QA, the green gate and the verification of the work item, 2026-12-15)
Size: feature

## Intent
The people who use the app want to tell the maintainer about a bug or an improvement without leaving it. A button in the sidebar opens a form; sending it creates an issue in the project's GitHub repository, so every report lands in the maintainer's work list.

## Examples
```gherkin
Scenario: The sidebar has a button that opens the report form
  Given the user is signed in
  When they press the report button in the sidebar
  Then a modal opens with a form to report a bug or an improvement
  And the form asks for the type, a title (label "Título (describe brevemente el caso)") and then the message
  And the form shows a fixed notice: "Los reportes son públicos: no escribas datos personales ni financieros"
  # The repository is public, so the issue and its message can be read by anyone.

Scenario: The user sends a report
  Given the report form is open
  When they choose the type (bug or improvement), write a title and a message and send it
  Then an issue is created in the GitHub repository of the project
  And the issue has the title the user wrote, the message, the page where the user was and the date (added by the app)
  And the issue has the label "bug" for a bug and "enhancement" for an improvement
  And the page is only the route of the page, without anything after the "?" (no filters or dates)
  And on an invoice page the route is cut to "/facturas", without the invoice identifier
  And the issue is assigned to the GitHub user MatOtS (the maintainer)
  And the issue has no data of the user (no name, no email, no id)
  And the modal closes and a green success toast with the text "Reporte enviado con éxito" shows for 3 seconds
# Same toast as the quick movement entry (003/004): green, 3 seconds, only the text changes.

Scenario: The type, the title and the message are required
  Given the report form is open
  When the user tries to send it with the type, the title or the message empty
  Then nothing is sent, the modal stays open and each field that is empty shows its error
  And the errors are "Elige el tipo de reporte", "Escribe el título" and "Escribe el mensaje"
  # Same rule as the other forms. The owner: a report needs a type, a title and a message, no minimum length. Spaces at the ends are trimmed first, as in the other forms: a message of only spaces counts as empty.

Scenario: The title has a maximum length
  Given the report form is open
  When the title has more than 200 characters
  Then nothing is sent, the modal stays open and the title field shows "El título no puede superar los 200 caracteres"
  # A title of exactly 200 characters is accepted. Text confirmed by the owner.

Scenario: The message has a maximum length
  Given the report form is open
  When the message has more than 65.000 characters (the practical limit of a GitHub issue body is 65.536, and the app adds the type, the page and the date)
  Then nothing is sent, the modal stays open and the message field shows "El mensaje no puede superar los 65.000 caracteres"
  # Owner: "tope práctico de GitHub", 65.000 confirmed (room for the data the app adds). A message of exactly 65.000 is accepted.

Scenario: GitHub cannot be reached or refuses the report
  Given the report form is open with a valid type, title and message
  When the report cannot be created (GitHub is down, there is no connection, or it refuses the request)
  Then nothing is lost: the modal stays open with the type, the title and the message as they were
  And the form shows "No se pudo enviar el reporte. Inténtalo de nuevo más tarde"

Scenario: The report service is not configured
  Given the report form is open with a valid type, title and message
  And the app has no access configured to create issues
  When the user sends the report
  Then the modal stays open with the type, the title and the message as they were
  And the form shows "El servicio de reportes no está configurado", a different message from the one above
  # Owner: "mensaje acorde". The text "El servicio de reportes no está configurado" confirmed by the owner.

Scenario: The session ended while the user was writing the report
  Given the report form is open with a valid type, title and message
  And the session of the user has ended
  When the user sends the report
  Then no issue is created
  And the modal stays open with the type, the title and the message as they were
  And the form shows "Tu sesión ha terminado. Vuelve a iniciar sesión"

Scenario: Closing the form without sending keeps what was written
  Given the report form is open and the user has written something (type, title or message)
  When they close it without sending (with the close button, with Escape or by clicking outside)
  And they open it again without reloading the page
  Then the type, the title and the message are as they left them

Scenario: Reloading the page loses an unsent report
  Given the user closed the form without sending it, with something written
  When they reload the page and open the form
  Then the form is empty, with no type chosen

Scenario: After a report is sent the form is empty
  Given the user sent a report successfully
  When they open the form again
  Then it is empty, with no type chosen

Scenario: The text of the user is sent as it was written
  Given the report form is open
  When the title or the message has mentions (@name), links or Markdown
  Then the issue has them exactly as written, without changes
  # Owner: "se envia tal cual". GitHub reads Markdown in the issue, so a mention can notify that person.

Scenario: The report form works with the keyboard alone
  Given the user is on any page of the app
  When they reach the report button in the sidebar with Tab and press Enter or Space
  Then the modal opens and the focus goes into it, and every field and button can be reached with Tab
  And Escape closes it and the focus goes back to the report button
  And after a report is sent successfully the focus also goes back to the report button
  # Owner: the same as the quick movement entry.

Scenario: A report is not sent twice by double clicking
  Given the report form is open with a valid type, title and message
  When the user presses send twice in a row
  Then only one issue is created
  And the send button is disabled while the report is being sent
  # Owner: only protection against the double click, no limit of reports per user or per time.
```

## Non-functional
- No data of the user in the issue (principle 5).
- UI in Spanish (principle 6).
- Operable with the keyboard alone, and the focused element is visible (as in the quick movement entry).
- Zero console errors.

## Manual checks
- Visual check of the button and the modal at 1280 px, light and dark.
- A real report sent to the repository.

## Out of scope
- A limit of reports per user or per time (owner decision: only the double click is prevented).
- Screenshots or file attachments (owner decision).
- Data of the user in the report (owner decision).

## Parked questions
- None.

## Rules

