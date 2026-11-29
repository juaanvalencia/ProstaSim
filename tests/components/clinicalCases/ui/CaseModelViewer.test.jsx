// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

// The 3D canvas needs WebGL, which the test browser does not have; only the
// captions around it are tested here.
vi.mock("@react-three/fiber", () => ({ Canvas: () => null }));
vi.mock("../../../../src/components/anatomy/AnatomyScene", () => ({ default: () => null }));

import CaseModelViewer from "../../../../src/components/clinicalCases/ui/CaseModelViewer";

const MODEL = {
  zone: "peripheral",
  prostateScale: 1,
  nodule: { scale: 1.6, position: [0, 0, 0] },
  finding: "Nódulo en la zona periférica posterior izquierda.",
};

const PALPATING = "Estás palpando la cara posterior: el modelo muestra lo que alcanza el dedo.";

afterEach(cleanup);

describe("CaseModelViewer captions", () => {
  it("asks for tests before anything is revealed", () => {
    render(<CaseModelViewer model={MODEL} revealed={false} />);

    expect(screen.getByText(/Solicita las pruebas adecuadas/)).toBeTruthy();
    expect(screen.queryByText(PALPATING)).toBeNull();
  });

  it("explains that a smooth model while palpating means nothing is felt", () => {
    render(<CaseModelViewer model={MODEL} revealed={false} palpating />);

    expect(screen.getByText(PALPATING)).toBeTruthy();
    expect(screen.queryByText(/Solicita las pruebas adecuadas/)).toBeNull();
  });

  it("does not give away the written finding while palpating", () => {
    render(<CaseModelViewer model={MODEL} revealed palpating />);

    expect(screen.getByText(PALPATING)).toBeTruthy();
    expect(screen.queryByText(MODEL.finding)).toBeNull();
  });

  it("shows the finding once it is revealed", () => {
    render(<CaseModelViewer model={MODEL} revealed />);

    expect(screen.getByText(MODEL.finding)).toBeTruthy();
  });
});
