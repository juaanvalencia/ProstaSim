import { getSession } from "./authService";

const NOT_CONNECTED_STATUSES = [404, 405];
const NOT_CONNECTED_MESSAGE =
  "El Tutor IA todavía no está conectado a un servicio de inteligencia artificial.";

export class TutorError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "TutorError";
    this.status = status;
  }
}

/**
 * Sends a question to the AI tutor and streams the reply.
 * The request goes to our own server (/api/tutor), which holds the AI key.
 * @param {{ question: string, history: {role: "user"|"assistant", text: string}[], caseId?: string | null, onChunk: (text: string) => void, signal?: AbortSignal }} params
 * @returns {Promise<string>} the complete reply
 */
export async function askTutor({ question, history, caseId = null, onChunk, signal }) {
  const {
    data: { session },
  } = await getSession();

  if (!session?.access_token) {
    throw new TutorError("Inicia sesión para usar el tutor.", 401);
  }

  let response;
  try {
    response = await fetch("/api/tutor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ question, history, caseId }),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new TutorError("No fue posible conectarse con el tutor. Revisa tu conexión.", 0);
  }

  // Until the AI backend is deployed, the host has no /api/tutor: it answers 404/405,
  // or (with a single-page-app fallback) serves index.html instead of the reply.
  const servedPage = response.headers?.get?.("content-type")?.includes("text/html");
  if (NOT_CONNECTED_STATUSES.includes(response.status) || (response.ok && servedPage)) {
    throw new TutorError(NOT_CONNECTED_MESSAGE, response.status);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new TutorError(body.error ?? "El tutor no está disponible en este momento.", response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let reply = "";

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const text = decoder.decode(value, { stream: true });
    reply += text;
    onChunk(text);
  }

  return reply;
}
