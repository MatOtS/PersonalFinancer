"use client";

import { LightbulbIcon } from "@phosphor-icons/react/ssr";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import type { ReportErrors, ReportInput } from "@/domain/feedback";
import { failureMessage } from "./report-failure";
import { ReportForm } from "./report-form";

const EMPTY: ReportInput = { type: "", title: "", message: "" };

// The button of the sidebar and the form it opens. What was typed lives here
// and not in the form: the content of a `Modal` is removed when it closes, so
// closing and opening again must not lose it (spec 013).
export const ReportButton = () => {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<ReportInput>(EMPTY);
  const [errors, setErrors] = useState<ReportErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const toast = useToast();

  const change = (field: keyof ReportInput, value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const send = async () => {
    setSending(true);
    setFailure(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, page: pathname }),
      });
      if (response.status === 200) {
        setValues(EMPTY);
        setErrors({});
        setOpen(false);
        toast("Reporte enviado con éxito");
      } else if (response.status === 422) {
        const body = await response.json();
        setErrors({
          type: body.errors.type,
          title: body.errors.title,
          message: body.errors.message,
        });
      } else if (response.status !== 200) {
        setFailure(failureMessage(response.status));
        console.error(response.status);
      }
    } catch (error) {
      console.error(error);
      setFailure(failureMessage(null));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Button ref={button} variant="ghost" onClick={() => setOpen(true)}>
        <LightbulbIcon size={20} />
        Reportar
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Reportar"
        returnFocusTo={button}
      >
        <ReportForm
          values={values}
          errors={errors}
          failure={failure}
          sending={sending}
          onChange={change}
          onSubmit={send}
          onCancel={() => setOpen(false)}
        />
      </Modal>
    </>
  );
};
