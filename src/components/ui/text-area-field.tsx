import { useId } from "react";

type TextAreaFieldProps = React.ComponentProps<"textarea"> & {
  label: string;
  error?: string;
};

// A labelled multi-line field. Same rules as `TextField`: the label is always
// visible and an error shows under the field, linked to it for screen readers.
export const TextAreaField = ({
  label,
  error,
  ...textAreaProps
}: TextAreaFieldProps) => {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`min-h-32 rounded-sm border bg-surface p-3 text-body read-only:text-text-muted ${error ? "border-negative" : "border-control-border"}`}
        {...textAreaProps}
      />
      {error && (
        <p id={errorId} className="text-small text-negative">
          {error}
        </p>
      )}
    </div>
  );
};
