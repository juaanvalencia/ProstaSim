import { useEffect, useState } from "react";
import { Database, ExternalLink, Image, LoaderCircle, Upload } from "lucide-react";

const DATASET_API = "https://datasets-server.huggingface.co/rows?dataset=MedOtter%2FPI-CAI&config=default&split=train";
const SAMPLE_CASES = [
  { offset: 0, id: "10000_1000000", isup: 0, label: "Sin csPCa en la etiqueta del conjunto" },
  { offset: 5, id: "10005_1000005", isup: 3, label: "Etiqueta csPCa positiva en el conjunto" },
];
const IMAGE_KEYS = [
  ["t2w", "T2 axial"],
  ["adc", "ADC"],
  ["hbv", "Difusión (b alto)"],
  ["overlay", "Máscara de referencia"],
];

function imageUrl(value) {
  if (typeof value === "string") return value;
  return value?.src || "";
}

export default function PICAIExamples({ onSelectImage }) {
  const [cases, setCases] = useState([]);
  const [activeCaseId, setActiveCaseId] = useState(SAMPLE_CASES[0].id);
  const [activeImageKey, setActiveImageKey] = useState("t2w");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selecting, setSelecting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadExamples() {
      try {
        const results = await Promise.all(SAMPLE_CASES.map(async (sample) => {
          const response = await fetch(`${DATASET_API}&offset=${sample.offset}&length=1`);
          if (!response.ok) throw new Error("No fue posible cargar las muestras públicas.");
          const payload = await response.json();
          const row = payload.rows?.[0]?.row;
          if (!row) throw new Error("El visor no devolvió el caso solicitado.");

          return {
            ...sample,
            label: row.case_csPCa === "YES"
              ? "Etiqueta csPCa positiva en el conjunto"
              : "Etiqueta csPCa negativa en el conjunto",
            isup: row.case_ISUP,
            images: {
              t2w: imageUrl(row.t2w_middle_slice),
              adc: imageUrl(row.adc_middle_slice),
              hbv: imageUrl(row.hbv_middle_slice),
              overlay: imageUrl(row.overlay_middle_slice),
            },
          };
        }));

        if (!cancelled) setCases(results);
      } catch (loadError) {
        if (!cancelled) setError(loadError.message || "No se pudieron cargar las muestras.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadExamples();
    return () => { cancelled = true; };
  }, []);

  const activeCase = cases.find((sample) => sample.id === activeCaseId);

  const sendToTutor = async () => {
    const src = activeCase?.images?.[activeImageKey];
    if (!src || selecting) return;
    setSelecting(true);
    setError("");
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error("No se pudo abrir el corte seleccionado.");
      const blob = await response.blob();
      if (blob.size > 3 * 1024 * 1024) throw new Error("El corte supera el límite de 3 MB.");
      const extension = blob.type.includes("png") ? "png" : "jpg";
      onSelectImage(new File([blob], `PI-CAI-${activeCase.id}-${activeImageKey}.${extension}`, {
        type: blob.type || "image/jpeg",
      }));
    } catch (selectError) {
      setError(selectError.message || "No se pudo seleccionar el corte.");
    } finally {
      setSelecting(false);
    }
  };

  return (
    <section className="picai-examples" aria-labelledby="picai-examples-title">
      <div className="picai-examples-heading">
        <span className="picai-examples-icon"><Database size={19} aria-hidden="true" /></span>
        <div>
          <span className="tutor-ai-eyebrow">CASOS DE PRÁCTICA</span>
          <h3 id="picai-examples-title">Explora ejemplos públicos de PI-CAI</h3>
          <p>Dos cortes de muestra consultados en línea; el archivo original contiene 1.500 estudios anonimizados.</p>
        </div>
      </div>

      <div className="picai-case-tabs" role="tablist" aria-label="Casos de práctica">
        {SAMPLE_CASES.map((sample, index) => (
          <button
            key={sample.id}
            type="button"
            role="tab"
            aria-selected={activeCaseId === sample.id}
            className={activeCaseId === sample.id ? "active" : ""}
            onClick={() => { setActiveCaseId(sample.id); setActiveImageKey("t2w"); }}
          >
            Caso {index + 1} · {sample.id}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="picai-loading"><LoaderCircle className="tutor-ai-spinner" size={20} /> Cargando muestras públicas…</div>
      ) : activeCase ? (
        <div className="picai-case-view">
          <div className="picai-image-column">
            <div className="picai-modality-tabs" aria-label="Secuencia de resonancia">
              {IMAGE_KEYS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={activeImageKey === key ? "active" : ""}
                  disabled={!activeCase.images[key]}
                  onClick={() => setActiveImageKey(key)}
                  title={!activeCase.images[key] ? "Esta vista no está disponible para la muestra" : label}
                >
                  {label}
                </button>
              ))}
            </div>
            {activeCase.images[activeImageKey] ? (
              <img
                className="picai-sample-image"
                src={activeCase.images[activeImageKey]}
                alt={`${IMAGE_KEYS.find(([key]) => key === activeImageKey)?.[1]} del caso público ${activeCase.id}`}
              />
            ) : (
              <div className="picai-image-unavailable"><Image size={26} /><span>Vista no disponible para este caso.</span></div>
            )}
          </div>

          <div className="picai-case-info">
            <span className="picai-reference-label">Etiqueta de referencia del dataset</span>
            <strong>{activeCase.label}</strong>
            <p>
              {activeCase.isup != null && `ISUP de referencia: ${activeCase.isup}. `}
              Es una etiqueta de investigación asociada al caso, no el resultado de analizar la imagen con el Tutor IA.
            </p>
            <button className="tutor-ai-submit" type="button" onClick={sendToTutor} disabled={!activeCase.images[activeImageKey] || selecting}>
              {selecting ? <LoaderCircle className="tutor-ai-spinner" size={16} /> : <Upload size={16} />}
              {selecting ? "Preparando corte…" : "Usar este corte en el Tutor IA"}
            </button>
            <div className="picai-attribution">
              PI-CAI Public Training and Development Dataset · CC BY-NC 4.0.
              <a href="https://huggingface.co/datasets/MedOtter/PI-CAI" target="_blank" rel="noreferrer">
                Visor de los cortes 2D <ExternalLink size={12} aria-hidden="true" />
              </a>
              <a href="https://pi-cai.grand-challenge.org/DATA/" target="_blank" rel="noreferrer">
                Ver dataset original <ExternalLink size={12} aria-hidden="true" />
              </a>
              <a href="https://github.com/DIAGNijmegen/picai_labels" target="_blank" rel="noreferrer">
                Ver anotaciones y detalles <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="picai-loading picai-load-error">
          {error || "Las muestras en línea no están disponibles en este momento."}
          <a href="https://huggingface.co/datasets/MedOtter/PI-CAI/viewer/default/train" target="_blank" rel="noreferrer">
            Abrir visor de muestras <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
      )}

      {error && activeCase && <p className="tutor-ai-error" role="status">{error}</p>}
      <p className="picai-demo-note">La vista usa imágenes derivadas de PI-CAI alojadas en un visor público. Requiere conexión a internet; las imágenes no se guardan en la app.</p>
    </section>
  );
}
