// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../src/services/tutorService", () => ({ askTutor: vi.fn() }));

import { askTutor } from "../../../src/services/tutorService";
import { caseTemplates } from "../../../src/components/clinicalCases/data/casesData";
import Tutor from "../../../src/components/tutor/Tutor.jsx";

const FIRST_CASE = caseTemplates[0];

function renderTutor() {
  render(<Tutor />);
  return userEvent.setup();
}

const input = () => screen.getByLabelText("Tu pregunta");
const sendButton = () => screen.getByRole("button", { name: /Enviar|Respondiendo/ });
const pickCase = (user, template = FIRST_CASE) =>
  user.click(screen.getAllByRole("button", { name: new RegExp(template.topic) })[0]);
const pickGeneral = (user) => user.click(screen.getByRole("button", { name: /Pregunta general sobre el curso/ }));

beforeEach(() => {
  vi.clearAllMocks();
  askTutor.mockImplementation(async ({ onChunk }) => {
    onChunk("La próstata está ");
    onChunk("debajo de la vejiga.");
    return "La próstata está debajo de la vejiga.";
  });
});
afterEach(cleanup);

describe("Tutor", () => {
  it("warns that it is educational, can be wrong and must not receive personal data", () => {
    renderTutor();

    const notice = screen.getByRole("note").textContent;
    expect(notice).toMatch(/no diagnostica/);
    expect(notice).toMatch(/puede equivocarse/);
    expect(notice).toMatch(/No escribas datos personales/);
  });

  it("starts by offering every clinical case and a general question", () => {
    renderTutor();

    expect(screen.getByText("Caso 02 · Nivel Intermedio")).toBeTruthy();
    expect(screen.getByText("Caso 03 · Nivel Intermedio")).toBeTruthy();

    caseTemplates.forEach((template) =>
      expect(screen.getAllByText(template.topic).length).toBeGreaterThan(0)
    );
    expect(screen.getByRole("button", { name: /Pregunta general sobre el curso/ })).toBeTruthy();
    expect(screen.queryByLabelText("Tu pregunta")).toBeNull();
  });

  it("talks about the selected case and sends its id to the tutor", async () => {
    const user = renderTutor();

    await pickCase(user);
    expect(screen.getByText(`Caso 01: ${FIRST_CASE.topic} · Nivel ${FIRST_CASE.difficulty}`)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Explícame el razonamiento de este caso." }));

    expect(askTutor).toHaveBeenCalledWith(
      expect.objectContaining({ question: "Explícame el razonamiento de este caso.", caseId: FIRST_CASE.id })
    );
    expect(await screen.findByText("La próstata está debajo de la vejiga.")).toBeTruthy();
  });

  it("sends the selected case's data so the tutor can explain its reasoning", async () => {
    const user = renderTutor();

    await pickCase(user);
    await user.click(screen.getByRole("button", { name: "Explícame el razonamiento de este caso." }));

    const { caseContext } = askTutor.mock.calls[0][0];
    const correct = FIRST_CASE.questions[0].options.find((option) => option.id === FIRST_CASE.questions[0].correctOptionId);
    expect(caseContext).toContain(FIRST_CASE.reason);
    expect(caseContext).toContain(FIRST_CASE.tests.find((test) => test.id === "ipss").value);
    expect(caseContext).toContain(correct.text);
    expect(caseContext).toContain("HPB");
    expect(caseContext).not.toMatch(/\{\w+\}/);
  });

  it("shows a reply with a list as a real list inside the bubble", async () => {
    askTutor.mockImplementationOnce(async ({ onChunk }) => {
      onChunk("Causas:\n*   **HPB:** crecimiento.\n*   **Prostatitis:** inflamación.");
    });
    const user = renderTutor();

    await pickGeneral(user);
    await user.click(screen.getByRole("button", { name: "¿Para qué sirve el examen de PSA?" }));

    const item = await screen.findByText("crecimiento.", { exact: false });
    expect(item.tagName).toBe("LI");
    expect(item.closest("p")).toBeNull();
  });

  it("sends general questions without a case", async () => {
    const user = renderTutor();

    await pickGeneral(user);
    await user.click(screen.getByRole("button", { name: "¿Para qué sirve el examen de PSA?" }));

    expect(askTutor).toHaveBeenCalledWith(
      expect.objectContaining({ question: "¿Para qué sirve el examen de PSA?", caseId: null, caseContext: null })
    );
  });

  it("starts a new conversation when the student changes the case", async () => {
    const user = renderTutor();

    await pickCase(user);
    await user.type(input(), "¿Qué tiene el paciente?{Enter}");
    await screen.findByText("La próstata está debajo de la vejiga.");

    await user.click(screen.getByRole("button", { name: /Cambiar de caso/ }));
    await pickCase(user, caseTemplates[1]);

    expect(screen.queryByText("¿Qué tiene el paciente?")).toBeNull();
    await user.type(input(), "¿Y este caso?{Enter}");
    expect(askTutor.mock.calls[1][0]).toMatchObject({ caseId: caseTemplates[1].id, history: [] });
  });

  it("does not send an empty question", async () => {
    const user = renderTutor();
    await pickGeneral(user);

    expect(sendButton().disabled).toBe(true);
    await user.type(input(), "   ");
    expect(sendButton().disabled).toBe(true);
    expect(askTutor).not.toHaveBeenCalled();
  });

  it("sends with Enter and adds a new line with Shift+Enter", async () => {
    const user = renderTutor();
    await pickGeneral(user);

    await user.type(input(), "Primera línea{Shift>}{Enter}{/Shift}segunda");
    expect(input().value).toBe("Primera línea\nsegunda");
    expect(askTutor).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");
    expect(askTutor).toHaveBeenCalledWith(expect.objectContaining({ question: "Primera línea\nsegunda" }));
    expect(input().value).toBe("");
  });

  it("sends the previous conversation as context for the next question", async () => {
    const user = renderTutor();
    await pickCase(user);

    await user.type(input(), "¿Dónde está la próstata?{Enter}");
    await screen.findByText("La próstata está debajo de la vejiga.");
    await user.type(input(), "¿Y qué función tiene?{Enter}");

    expect(askTutor.mock.calls[1][0].history).toEqual([
      { role: "user", text: "¿Dónde está la próstata?" },
      { role: "assistant", text: "La próstata está debajo de la vejiga." },
    ]);
  });

  it("shows the error and lets the student retry the same question", async () => {
    askTutor.mockRejectedValueOnce(new Error("El servicio de IA no está disponible en este momento."));
    const user = renderTutor();
    await pickGeneral(user);

    await user.type(input(), "¿Qué es el PSA?{Enter}");

    expect((await screen.findByRole("alert")).textContent).toContain("no está disponible");
    expect(screen.queryByText("¿Qué es el PSA?")).toBeNull();

    await user.click(screen.getByRole("button", { name: /Reintentar/ }));

    expect(askTutor).toHaveBeenCalledTimes(2);
    expect(askTutor.mock.calls[1][0].question).toBe("¿Qué es el PSA?");
    expect(await screen.findByText("La próstata está debajo de la vejiga.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("limits the question to 1000 characters", async () => {
    const user = renderTutor();
    await pickGeneral(user);

    expect(input().maxLength).toBe(1000);
  });
});
