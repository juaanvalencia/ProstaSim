// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/services/authService", () => ({ getSession: vi.fn() }));
vi.mock("../../src/services/supabase", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

import { getSession } from "../../src/services/authService";
import { supabase } from "../../src/services/supabase";
import { TutorError, askTutor } from "../../src/services/tutorService";

const invoke = supabase.functions.invoke;

// Error returned by supabase.functions.invoke when the Edge Function answers with an error status.
function functionHttpError(status, body) {
  const response = new Response(JSON.stringify(body), { status });
  return { name: "FunctionsHttpError", message: "Edge Function returned a non-2xx status code", context: response };
}

beforeEach(() => {
  vi.clearAllMocks();
  getSession.mockResolvedValue({ data: { session: { access_token: "token-1" } } });
});

describe("askTutor", () => {
  it("sends the question, the conversation and the selected case with its data to the tutor function and returns its answer", async () => {
    invoke.mockResolvedValue({ data: { answer: "El PSA es un antígeno." }, error: null });
    const onChunk = vi.fn();
    const history = [{ role: "user", text: "Hola" }];

    const reply = await askTutor({
      question: "¿Qué es el PSA?",
      history,
      caseId: "ernesto-hpb",
      caseTopic: "Hiperplasia prostática benigna",
      caseContext: "Caso ficticio de PROSTA-SIM: Hiperplasia prostática benigna.",
      onChunk,
    });

    expect(reply).toBe("El PSA es un antígeno.");
    expect(onChunk).toHaveBeenCalledWith("El PSA es un antígeno.");
    expect(invoke).toHaveBeenCalledWith("prostate-conversational-tutor", {
      body: {
        question: "¿Qué es el PSA?",
        history,
        caseId: "ernesto-hpb",
        caseTopic: "Hiperplasia prostática benigna",
        caseContext: "Caso ficticio de PROSTA-SIM: Hiperplasia prostática benigna.",
      },
      signal: undefined,
    });
  });

  it("asks to sign in when there is no session, without calling the tutor", async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    await expect(askTutor({ question: "Hola", onChunk: vi.fn() })).rejects.toEqual(
      new TutorError("Inicia sesión para usar el tutor.", 401)
    );
    expect(invoke).not.toHaveBeenCalled();
  });

  it("shows the tutor function's own error message and status", async () => {
    invoke.mockResolvedValue({ data: null, error: functionHttpError(503, { error: "El servicio del tutor aún no está configurado." }) });

    await expect(askTutor({ question: "Hola", onChunk: vi.fn() })).rejects.toEqual(
      new TutorError("El servicio del tutor aún no está configurado.", 503)
    );
  });

  it("explains when the tutor function cannot be reached", async () => {
    invoke.mockResolvedValue({ data: null, error: { name: "FunctionsFetchError", message: "Failed to send a request" } });

    await expect(askTutor({ question: "Hola", onChunk: vi.fn() })).rejects.toEqual(
      new TutorError("No fue posible contactar la función del tutor. Revisa la conexión.", 0)
    );
  });

  it("explains a lost connection", async () => {
    invoke.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(askTutor({ question: "Hola", onChunk: vi.fn() })).rejects.toEqual(
      new TutorError("No fue posible conectarse con el tutor. Revisa tu conexión.", 0)
    );
  });

  it("lets a cancelled question stop quietly", async () => {
    const abort = new DOMException("The operation was aborted.", "AbortError");
    invoke.mockRejectedValue(abort);

    await expect(askTutor({ question: "Hola", onChunk: vi.fn() })).rejects.toBe(abort);
  });

  it("reports an empty answer instead of showing nothing", async () => {
    invoke.mockResolvedValue({ data: {}, error: null });
    const onChunk = vi.fn();

    await expect(askTutor({ question: "Hola", onChunk })).rejects.toEqual(
      new TutorError("El tutor no devolvió una respuesta.", 502)
    );
    expect(onChunk).not.toHaveBeenCalled();
  });
});
