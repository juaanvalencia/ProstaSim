// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/services/authService", () => ({ getSession: vi.fn() }));

import { getSession } from "../../src/services/authService";
import { TutorError, askTutor } from "../../src/services/tutorService";

const NOT_CONNECTED = "El Tutor IA todavía no está conectado a un servicio de inteligencia artificial.";

function streamingResponse(pieces) {
  const encoder = new TextEncoder();
  return {
    ok: true,
    status: 200,
    body: new ReadableStream({
      start(controller) {
        pieces.forEach((piece) => controller.enqueue(encoder.encode(piece)));
        controller.close();
      },
    }),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  getSession.mockResolvedValue({ data: { session: { access_token: "token-1" } } });
});
afterEach(() => vi.unstubAllGlobals());

describe("askTutor", () => {
  it("sends the question with the session token and streams the reply", async () => {
    const fetchMock = vi.fn(async () => streamingResponse(["El PSA ", "es un antígeno."]));
    vi.stubGlobal("fetch", fetchMock);
    const onChunk = vi.fn();
    const history = [{ role: "user", text: "Hola" }];

    const reply = await askTutor({ question: "¿Qué es el PSA?", history, onChunk });

    expect(reply).toBe("El PSA es un antígeno.");
    expect(onChunk.mock.calls).toEqual([["El PSA "], ["es un antígeno."]]);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/tutor");
    expect(options.headers.Authorization).toBe("Bearer token-1");
    expect(JSON.parse(options.body)).toEqual({ question: "¿Qué es el PSA?", history, caseId: null });
  });

  it("sends the selected clinical case", async () => {
    const fetchMock = vi.fn(async () => streamingResponse(["ok"]));
    vi.stubGlobal("fetch", fetchMock);

    await askTutor({ question: "Explícame el caso", history: [], caseId: "ernesto-hpb", onChunk: vi.fn() });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body).caseId).toBe("ernesto-hpb");
  });

  it("asks to sign in when there is no session", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(askTutor({ question: "Hola", history: [], onChunk: vi.fn() })).rejects.toMatchObject({
      status: 401,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the server's error message", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 429, json: async () => ({ error: "Llegaste al límite" }) })));

    await expect(askTutor({ question: "Hola", history: [], onChunk: vi.fn() })).rejects.toEqual(
      new TutorError("Llegaste al límite", 429)
    );
  });

  it.each([404, 405])("explains that the AI is not connected yet when the server has no tutor (HTTP %i)", async (status) => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status, json: async () => ({}) })));

    await expect(askTutor({ question: "Hola", history: [], onChunk: vi.fn() })).rejects.toEqual(
      new TutorError(NOT_CONNECTED, status)
    );
  });

  it("explains that the AI is not connected yet when the host answers with a web page", async () => {
    const page = { ...streamingResponse(["<!doctype html>"]), headers: new Headers({ "content-type": "text/html" }) };
    vi.stubGlobal("fetch", vi.fn(async () => page));
    const onChunk = vi.fn();

    await expect(askTutor({ question: "Hola", history: [], onChunk })).rejects.toEqual(
      new TutorError(NOT_CONNECTED, 200)
    );
    expect(onChunk).not.toHaveBeenCalled();
  });

  it("explains a lost connection", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }));

    await expect(askTutor({ question: "Hola", history: [], onChunk: vi.fn() })).rejects.toThrow(
      "No fue posible conectarse con el tutor"
    );
  });
});
