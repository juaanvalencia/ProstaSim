import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CircleAlert,
  ClipboardCheck,
  Clock3,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { getCaseAttempts } from "../../services/clinicalCasesService";
import { getEvaluationAttempts } from "../../services/evaluationProgressService";
import { caseTemplates } from "../clinicalCases/data/casesData";
import "./Progress.css";

const dateFormatter = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function formatDate(value) {
  if (!value) return "Fecha no disponible";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no disponible" : dateFormatter.format(date);
}

function StatCard({ icon: Icon, label, value, detail, tone = "teal" }) {
  return (
    <article className={`progress-stat progress-stat-${tone}`}>
      <div className="progress-stat-top">
        <span>{label}</span>
        <span className="progress-stat-icon"><Icon size={19} aria-hidden="true" /></span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function EmptyState({ text, buttonText, onClick }) {
  return (
    <div className="progress-empty">
      <p>{text}</p>
      <button type="button" onClick={onClick}>
        {buttonText}<ArrowRight size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Progress({ onNavigate }) {
  const { user } = useAuth();
  const [caseAttempts, setCaseAttempts] = useState([]);
  const [evaluationAttempts, setEvaluationAttempts] = useState([]);
  const [loadingCases, setLoadingCases] = useState(true);
  const [loadingEvaluations, setLoadingEvaluations] = useState(true);
  const [caseError, setCaseError] = useState(false);
  const [evaluationError, setEvaluationError] = useState(false);

  useEffect(() => {
    if (!user?.id) return undefined;
    let ignore = false;

    getCaseAttempts(user.id)
      .then(({ data, error }) => {
        if (ignore) return;
        if (error) {
          setCaseError(true);
          return;
        }
        setCaseAttempts(data ?? []);
      })
      .catch(() => {
        if (!ignore) setCaseError(true);
      })
      .finally(() => {
        if (!ignore) setLoadingCases(false);
      });

    getEvaluationAttempts(user.id)
      .then(({ data, error }) => {
        if (ignore) return;
        if (error) {
          setEvaluationError(true);
          return;
        }
        setEvaluationAttempts(data ?? []);
      })
      .catch(() => {
        if (!ignore) setEvaluationError(true);
      })
      .finally(() => {
        if (!ignore) setLoadingEvaluations(false);
      });

    return () => { ignore = true; };
  }, [user?.id]);

  const caseSummary = useMemo(() => {
    const completedIds = new Set(caseAttempts.map((attempt) => attempt.case_id));
    const average = caseAttempts.length
      ? Math.round(caseAttempts.reduce((sum, attempt) => sum + attempt.score, 0) / caseAttempts.length)
      : 0;
    return { completed: completedIds.size, average };
  }, [caseAttempts]);

  const evaluationAverage = useMemo(() => {
    if (!evaluationAttempts.length) return 0;
    return evaluationAttempts.reduce((sum, attempt) => sum + Number(attempt.grade), 0) / evaluationAttempts.length;
  }, [evaluationAttempts]);

  const caseProgress = caseTemplates.length
    ? Math.round((caseSummary.completed / caseTemplates.length) * 100)
    : 0;
  const gradeProgress = Math.round((evaluationAverage / 5) * 100);

  return (
    <section className="progress-container">
      <header className="progress-header">
        <span className="progress-eyebrow">TU RECORRIDO</span>
        <h2>Mi progreso</h2>
        <p>Consulta tus resultados y sigue avanzando en casos clínicos y evaluaciones.</p>
      </header>

      <section className="progress-stats" aria-label="Resumen de progreso">
        <StatCard
          icon={BookOpenCheck}
          label="Casos clínicos"
          value={`${caseSummary.completed} / ${caseTemplates.length}`}
          detail={`${caseAttempts.length} ${caseAttempts.length === 1 ? "intento registrado" : "intentos registrados"}`}
        />
        <StatCard
          icon={Target}
          label="Promedio en casos"
          value={caseAttempts.length ? `${caseSummary.average}%` : "—"}
          detail={caseAttempts.length ? "Promedio de todos tus intentos" : "Aún sin resultados"}
          tone="coral"
        />
        <StatCard
          icon={ClipboardCheck}
          label="Evaluaciones"
          value={evaluationAttempts.length}
          detail={evaluationAttempts.length === 1 ? "intento completado" : "intentos completados"}
          tone="blue"
        />
        <StatCard
          icon={Trophy}
          label="Nota promedio"
          value={evaluationAttempts.length ? `${evaluationAverage.toFixed(1)} / 5.0` : "—"}
          detail={evaluationAttempts.length ? "En todas tus evaluaciones" : "Aún sin resultados"}
          tone="gold"
        />
      </section>

      <section className="progress-overview" aria-label="Avance general">
        <div className="progress-overview-heading">
          <div className="progress-overview-icon"><TrendingUp size={20} aria-hidden="true" /></div>
          <div>
            <h3>Avance general</h3>
            <p>Tu actividad registrada en PROSTA-SIM</p>
          </div>
        </div>
        <div className="progress-meter-row">
          <div className="progress-meter-label"><span>Casos clínicos completados</span><strong>{caseProgress}%</strong></div>
          <div className="progress-meter" role="progressbar" aria-label="Casos clínicos completados" aria-valuenow={caseProgress} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${caseProgress}%` }} />
          </div>
        </div>
        <div className="progress-meter-row">
          <div className="progress-meter-label"><span>Nota promedio en evaluaciones</span><strong>{evaluationAttempts.length ? `${gradeProgress}%` : "Sin datos"}</strong></div>
          <div className="progress-meter" role="progressbar" aria-label="Nota promedio en evaluaciones" aria-valuenow={gradeProgress} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${gradeProgress}%` }} />
          </div>
        </div>
      </section>

      <div className="progress-history-grid">
        <section className="progress-history-card">
          <div className="progress-card-heading">
            <div><span className="progress-card-icon"><BookOpenCheck size={18} aria-hidden="true" /></span><h3>Casos clínicos</h3></div>
            <button type="button" className="progress-text-link" onClick={() => onNavigate("Casos clínicos")}>Ver casos<ArrowRight size={14} aria-hidden="true" /></button>
          </div>
          {loadingCases ? (
            <p className="progress-message">Cargando tus resultados...</p>
          ) : caseError ? (
            <p className="progress-message progress-message-error"><CircleAlert size={16} />No se pudieron cargar los casos.</p>
          ) : caseAttempts.length === 0 ? (
            <EmptyState text="Cuando completes un caso, aquí verás tu puntaje y la fecha." buttonText="Ir a casos clínicos" onClick={() => onNavigate("Casos clínicos")} />
          ) : (
            <ul className="progress-attempt-list">
              {caseAttempts.slice(0, 5).map((attempt) => {
                const clinicalCase = caseTemplates.find((item) => item.id === attempt.case_id);
                return (
                  <li key={attempt.id} className="progress-attempt-row">
                    <span className="progress-attempt-symbol"><BookOpenCheck size={16} aria-hidden="true" /></span>
                    <div className="progress-attempt-copy">
                      <strong>{clinicalCase?.topic ?? "Caso clínico"}</strong>
                      <span><Clock3 size={12} aria-hidden="true" />{formatDate(attempt.completed_at)}</span>
                    </div>
                    <span className="progress-score-badge">{attempt.score}%</span>
                  </li>
                );
              })}
            </ul>
          )}
          {caseError && <small className="progress-setup-hint">Verifica la conexión con Supabase.</small>}
        </section>

        <section className="progress-history-card">
          <div className="progress-card-heading">
            <div><span className="progress-card-icon progress-card-icon-blue"><ClipboardCheck size={18} aria-hidden="true" /></span><h3>Evaluaciones</h3></div>
            <button type="button" className="progress-text-link" onClick={() => onNavigate("Evaluaciones")}>Ir a evaluar<ArrowRight size={14} aria-hidden="true" /></button>
          </div>
          {loadingEvaluations ? (
            <p className="progress-message">Cargando tus resultados...</p>
          ) : evaluationError ? (
            <p className="progress-message progress-message-error"><CircleAlert size={16} />No se pudieron cargar las evaluaciones.</p>
          ) : evaluationAttempts.length === 0 ? (
            <EmptyState text="Al finalizar una evaluación, su nota aparecerá en esta lista." buttonText="Ir a evaluaciones" onClick={() => onNavigate("Evaluaciones")} />
          ) : (
            <ul className="progress-attempt-list">
              {evaluationAttempts.slice(0, 5).map((attempt) => (
                <li key={attempt.id} className="progress-attempt-row">
                  <span className="progress-attempt-symbol progress-attempt-symbol-blue"><ClipboardCheck size={16} aria-hidden="true" /></span>
                  <div className="progress-attempt-copy">
                    <strong>Evaluación de conocimientos</strong>
                    <span><Clock3 size={12} aria-hidden="true" />{formatDate(attempt.completed_at)} · {attempt.correct_answers}/{attempt.total_questions} correctas</span>
                  </div>
                  <span className="progress-grade-badge">{Number(attempt.grade).toFixed(1)} / 5</span>
                </li>
              ))}
            </ul>
          )}
          {evaluationError && <small className="progress-setup-hint">Comprueba que ejecutaste el SQL de evaluation_attempts en Supabase.</small>}
        </section>
      </div>
    </section>
  );
}
