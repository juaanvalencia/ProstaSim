// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import Evaluation from "../../../src/components/Evaluations/Evaluation.jsx";

// Correct option of each of the 10 questions, in order.
const CORRECT = [
  "20 gramos",
  "PSA",
  "La uretra",
  "Nutrir y proteger los espermatozoides",
  "Hiperplasia Prostática Benigna",
  "Análisis de sangre",
  "Dificultad para orinar",
  "Tacto rectal",
  "Mayores de 50 años",
  "Debajo de la vejiga y delante del recto",
];
// A wrong option of each question, in the same order.
const WRONG = [
  "80 gramos",
  "Insulina",
  "Los testículos",
  "Transportar oxígeno",
  "Prostatitis aguda",
  "Radiografía",
  "Pérdida de visión",
  "Electrocardiograma",
  "Menores de 10 años",
  "Dentro del hígado",
];

function renderEvaluation() {
  render(<Evaluation />);
  return userEvent.setup();
}

// Answers the first `correctCount` questions correctly and the rest wrong.
async function answerAll(user, correctCount) {
  for (let index = 0; index < CORRECT.length; index++) {
    const option = index < correctCount ? CORRECT[index] : WRONG[index];
    await user.click(screen.getByRole("radio", { name: option }));
  }
}

const finish = (user) => user.click(screen.getByRole("button", { name: /Finalizar evaluación/ }));
const result = () => screen.getByRole("status");

afterEach(cleanup);

describe("Evaluation", () => {
  it("shows the ten questions with four options each and no result yet", () => {
    renderEvaluation();

    const questions = screen.getAllByRole("group");

    expect(questions).toHaveLength(10);
    questions.forEach((question) => expect(within(question).getAllByRole("radio")).toHaveLength(4));
    expect(screen.getAllByRole("radio").filter((radio) => radio.checked)).toHaveLength(0);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps a single selected option per question", async () => {
    const user = renderEvaluation();

    await user.click(screen.getByRole("radio", { name: "80 gramos" }));
    await user.click(screen.getByRole("radio", { name: "20 gramos" }));

    const firstQuestion = screen.getAllByRole("group")[0];
    const checked = within(firstQuestion).getAllByRole("radio").filter((radio) => radio.checked);
    expect(checked.map((radio) => radio.value)).toEqual(["20 gramos"]);
  });

  it("gives 5.0 and approves when every answer is correct", async () => {
    const user = renderEvaluation();

    await answerAll(user, 10);
    await finish(user);

    expect(result().textContent).toContain("Resultado: 10 de 10 respuestas correctas");
    expect(result().textContent).toContain("5.0");
    expect(result().textContent).toContain("Aprobaste la evaluación.");
  });

  it("gives 1.0 and asks to review the content when nothing is answered", async () => {
    const user = renderEvaluation();

    await finish(user);

    expect(result().textContent).toContain("Resultado: 0 de 10 respuestas correctas");
    expect(result().textContent).toContain("1.0");
    expect(result().textContent).toContain("Debes repasar el contenido del módulo de aprendizaje.");
  });

  it("approves from 3.0: 5 correct answers pass and 4 do not", async () => {
    const user = renderEvaluation();

    await answerAll(user, 5);
    await finish(user);
    expect(result().textContent).toContain("3.0");
    expect(result().textContent).toContain("Aprobaste la evaluación.");

    await user.click(screen.getByRole("radio", { name: WRONG[4] }));
    await finish(user);
    expect(result().textContent).toContain("Resultado: 4 de 10 respuestas correctas");
    expect(result().textContent).toContain("2.6");
    expect(result().textContent).toContain("Debes repasar el contenido del módulo de aprendizaje.");
  });

  it("recalculates the grade when the student changes answers and finishes again", async () => {
    const user = renderEvaluation();

    await answerAll(user, 0);
    await finish(user);
    expect(result().textContent).toContain("Resultado: 0 de 10 respuestas correctas");

    await answerAll(user, 10);
    await finish(user);
    expect(result().textContent).toContain("Resultado: 10 de 10 respuestas correctas");
  });
});
