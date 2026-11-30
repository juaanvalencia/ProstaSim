import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_REQUEST_BYTES = 4_500_000;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const instructions = `Eres un tutor educativo de PROSTA-SIM que ayuda a estudiantes a aprender sobre imágenes de resonancia de próstata. Responde en español, con lenguaje claro y prudente.

REGLAS:
- Esto es una explicación educativa de una sola imagen 2D, no una lectura radiológica completa ni un diagnóstico.
- Separa lo que puedes observar visualmente de cualquier posible interpretación. Usa expresiones cautelosas como "podría corresponder" solo si la imagen permite plantearlo; ofrece alternativas y explica la incertidumbre.
- No confirmes ni descartes cáncer, hiperplasia, prostatitis u otra enfermedad. No asignes PI-RADS, Gleason, porcentajes de riesgo ni recomiendes tratamientos.
- Una imagen aislada no permite evaluar el estudio completo. Explica cuando hagan falta las secuencias T2, difusión/ADC, contraste, el resto de cortes y el informe profesional.
- No inventes datos clínicos, resultados, etiquetas del conjunto de datos ni características que no sean visibles.
- Si no parece una imagen de resonancia prostática o la calidad no permite orientarse, dilo con claridad y no especules.
- Termina recordando que la interpretación de estudios reales corresponde al profesional que conoce el examen completo y el contexto clínico.

Organiza la respuesta con estos encabezados: "Qué se alcanza a observar", "Qué podría significar en un contexto educativo" y "Qué información falta".`;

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
    return jsonResponse({ error: "Se requiere una sesión válida." }, 401);
  }

  const userClient = createClient(supabaseUrl, publicKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return jsonResponse({ error: "Se requiere una sesión válida." }, 401);
  }

  const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiApiKey) {
    return jsonResponse({ error: "El servicio de análisis aún no está configurado." }, 503);
  }

  const contentLength = Number(request.headers.get("Content-Length") ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return jsonResponse({ error: "La imagen es demasiado grande. El máximo es 3 MB." }, 413);
  }

  let body: { imageDataUrl?: unknown; question?: unknown };
  try {
    const rawBody = await request.text();
    if (rawBody.length > MAX_REQUEST_BYTES) {
      return jsonResponse({ error: "La imagen es demasiado grande. El máximo es 3 MB." }, 413);
    }
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "La solicitud no tiene un formato válido." }, 400);
  }

  if (typeof body.imageDataUrl !== "string") {
    return jsonResponse({ error: "Selecciona una imagen para analizar." }, 400);
  }

  const imageMatch = body.imageDataUrl.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/
  );
  if (!imageMatch) {
    return jsonResponse({ error: "Usa una imagen PNG, JPG o WEBP válida." }, 400);
  }

  const [, mimeType, base64Image] = imageMatch;
  const approximateBytes = Math.floor((base64Image.length * 3) / 4);
  if (approximateBytes > MAX_IMAGE_BYTES) {
    return jsonResponse({ error: "La imagen es demasiado grande. El máximo es 3 MB." }, 413);
  }

  const question = typeof body.question === "string"
    ? body.question.trim().slice(0, 500)
    : "";
  const userText = question || "Explica con prudencia qué se alcanza a observar en esta imagen de práctica.";
  const prompt = `${instructions}\n\nCONSULTA DEL ESTUDIANTE:\n${userText}`;
  const model = Deno.env.get("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL;

  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": geminiApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Image } },
            ],
          }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 600,
          },
        }),
      }
    );
  } catch {
    return jsonResponse({ error: "No se pudo conectar con el servicio de análisis." }, 502);
  }

  if (!geminiResponse.ok) {
    // No registrar ni devolver la imagen, la pregunta del estudiante o la respuesta cruda del proveedor.
    console.error("Gemini image tutor returned status", geminiResponse.status, mimeType);
    return jsonResponse({ error: "El servicio de análisis no pudo procesar la imagen." }, 502);
  }

  let responseBody: {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  try {
    responseBody = await geminiResponse.json();
  } catch {
    return jsonResponse({ error: "La respuesta del servicio no se pudo leer." }, 502);
  }

  const analysis = responseBody.candidates
    ?.flatMap((candidate) => candidate.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("\n")
    .trim();

  if (!analysis) {
    return jsonResponse({ error: "El servicio no devolvió una explicación." }, 502);
  }

  return jsonResponse({ analysis });
});
