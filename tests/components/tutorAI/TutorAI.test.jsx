// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../src/services/supabase", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

// The public examples load images from the internet; here they are replaced by two
// buttons that hand the tutor a dataset slice, like the real component does.
vi.mock("../../../src/components/tutorAI/PICAIExamples", () => ({
  default: ({ onSelectImage }) => (
    <div>
      <button type="button" onClick={() => onSelectImage(new File(["png"], "PI-CAI-10000-t2w.png", { type: "" }))}>
        Usar corte de ejemplo
      </button>
      <button type="button" onClick={() => onSelectImage(new File(["x"], "PI-CAI-10000-t2w.bin", { type: "" }))}>
        Usar corte inválido
      </button>
    </div>
  ),
}));

import { supabase } from "../../../src/services/supabase";
import TutorAI from "../../../src/components/tutorAI/TutorAI.jsx";

const invoke = supabase.functions.invoke;
const image = (name = "corte.png", type = "image/png", size = 10) => new File(["a".repeat(size)], name, { type });

function renderTutor() {
  const user = userEvent.setup({ applyAccept: false });
  render(<TutorAI />);
  const input = document.getElementById("tutor-ai-image");
  const submit = screen.getByRole("button", { name: /Solicitar explicación/ });
  const consent = screen.getByRole("checkbox");
  return { user, input, submit, consent };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:preview"), revokeObjectURL: vi.fn() }));
});
afterEach(cleanup);

describe("TutorAI (tutor de imágenes)", () => {
  it("warns that it is educational and does not diagnose", () => {
    renderTutor();

    expect(screen.getByRole("note").textContent).toContain("No diagnostica ni reemplaza la valoración de un profesional");
  });

  it("only allows asking once there is an image and the consent is accepted", async () => {
    const { user, input, submit, consent } = renderTutor();
    expect(submit.disabled).toBe(true);

    await user.upload(input, image());
    expect(submit.disabled).toBe(true);
    expect(screen.getByAltText("Vista previa de la imagen seleccionada").getAttribute("src")).toBe("blob:preview");

    await user.click(consent);
    expect(submit.disabled).toBe(false);
  });

  it("rejects files that are not PNG, JPG or WEBP", async () => {
    const { user, input } = renderTutor();

    await user.upload(input, image("informe.pdf", "application/pdf"));

    expect(screen.getByRole("alert").textContent).toBe("Elige una imagen PNG, JPG o WEBP.");
    expect(screen.queryByAltText("Vista previa de la imagen seleccionada")).toBeNull();
  });

  it("rejects images larger than 3 MB", async () => {
    const { user, input } = renderTutor();

    await user.upload(input, image("grande.jpg", "image/jpeg", 3 * 1024 * 1024 + 1));

    expect(screen.getByRole("alert").textContent).toBe("La imagen debe pesar máximo 3 MB en esta primera versión.");
  });

  it("sends the image and the question to the image tutor and shows its explanation", async () => {
    invoke.mockResolvedValue({ data: { analysis: "Se distingue la zona periférica." }, error: null });
    const { user, input, submit, consent } = renderTutor();

    await user.upload(input, image());
    await user.type(screen.getByLabelText(/Qué quieres entender/), "¿Qué zonas se ven?");
    await user.click(consent);
    await user.click(submit);

    expect(await screen.findByText("Se distingue la zona periférica.")).toBeTruthy();
    const [functionName, { body }] = invoke.mock.calls[0];
    expect(functionName).toBe("prostate-image-tutor");
    expect(body.question).toBe("¿Qué zonas se ven?");
    expect(body.imageDataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it("shows the error message returned by the image tutor", async () => {
    const context = new Response(JSON.stringify({ error: "La imagen no parece una resonancia." }), { status: 422 });
    invoke.mockResolvedValue({ data: null, error: { message: "non-2xx", context } });
    const { user, input, submit, consent } = renderTutor();

    await user.upload(input, image());
    await user.click(consent);
    await user.click(submit);

    expect((await screen.findByRole("alert")).textContent).toBe("La imagen no parece una resonancia.");
  });

  it("reports an empty explanation instead of showing nothing", async () => {
    invoke.mockResolvedValue({ data: {}, error: null });
    const { user, input, submit, consent } = renderTutor();

    await user.upload(input, image());
    await user.click(consent);
    await user.click(submit);

    expect((await screen.findByRole("alert")).textContent).toBe("El servicio no devolvió una explicación.");
  });

  it("uses a slice chosen from the public examples, with a suggested question", async () => {
    const { user } = renderTutor();

    await user.click(screen.getByRole("button", { name: "Usar corte de ejemplo" }));

    expect(screen.getByText("PI-CAI-10000-t2w.png")).toBeTruthy();
    expect(screen.getByLabelText(/Qué quieres entender/).value).toContain("qué estructuras se distinguen");
  });

  it("rejects an example slice that is not an image", async () => {
    const { user } = renderTutor();

    await user.click(screen.getByRole("button", { name: "Usar corte inválido" }));

    expect(screen.getByRole("alert").textContent).toBe("El corte no es una imagen PNG, JPG o WEBP válida.");
  });
});
