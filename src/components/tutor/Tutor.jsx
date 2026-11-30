import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Bot,
  ChevronRight,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  UserRound,
} from "lucide-react";

import { caseTemplates } from "../clinicalCases/data/casesData";
import { askTutor } from "../../services/tutorService";
import RichText from "./RichText.jsx";
import { buildCaseContext } from "./caseContext";
import TutorAI from "../tutorAI/TutorAI.jsx";
import "./TutorModes.css";
import "./Tutor.css";

const MAX_LENGTH = 1000;
const HISTORY_SENT = 10;
const GENERAL = "general";

const CASE_SUGGESTIONS = [
  "Explícame el razonamiento de este caso.",
  "¿Por qué esas pruebas eran las necesarias?",
  "¿Qué conceptos debo repasar de este caso?",
];

const GENERAL_SUGGESTIONS = [
  "¿Dónde está ubicada la próstata?",
  "¿Qué es la hiperplasia prostática benigna?",
  "¿Para qué sirve el examen de PSA?",
];

// Same numbering as the clinical cases list, so cases with the same topic can be told apart.
const caseNumber = (index) => String(index + 1).padStart(2, "0");

function TopicPicker({ onPick }) {
  return (
    <div className="tutor-picker">
      <p className="tutor-picker-intro">
        Elige uno de los casos clínicos para repasar su razonamiento con el tutor, o haz una pregunta
        general sobre el curso.
      </p>

      <ul className="tutor-case-list">
        {caseTemplates.map((template, index) => (
          <li key={template.id}>
            <button type="button" className="tutor-case" onClick={() => onPick(template.id)}>
              <Stethoscope size={18} aria-hidden="true" />
              <span>
                <strong>{template.topic}</strong>
                <small>
                  Caso {caseNumber(index)} · Nivel {template.difficulty}
                </small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="tutor-case is-general" onClick={() => onPick(GENERAL)}>
            <BookOpen size={18} aria-hidden="true" />
            <span>
              <strong>Pregunta general sobre el curso</strong>
              <small>Basada en el módulo de Aprendizaje</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </li>
      </ul>
    </div>
  );
}

export default function Tutor() {
  const [topic, setTopic] = useState(null);
  const [activeTutorMode, setActiveTutorMode] = useState("chat");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failedQuestion, setFailedQuestion] = useState("");
  const endRef = useRef(null);
  const abortRef = useRef(null);

  const caseIndex = caseTemplates.findIndex((template) => template.id === topic);
  const selectedCase = caseTemplates[caseIndex];
  const suggestions = selectedCase ? CASE_SUGGESTIONS : GENERAL_SUGGESTIONS;

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const changeTopic = (next) => {
    abortRef.current?.abort();
    setTopic(next);
    setMessages([]);
    setDraft("");
    setError("");
    setFailedQuestion("");
    setLoading(false);
  };

  const send = async (text) => {
    const question = text.trim();
    if (!question || loading) return;

    const history = messages.slice(-HISTORY_SENT);
    setMessages((current) => [...current, { role: "user", text: question }, { role: "assistant", text: "" }]);
    setDraft("");
    setError("");
    setFailedQuestion("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await askTutor({
        question,
        history,
        caseId: selectedCase ? selectedCase.id : null,
        caseTopic: selectedCase?.topic ?? null,
        caseContext: selectedCase ? buildCaseContext(selectedCase) : null,
        signal: controller.signal,
        onChunk: (chunk) =>
          setMessages((current) => {
            const next = [...current];
            const last = next[next.length - 1];
            next[next.length - 1] = { ...last, text: last.text + chunk };
            return next;
          }),
      });
    } catch (caught) {
      if (caught?.name === "AbortError") return;
      // Remove the unanswered pair so the conversation stays consistent.
      setMessages((current) => current.slice(0, -2));
      setError(caught?.message ?? "El tutor no está disponible en este momento.");
      setFailedQuestion(question);
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send(draft);
    }
  };

  return (
    <section className="tutor-container">
      <header className="tutor-header">
        <span className="tutor-eyebrow">TUTOR IA</span>
        <h2>Tutor IA</h2>
        <p>
          Repasa el razonamiento de los casos clínicos y resuelve tus dudas sobre la próstata. El tutor
          responde con base en los contenidos de PROSTA-SIM.
        </p>
      </header>

      <div className="tutor-notice" role="note">
        <ShieldAlert size={16} aria-hidden="true" />
        <span>
          Herramienta educativa: puede equivocarse y no diagnostica ni reemplaza a un profesional de la
          salud. Contrasta sus respuestas con tu material de clase. No escribas datos personales ni de
          pacientes reales.
        </span>
      </div>

      <div className="tutor-mode-switch" role="tablist" aria-label="Herramientas del tutor">
        <button type="button" role="tab" aria-selected={activeTutorMode === "chat"} className={activeTutorMode === "chat" ? "active" : ""} onClick={() => setActiveTutorMode("chat")}>Tutor conversacional</button>
        <button type="button" role="tab" aria-selected={activeTutorMode === "image"} className={activeTutorMode === "image" ? "active" : ""} onClick={() => setActiveTutorMode("image")}>Casos con imágenes</button>
      </div>

      {activeTutorMode === "image" ? (
        <TutorAI />
      ) : topic === null ? (
        <TopicPicker onPick={changeTopic} />
      ) : (
        <div className="tutor-chat">
          <div className="tutor-topic">
            <span className="tutor-topic-label">
              {selectedCase ? <Stethoscope size={15} aria-hidden="true" /> : <BookOpen size={15} aria-hidden="true" />}
              {selectedCase
                ? `Caso ${caseNumber(caseIndex)}: ${selectedCase.topic} · Nivel ${selectedCase.difficulty}`
                : "Pregunta general sobre el curso"}
            </span>
            <button type="button" className="tutor-change" onClick={() => changeTopic(null)}>
              <ArrowLeft size={14} aria-hidden="true" />
              Cambiar de caso
            </button>
          </div>

          <div className="tutor-messages" aria-live="polite">
            {messages.length === 0 ? (
              <div className="tutor-empty">
                <Sparkles size={22} aria-hidden="true" />
                <p>Empieza con una de estas preguntas o escribe la tuya:</p>
                <div className="tutor-suggestions">
                  {suggestions.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => send(suggestion)} disabled={loading}>
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ol className="tutor-list">
                {messages.map((message, index) => (
                  <li key={index} className={`tutor-message is-${message.role}`}>
                    <span className="tutor-avatar" aria-hidden="true">
                      {message.role === "user" ? <UserRound size={16} /> : <Bot size={16} />}
                    </span>
                    <div className="tutor-bubble">
                      <span className="tutor-author">{message.role === "user" ? "Tú" : "Tutor IA"}</span>
                      {message.text ? (
                        message.role === "assistant" ? (
                          // A div, not a p: the reply may contain lists.
                          <div className="tutor-text">
                            <RichText text={message.text} />
                          </div>
                        ) : (
                          <p>{message.text}</p>
                        )
                      ) : (
                        <p className="tutor-typing">Escribiendo…</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <div ref={endRef} />
          </div>

          {error && (
            <div className="tutor-error" role="alert">
              <span>{error}</span>
              {failedQuestion && (
                <button type="button" onClick={() => send(failedQuestion)}>
                  <RotateCcw size={14} aria-hidden="true" />
                  Reintentar
                </button>
              )}
            </div>
          )}

          <form
            className="tutor-form"
            onSubmit={(event) => {
              event.preventDefault();
              send(draft);
            }}
          >
            <label htmlFor="tutor-question" className="tutor-label">
              Tu pregunta
            </label>
            <textarea
              id="tutor-question"
              rows={2}
              maxLength={MAX_LENGTH}
              value={draft}
              placeholder="Escribe tu pregunta (Enter para enviar, Shift + Enter para nueva línea)"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
            />
            <div className="tutor-form-footer">
              <small>
                {draft.length}/{MAX_LENGTH}
              </small>
              <button type="submit" className="tutor-send" disabled={loading || !draft.trim()}>
                <Send size={15} aria-hidden="true" />
                {loading ? "Respondiendo…" : "Enviar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

