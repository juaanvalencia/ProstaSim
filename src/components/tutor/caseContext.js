import { buildCaseVariant } from "../clinicalCases/logic/caseVariants";

// Fixed seed: the tutor always describes the same version of each case.
const CONTEXT_SEED = 1;

const STATUS = { normal: "normal", attention: "atención", alert: "alterado" };

/**
 * Summarizes a clinical case for the AI tutor, so it can explain the case's reasoning
 * with its real data instead of asking the student for it. The case is fictional.
 * @param {object} template a case from casesData
 * @returns {string}
 */
export function buildCaseContext(template) {
  const clinicalCase = buildCaseVariant(template, CONTEXT_SEED);
  const { patient } = clinicalCase;

  const tests = clinicalCase.tests.map(
    (test) =>
      `- ${test.name} (${test.indicated ? "indicada" : "no indicada"}): ${test.value} ` +
      `[${STATUS[test.status] ?? test.status}]. ${test.rationale}`
  );

  const questions = clinicalCase.questions.map((question) => {
    const correct = question.options.find((option) => option.id === question.correctOptionId);
    return `- ${question.prompt} Respuesta correcta: ${correct.text}. ${question.feedback}`;
  });

  return [
    `Caso ficticio de PROSTA-SIM: ${clinicalCase.topic} (nivel ${clinicalCase.difficulty}).`,
    `Objetivo de aprendizaje: ${clinicalCase.learningGoal}`,
    `Paciente: ${patient.name}, ${patient.age} años. Motivo de consulta: ${clinicalCase.reason}`,
    `Síntomas: ${clinicalCase.symptoms.join(" ")}`,
    `Antecedentes: ${clinicalCase.history.join(" ")}`,
    "Pruebas del caso:",
    ...tests,
    "Preguntas del caso:",
    ...questions,
    `Análisis: ${clinicalCase.analysis}`,
    `Aprendizaje clave: ${clinicalCase.keyLearning}`,
  ].join("\n");
}
