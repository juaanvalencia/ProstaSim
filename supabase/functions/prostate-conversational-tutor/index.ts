import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const MAX_BODY_CHARS = 30_000;
const MAX_HISTORY = 10;
const MAX_CASE_CONTEXT_CHARS = 8_000;

const systemPrompt = `Eres el tutor conversacional educativo de PROSTA-SIM. Responde siempre en español, con claridad y de forma útil para un estudiante.

REGLAS:
- Ayuda a comprender anatomía, fisiología, conceptos clínicos y el razonamiento educativo de los casos de PROSTA-SIM.
- Explica paso a paso cuando te pregunten por el razonamiento; puedes guiar con preguntas y pistas antes de dar una explicación completa.
- Si recibes el CASO SELECCIONADO, usa sus datos (son ficticios, de PROSTA-SIM) para explicar el razonamiento del caso: por qué se piden o no ciertas pruebas, cómo se interpretan sus resultados y por qué cada respuesta correcta lo es. No inventes síntomas, resultados, antecedentes ni detalles que no estén en esos datos.
- Si solo recibes el tema de un caso, úsalo como contexto general; si faltan datos, dilo y pide que compartan el fragmento educativo pertinente.
- No diagnostiques a personas ni interpretes estudios reales. No recomiendes tratamientos personalizados. Si preguntan por una situación real, recomienda consultar a un profesional de salud.
- No solicites nombres, identificadores ni datos de pacientes.
- Si no conoces algo con suficiente certeza, dilo y orienta al estudiante a verificarlo con su material de clase.
- Mantén las respuestas concisas salvo que pidan más detalle. Usa listas breves cuando ayuden.`;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getPublicKey() {
  const legacyKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (legacyKey) return legacyKey;

  const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (!keys) return null;
  try {
    return JSON.parse(keys).default ?? null;
  } catch {
    return null;
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Método no permitido." }, 405);
  }

  const authorization = request.headers.get("Authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publicKey = getPublicKey();
  if (!authorization || !supabaseUrl || !publicKey) {
    return jsonResponse({ error: "Inicia sesión para usar el tutor." }, 401);
  }

  const userClient = createClient(supabaseUrl, publicKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return jsonResponse({ error: "La sesión no es válida. Vuelve a iniciar sesión." }, 401);
  }

  const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiApiKey) {
    return jsonResponse({ error: "El servicio del tutor aún no está configurado." }, 503);
  }

  let body: { question?: unknown; history?: unknown; caseTopic?: unknown; caseContext?: unknown };
  try {
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_CHARS) {
      return jsonResponse({ error: "La conversación es demasiado larga. Inicia un chat nuevo." }, 413);
    }
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "La solicitud no tiene un formato válido." }, 400);
  }

  const question = typeof body.question === "string" ? body.question.trim().slice(0, 1000) : "";
  if (!question) {
    return jsonResponse({ error: "Escribe una pregunta para el tutor." }, 400);
  }

  const history = Array.isArray(body.history)
    ? body.history.slice(-MAX_HISTORY).flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const entry = item as { role?: unknown; text?: unknown };
        if ((entry.role !== "user" && entry.role !== "assistant") || typeof entry.text !== "string") return [];
        const text = entry.text.trim().slice(0, 3000);
        if (!text) return [];
        return [{ role: entry.role === "assistant" ? "model" : "user", parts: [{ text }] }];
      })
    : [];
  const caseTopic = typeof body.caseTopic === "string" ? body.caseTopic.trim().slice(0, 160) : "";
  // The app sends the case's own data (fictional), so the tutor can explain its reasoning.
  const caseContext = typeof body.caseContext === "string"
    ? body.caseContext.trim().slice(0, MAX_CASE_CONTEXT_CHARS)
    : "";
  const topicContext = caseContext
    ? `\n\nCASO SELECCIONADO (ficticio, de PROSTA-SIM):\n${caseContext}`
    : caseTopic
      ? `\n\nTEMA DEL CASO SELECCIONADO: ${caseTopic}. El nombre del tema no aporta otros datos del caso.`
      : "";

  const model = Deno.env.get("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL;
  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": geminiApiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: `${systemPrompt}${topicContext}` }] },
          contents: [
            ...history,
            { role: "user", parts: [{ text: question }] },
          ],
          generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
        }),
      },
    );
  } catch {
    return jsonResponse({ error: "No se pudo conectar con el servicio del tutor." }, 502);
  }

  if (!geminiResponse.ok) {
    console.error("Gemini conversational tutor returned status", geminiResponse.status);
    return jsonResponse({ error: "El servicio del tutor no pudo generar una respuesta." }, 502);
  }

  let responseBody: { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  try {
    responseBody = await geminiResponse.json();
  } catch {
    return jsonResponse({ error: "No se pudo leer la respuesta del tutor." }, 502);
  }

  const answer = responseBody.candidates
    ?.flatMap((candidate) => candidate.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("\n")
    .trim();
  if (!answer) {
    return jsonResponse({ error: "El tutor no devolvió una respuesta." }, 502);
  }

  return jsonResponse({ answer });
});
