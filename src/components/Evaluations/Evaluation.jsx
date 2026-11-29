import { useState } from "react";
import { CheckCircle2, ClipboardCheck, XCircle } from "lucide-react";

import "./Evaluation.css";
import { useAuth } from "../../context/AuthContext";
import { saveEvaluationAttempt } from "../../services/evaluationProgressService";

const questions = [
  {
    question: "¿Cuál es el peso aproximado de una próstata sana en un hombre adulto?",
    options: ["20 gramos", "80 gramos", "150 gramos", "300 gramos"],
    answer: "20 gramos",
  },
  {
    question: "¿Cuál sustancia se utiliza como marcador para detectar alteraciones prostáticas?",
    options: ["PSA", "Insulina", "Hemoglobina", "Colágeno"],
    answer: "PSA",
  },
  {
    question: "¿Qué parte del sistema reproductor masculino rodea la próstata?",
    options: ["La uretra", "Los testículos", "El epidídimo", "El pene"],
    answer: "La uretra",
  },
  {
    question: "¿Cuál es la función principal del líquido prostático?",
    options: [
      "Nutrir y proteger los espermatozoides",
      "Transportar oxígeno",
      "Regular la temperatura corporal",
      "Producir hormonas",
    ],
    answer: "Nutrir y proteger los espermatozoides",
  },
  {
    question: "¿Qué enfermedad se caracteriza por el crecimiento no canceroso de la próstata?",
    options: [
      "Hiperplasia Prostática Benigna",
      "Prostatitis aguda",
      "Cáncer metastásico",
      "Insuficiencia renal",
    ],
    answer: "Hiperplasia Prostática Benigna",
  },
  {
    question: "¿Qué examen permite medir los niveles de PSA?",
    options: [
      "Análisis de sangre",
      "Radiografía",
      "Ecografía abdominal",
      "Tomografía cerebral",
    ],
    answer: "Análisis de sangre",
  },
  {
    question: "¿Cuál de los siguientes síntomas puede asociarse con problemas prostáticos?",
    options: [
      "Dificultad para orinar",
      "Pérdida de visión",
      "Dolor en los dientes",
      "Pérdida auditiva",
    ],
    answer: "Dificultad para orinar",
  },
  {
    question: "¿Qué examen físico es utilizado frecuentemente para evaluar la próstata?",
    options: [
      "Tacto rectal",
      "Electrocardiograma",
      "Audiometría",
      "Espirometría",
    ],
    answer: "Tacto rectal",
  },
  {
    question: "¿En qué rango de edad aumenta el riesgo de padecer cáncer de próstata?",
    options: [
      "Mayores de 50 años",
      "Menores de 10 años",
      "Entre 15 y 20 años",
      "Entre 20 y 30 años",
    ],
    answer: "Mayores de 50 años",
  },
  {
    question: "¿Cuál es la localización anatómica correcta de la próstata?",
    options: [
      "Debajo de la vejiga y delante del recto",
      "Dentro del hígado",
      "Detrás del corazón",
      "Debajo del estómago",
    ],
    answer: "Debajo de la vejiga y delante del recto",
  },
];

export default function Evaluation() {
  const { user } = useAuth();
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(null);
  const [grade, setGrade] = useState(null);
  const [saveStatus, setSaveStatus] = useState("idle");

  const handleSelect = (questionIndex, option) => {
    setAnswers((prevAnswers) => ({
      ...prevAnswers,
      [questionIndex]: option,
    }));
  };

  const calculateScore = async () => {
    let correctAnswers = 0;

    questions.forEach((question, index) => {
      if (answers[index] === question.answer) {
        correctAnswers++;
      }
    });

    setScore(correctAnswers);

    const finalGrade = (1 + (correctAnswers / questions.length) * 4).toFixed(1);

    setGrade(finalGrade);

    setSaveStatus("saving");
    try {
      const { error } = await saveEvaluationAttempt({
        userId: user.id,
        correctAnswers,
        totalQuestions: questions.length,
        grade: finalGrade,
      });
      setSaveStatus(error ? "error" : "saved");
    } catch {
      setSaveStatus("error");
    }
  };

  const passed = grade >= 3.0;

  return (
    <section className="evaluation-container">
      <header className="evaluation-header">
        <span className="evaluation-eyebrow">EVALUACIÓN</span>
        <h2>Evaluación de conocimientos</h2>
        <p>
          Responde las {questions.length} preguntas sobre la próstata y sus
          patologías. Al finalizar verás tu resultado y tu nota de 1.0 a 5.0.
        </p>
      </header>

      <div className="evaluation-questions">
        {questions.map((question, index) => (
          <fieldset key={index} className="evaluation-question">
            <legend>
              <span>Pregunta {index + 1}</span>
              {question.question}
            </legend>

            {question.options.map((option, optionIndex) => (
              <label
                key={optionIndex}
                className={`evaluation-option ${answers[index] === option ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name={`question-${index}`}
                  value={option}
                  checked={answers[index] === option}
                  onChange={() => handleSelect(index, option)}
                />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>

      <div className="evaluation-actions">
        <button type="button" className="evaluation-btn" onClick={calculateScore}>
          <ClipboardCheck size={16} aria-hidden="true" />
          Finalizar evaluación
        </button>
      </div>

      {score !== null && (
        <div className={`evaluation-result ${passed ? "passed" : "failed"}`} role="status">
          <div className="evaluation-result-grade">
            {grade}
            <small>/ 5.0</small>
          </div>
          <div>
            <h3>
              Resultado: {score} de {questions.length} respuestas correctas
            </h3>
            <p>
              {passed ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
              {passed
                ? "Aprobaste la evaluación."
                : "Debes repasar el contenido del módulo de aprendizaje."}
            </p>
            <small className={`evaluation-save-status is-${saveStatus}`} aria-live="polite">
              {saveStatus === "saving" && "Guardando resultado..."}
              {saveStatus === "saved" && "Resultado guardado en Mi progreso."}
              {saveStatus === "error" && "No se pudo guardar el resultado."}
            </small>
          </div>
        </div>
      )}
    </section>
  );
}
