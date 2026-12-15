import { describe, expect, it } from "vitest";
import { failureMessage } from "./report-failure";

const TRY_LATER = "No se pudo enviar el reporte. Inténtalo de nuevo más tarde";

describe("The form says why the report was not sent", () => {
  it("asks to sign in again when the session ended (401)", () => {
    const failMsg = failureMessage(401);
    expect(failMsg).toBe("Tu sesión ha terminado. Vuelve a iniciar sesión");
  });

  it("says the user has no permission (403)", () => {
    const failMsg = failureMessage(403);
    expect(failMsg).toBe("No tienes permiso para esta acción");
  });

  it("says to try again later when GitHub failed (502)", () => {
    const failMsg = failureMessage(502);
    expect(failMsg).toBe(TRY_LATER);
  });

  it("says to try again later when there was no response", () => {
    const failMsg = failureMessage(null);
    expect(failMsg).toBe(TRY_LATER);
  });

  it("says the service is not configured (503)", () => {
    const failMsg = failureMessage(503);
    expect(failMsg).toBe("El servicio de reportes no está configurado");
    expect(failMsg).not.toBe(TRY_LATER);
  });

  it("gives a generic message for any other status", () => {
    const failMsg = failureMessage(500);
    expect(failMsg).toBe("Ha ocurrido un error, revisa la consola");
  });
});
