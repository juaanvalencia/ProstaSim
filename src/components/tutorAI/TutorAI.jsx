import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Brain, ImagePlus, LoaderCircle, Send, ShieldCheck } from "lucide-react";

import { supabase } from "../../services/supabase";
import PICAIExamples from "./PICAIExamples";
import "./TutorAI.css";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

export default function TutorAI() {
  const [file, setFile] = useState(null);
  const [question, setQuestion] = useState("");
  const [consent, setConsent] = useState(false);
  const [analysis, setAnalysis] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // The preview URL is derived from the selected file; it is released when the file
  // changes or the tutor closes, so the browser does not keep old images in memory.
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);

  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0] ?? null;
    setAnalysis("");
    setErrorMessage("");
    setFile(null);

    if (!selected) return;
    if (!ACCEPTED_TYPES.includes(selected.type)) {
      setErrorMessage("Elige una imagen PNG, JPG o WEBP.");
      event.target.value = "";
      return;
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      setErrorMessage("La imagen debe pesar máximo 3 MB en esta primera versión.");
      event.target.value = "";
      return;
    }

    setFile(selected);
  };

  const analyzeImage = async (event) => {
    event.preventDefault();
    if (!file || !consent || loading) return;

    setLoading(true);
    setAnalysis("");
    setErrorMessage("");

    try {
      const imageDataUrl = await readAsDataUrl(file);
      const { data, error } = await supabase.functions.invoke(
        "prostate-image-tutor",
        {
          body: {
            imageDataUrl,
            question: question.trim(),
          },
        }
      );

      if (error) {
  const response = error.context;
  const details =
    response && typeof response.clone === "function"
      ? await response.clone().json().catch(() => null)
      : null;

  throw new Error(
    details?.error || error.message || "No fue posible contactar el servicio de análisis."
  );
}
      if (!data?.analysis) throw new Error("El servicio no devolvió una explicación.");
      setAnalysis(data.analysis);
    } catch (error) {
      setErrorMessage(error.message || "Ocurrió un error al analizar la imagen.");
    } finally {
      setLoading(false);
    }
  };

  const selectDatasetImage = (selectedFile) => {
  const extension = selectedFile.name?.split(".").pop()?.toLowerCase();
  const mimeByExtension = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
  };

  const mimeType = ACCEPTED_TYPES.includes(selectedFile.type)
    ? selectedFile.type
    : mimeByExtension[extension];

  if (!mimeType) {
    setErrorMessage("El corte no es una imagen PNG, JPG o WEBP válida.");
    return;
  }

  const imageFile = selectedFile.type === mimeType
    ? selectedFile
    : new File([selectedFile], selectedFile.name, { type: mimeType });

  setFile(imageFile);
  setAnalysis("");
  setErrorMessage("");
  setQuestion(
    "Ayúdame a identificar qué estructuras se distinguen en este corte, con fines educativos."
  );
};

  return (
    <section className="tutor-ai-container">
      <header className="tutor-ai-header">
        <span className="tutor-ai-eyebrow">APOYO EDUCATIVO</span>
        <h2>Tutor IA de imágenes</h2>
        <p>
          Carga un corte didáctico de resonancia de próstata para recibir una
          explicación general de lo que se alcanza a observar.
        </p>
      </header>

      <div className="tutor-ai-disclaimer" role="note">
        <AlertTriangle size={19} aria-hidden="true" />
        <p>
          Este prototipo ofrece una explicación educativa de una imagen 2D. No
          diagnostica ni reemplaza la valoración de un profesional. No cargues
          estudios identificables ni imágenes de pacientes.
        </p>
      </div>

      <PICAIExamples onSelectImage={selectDatasetImage} />

      <form className="tutor-ai-workspace" onSubmit={analyzeImage}>
        <div className="tutor-ai-input-column">
          <label className="tutor-ai-upload" htmlFor="tutor-ai-image">
            <span className="tutor-ai-upload-icon"><ImagePlus size={22} aria-hidden="true" /></span>
            <strong>{file ? file.name : "Seleccionar corte de resonancia"}</strong>
            <span>Una imagen 2D · PNG, JPG o WEBP · máximo 3 MB</span>
            <input
              id="tutor-ai-image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
            />
          </label>

          {previewUrl && (
            <div className="tutor-ai-preview-frame">
              <img src={previewUrl} alt="Vista previa de la imagen seleccionada" />
            </div>
          )}

          <label className="tutor-ai-question-label" htmlFor="tutor-ai-question">
            ¿Qué quieres entender de la imagen? <span>(opcional)</span>
          </label>
          <textarea
            id="tutor-ai-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Por ejemplo: ¿qué estructuras se distinguen?"
            rows={3}
            maxLength={500}
          />

          <label className="tutor-ai-consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>
              Confirmo que es material educativo anonimizado y entiendo que la
              imagen se enviará al servicio de IA para generar la explicación.
            </span>
          </label>

          <button
            className="tutor-ai-submit"
            type="submit"
            disabled={!file || !consent || loading}
          >
            {loading ? <LoaderCircle className="tutor-ai-spinner" size={17} /> : <Send size={16} />}
            {loading ? "Analizando imagen…" : "Solicitar explicación"}
          </button>

          {errorMessage && <p className="tutor-ai-error" role="alert">{errorMessage}</p>}
        </div>

        <section className="tutor-ai-result" aria-live="polite" aria-label="Explicación educativa">
          <div className="tutor-ai-result-heading">
            <span><Brain size={18} aria-hidden="true" /></span>
            <div>
              <h3>Explicación educativa</h3>
              <p>Orientación sobre una imagen; no es un diagnóstico.</p>
            </div>
          </div>

          {analysis ? (
            <div className="tutor-ai-analysis">{analysis}</div>
          ) : (
            <div className="tutor-ai-empty">
              <ShieldCheck size={27} aria-hidden="true" />
              <p>
                Selecciona una imagen anonimizada y acepta el aviso para
                consultar una explicación.
              </p>
            </div>
          )}
        </section>
      </form>
    </section>
  );
}
