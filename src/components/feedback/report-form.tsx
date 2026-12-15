import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextAreaField } from "@/components/ui/text-area-field";
import { TextField } from "@/components/ui/text-field";
import type { ReportErrors, ReportInput } from "@/domain/feedback";

// The two kinds of report. The values are the ones `validateReport` accepts.
export const TYPE_OPTIONS = [
  { value: "bug", label: "Error" },
  { value: "improvement", label: "Mejora" },
];

// The repository is public: this notice is always shown (spec 013).
export const PUBLIC_NOTICE =
  "Los reportes son públicos: no escribas datos personales ni financieros";

type ReportFormProps = {
  values: ReportInput;
  errors: ReportErrors;
  // A problem of the whole report (no session, GitHub down...), not of a field.
  failure: string | null;
  sending: boolean;
  onChange: (field: keyof ReportInput, value: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
};

// The report form: it only shows what it is given. The values, the errors and
// the sending are kept by the button that opens it, so closing the modal does
// not lose what was typed (the content of a `Modal` is removed when it closes).
export const ReportForm = ({
  values,
  errors,
  failure,
  sending,
  onChange,
  onSubmit,
  onCancel,
}: ReportFormProps) => {
  return (
    <form
      noValidate
      onSubmit={(event) => {
        // Without this the browser would submit the form and reload the page.
        event.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-small text-text-muted">{PUBLIC_NOTICE}</p>
      {failure && (
        <p role="alert" className="text-small text-negative">
          {failure}
        </p>
      )}
      <SegmentedControl
        name="report-type"
        label="Tipo"
        visibleLabel
        options={TYPE_OPTIONS}
        value={values.type}
        onChange={(value) => onChange("type", value)}
        error={errors.type}
      />
      <TextField
        label="Título (describe brevemente el caso)"
        value={values.title}
        onChange={(event) => onChange("title", event.target.value)}
        error={errors.title}
      />
      <TextAreaField
        label="Mensaje"
        value={values.message}
        onChange={(event) => onChange("message", event.target.value)}
        error={errors.message}
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={sending}>
          Enviar
        </Button>
      </div>
    </form>
  );
};
