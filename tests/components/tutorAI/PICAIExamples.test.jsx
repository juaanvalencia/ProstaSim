// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import PICAIExamples from "../../../src/components/tutorAI/PICAIExamples.jsx";

// Rows as the public dataset viewer returns them (offset 0 and offset 5).
const ROWS = {
  0: { case_csPCa: "NO", case_ISUP: 0, t2w_middle_slice: { src: "https://img/0-t2w.png" }, adc_middle_slice: "https://img/0-adc.png", hbv_middle_slice: "", overlay_middle_slice: null },
  5: { case_csPCa: "YES", case_ISUP: 3, t2w_middle_slice: { src: "https://img/5-t2w.png" }, adc_middle_slice: "", hbv_middle_slice: "", overlay_middle_slice: "" },
};

function mockNetwork({ failList = false, imageBlob = new Blob(["png"], { type: "image/png" }) } = {}) {
  const fetchMock = vi.fn(async (url) => {
    if (url.includes("datasets-server")) {
      if (failList) return { ok: false, json: async () => ({}) };
      const offset = Number(new URL(url).searchParams.get("offset"));
      return { ok: true, json: async () => ({ rows: [{ row: ROWS[offset] }] }) };
    }
    return { ok: true, blob: async () => imageBlob };
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PICAIExamples", () => {
  it("loads the two public samples and shows the first one with its dataset label", async () => {
    mockNetwork();
    render(<PICAIExamples onSelectImage={vi.fn()} />);

    const slice = await screen.findByAltText("T2 axial del caso público 10000_1000000");
    expect(slice.getAttribute("src")).toBe("https://img/0-t2w.png");
    expect(screen.getByText("Etiqueta csPCa negativa en el conjunto")).toBeTruthy();
    expect(screen.getByText(/ISUP de referencia: 0\./)).toBeTruthy();
  });

  it("switches between samples and sequences, and disables sequences a sample does not have", async () => {
    mockNetwork();
    const user = userEvent.setup();
    render(<PICAIExamples onSelectImage={vi.fn()} />);
    await screen.findByAltText(/T2 axial/);

    await user.click(screen.getByRole("button", { name: "ADC" }));
    expect(screen.getByAltText("ADC del caso público 10000_1000000").getAttribute("src")).toBe("https://img/0-adc.png");
    expect(screen.getByRole("button", { name: "Difusión (b alto)" }).disabled).toBe(true);

    await user.click(screen.getByRole("tab", { name: /Caso 2/ }));
    expect(screen.getByText("Etiqueta csPCa positiva en el conjunto")).toBeTruthy();
    expect(screen.getByAltText("T2 axial del caso público 10005_1000005")).toBeTruthy();
  });

  it("explains when the public samples cannot be loaded and links to the viewer", async () => {
    mockNetwork({ failList: true });
    render(<PICAIExamples onSelectImage={vi.fn()} />);

    expect(await screen.findByText("No fue posible cargar las muestras públicas.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Abrir visor de muestras/ }).getAttribute("href")).toContain("huggingface.co");
  });

  it("hands the chosen slice to the tutor as an image file", async () => {
    mockNetwork();
    const onSelectImage = vi.fn();
    const user = userEvent.setup();
    render(<PICAIExamples onSelectImage={onSelectImage} />);
    await screen.findByAltText(/T2 axial/);

    await user.click(screen.getByRole("button", { name: /Usar este corte en el Tutor IA/ }));

    const [file] = onSelectImage.mock.calls[0];
    expect(file.name).toBe("PI-CAI-10000_1000000-t2w.png");
    expect(file.type).toBe("image/png");
  });

  it("does not hand over a slice larger than 3 MB", async () => {
    mockNetwork({ imageBlob: new Blob([new Uint8Array(3 * 1024 * 1024 + 1)], { type: "image/png" }) });
    const onSelectImage = vi.fn();
    const user = userEvent.setup();
    render(<PICAIExamples onSelectImage={onSelectImage} />);
    await screen.findByAltText(/T2 axial/);

    await user.click(screen.getByRole("button", { name: /Usar este corte en el Tutor IA/ }));

    expect(await screen.findByText("El corte supera el límite de 3 MB.")).toBeTruthy();
    expect(onSelectImage).not.toHaveBeenCalled();
  });

  it("credits the dataset and its license", async () => {
    mockNetwork();
    render(<PICAIExamples onSelectImage={vi.fn()} />);
    await screen.findByAltText(/T2 axial/);

    expect(screen.getByText(/CC BY-NC 4.0/)).toBeTruthy();
  });
});
