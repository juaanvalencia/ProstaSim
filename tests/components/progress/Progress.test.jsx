// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Same object on every render, like the real context's user state.
const auth = vi.hoisted(() => ({ user: { id: "user-1" } }));
vi.mock("../../../src/context/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("../../../src/services/clinicalCasesService", () => ({ getCaseAttempts: vi.fn() }));
vi.mock("../../../src/services/evaluationProgressService", () => ({ getEvaluationAttempts: vi.fn() }));

import { getCaseAttempts } from "../../../src/services/clinicalCasesService";
import { getEvaluationAttempts } from "../../../src/services/evaluationProgressService";
import { caseTemplates } from "../../../src/components/clinicalCases/data/casesData";
import Progress from "../../../src/components/progress/Progress.jsx";

const TOTAL_CASES = caseTemplates.length;
const ok = (data) => Promise.resolve({ data, error: null });

function renderProgress() {
  const onNavigate = vi.fn();
  render(<Progress onNavigate={onNavigate} />);
  return { user: userEvent.setup(), onNavigate };
}

// Text of the summary card with the given label.
const stat = (label) => screen.getByText(label, { selector: ".progress-stat-top span" }).closest("article").textContent;
const historyCard = (title) => screen.getByRole("heading", { level: 3, name: title }).closest("section");

beforeEach(() => {
  vi.clearAllMocks();
  getCaseAttempts.mockReturnValue(ok([]));
  getEvaluationAttempts.mockReturnValue(ok([]));
});
afterEach(cleanup);

describe("Progress", () => {
  it("reads only the attempts of the signed-in student", async () => {
    renderProgress();

    await screen.findAllByText(/aquí verás|aparecerá en esta lista/);
    expect(getCaseAttempts).toHaveBeenCalledWith("user-1");
    expect(getEvaluationAttempts).toHaveBeenCalledWith("user-1");
  });

  it("shows a loading message until the results arrive", () => {
    getCaseAttempts.mockReturnValue(new Promise(() => {}));
    getEvaluationAttempts.mockReturnValue(new Promise(() => {}));

    renderProgress();

    expect(screen.getAllByText("Cargando tus resultados...")).toHaveLength(2);
  });

  it("invites a new student to start and takes them to each module", async () => {
    const { user, onNavigate } = renderProgress();

    await user.click(await screen.findByRole("button", { name: /Ir a casos clínicos/ }));
    await user.click(screen.getByRole("button", { name: /Ir a evaluaciones/ }));

    expect(stat("Casos clínicos")).toContain(`0 / ${TOTAL_CASES}`);
    expect(stat("Nota promedio")).toContain("Aún sin resultados");
    expect(onNavigate.mock.calls).toEqual([["Casos clínicos"], ["Evaluaciones"]]);
  });

  it("summarizes the clinical case attempts", async () => {
    getCaseAttempts.mockReturnValue(ok([
      { id: "a1", case_id: "ernesto-hpb", score: 60, completed_at: "2026-11-22T15:00:00Z" },
      { id: "a2", case_id: "ernesto-hpb", score: 90, completed_at: "2026-11-23T15:00:00Z" },
      { id: "a3", case_id: "luis-control", score: 30, completed_at: "2026-11-24T15:00:00Z" },
    ]));

    renderProgress();
    await within(historyCard("Casos clínicos")).findByText("90%");

    expect(stat("Casos clínicos")).toContain(`2 / ${TOTAL_CASES}`);
    expect(stat("Casos clínicos")).toContain("3 intentos registrados");
    expect(stat("Promedio en casos")).toContain("60%");
    expect(screen.getByRole("progressbar", { name: "Casos clínicos completados" }).getAttribute("aria-valuenow"))
      .toBe(String(Math.round((2 / TOTAL_CASES) * 100)));
    expect(within(historyCard("Casos clínicos")).getAllByText("Hiperplasia prostática benigna")).toHaveLength(2);
  });

  it("summarizes the evaluation grades", async () => {
    getEvaluationAttempts.mockReturnValue(ok([
      { id: "e1", correct_answers: 10, total_questions: 10, grade: 5, completed_at: "2026-11-29T15:00:00Z" },
      { id: "e2", correct_answers: 5, total_questions: 10, grade: "3.0", completed_at: "2026-11-28T15:00:00Z" },
    ]));

    renderProgress();
    const card = historyCard("Evaluaciones");
    await within(card).findByText(/10\/10 correctas/);

    expect(stat("Evaluaciones")).toContain("2intentos completados");
    expect(stat("Nota promedio")).toContain("4.0 / 5.0");
    expect(screen.getByRole("progressbar", { name: "Nota promedio en evaluaciones" }).getAttribute("aria-valuenow"))
      .toBe("80");
    expect(within(card).getByText("5.0 / 5")).toBeTruthy();
    expect(within(card).getByText("3.0 / 5")).toBeTruthy();
  });

  it("lists only the five most recent attempts", async () => {
    getEvaluationAttempts.mockReturnValue(ok(Array.from({ length: 7 }, (_, index) => ({
      id: `e${index}`, correct_answers: 7, total_questions: 10, grade: 3.8, completed_at: "2026-11-29T15:00:00Z",
    }))));

    renderProgress();

    expect(await within(historyCard("Evaluaciones")).findAllByRole("listitem")).toHaveLength(5);
    expect(stat("Evaluaciones")).toContain("7");
  });

  it("shows a readable message when a date is missing or invalid", async () => {
    getEvaluationAttempts.mockReturnValue(ok([
      { id: "e1", correct_answers: 7, total_questions: 10, grade: 3.8, completed_at: "no es una fecha" },
    ]));

    renderProgress();

    expect(await within(historyCard("Evaluaciones")).findByText(/Fecha no disponible/)).toBeTruthy();
  });

  it("explains what to check when the results cannot be loaded", async () => {
    getCaseAttempts.mockReturnValue(Promise.resolve({ data: null, error: { message: "sin conexión" } }));
    getEvaluationAttempts.mockReturnValue(Promise.reject(new Error("sin tabla")));

    renderProgress();

    expect(await screen.findByText("No se pudieron cargar los casos.")).toBeTruthy();
    expect(screen.getByText("Verifica la conexión con Supabase.")).toBeTruthy();
    expect(await screen.findByText("No se pudieron cargar las evaluaciones.")).toBeTruthy();
    expect(screen.getByText("Comprueba que ejecutaste el SQL de evaluation_attempts en Supabase.")).toBeTruthy();
  });
});
