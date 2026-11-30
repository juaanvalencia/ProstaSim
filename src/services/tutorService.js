import { getSession } from "./authService";
import { supabase } from "./supabase";

export class TutorError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "TutorError";
    this.status = status;
  }
}

/**
 * Sends a conversational tutor question to the authenticated Supabase Edge Function.
 * @param {{ question: string, history: {role: "user"|"assistant", text: string}[], caseId?: string|null, caseTopic?: string|null, caseContext?: string|null, onChunk: (text: string) => void, signal?: AbortSignal }} params
 * @returns {Promise<string>}
 */
export async function askTutor({
  question,
  history = [],
  caseId = null,
  caseTopic = null,
  caseContext = null,
  onChunk,
  signal,
}) {
  const {
    data: { session },
  } = await getSession();

  if (!session?.access_token) {
    throw new TutorError("Inicia sesión para usar el tutor.", 401);
  }

  let result;
  try {
    result = await supabase.functions.invoke("prostate-conversational-tutor", {
      body: { question, history, caseId, caseTopic, caseContext },
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new TutorError("No fue posible conectarse con el tutor. Revisa tu conexión.", 0);
  }

  const { data, error } = result;
  if (error) {
    if (error.context && typeof error.context.clone === "function") {
      const details = await error.context.clone().json().catch(() => null);
      throw new TutorError(
        details?.error || error.message || "El tutor no está disponible en este momento.",
        error.context.status,
      );
    }
    if (error?.name === "FunctionsFetchError" || error?.name === "FunctionsRelayError") {
      throw new TutorError("No fue posible contactar la función del tutor. Revisa la conexión.", 0);
    }
    throw new TutorError(error.message || "El tutor no está disponible en este momento.", 0);
  }

  if (!data?.answer || typeof data.answer !== "string") {
    throw new TutorError("El tutor no devolvió una respuesta.", 502);
  }

  onChunk?.(data.answer);
  return data.answer;
}
