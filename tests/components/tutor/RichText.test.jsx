// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";

import RichText from "../../../src/components/tutor/RichText.jsx";

const html = (text) => render(<p><RichText text={text} /></p>).container.firstChild.innerHTML;

afterEach(cleanup);

describe("RichText", () => {
  it("shows **text** in bold and *text* in italics", () => {
    expect(html("**Paso 1:** revisa la unidad *Patologías prostáticas*.")).toBe(
      "<strong>Paso 1:</strong> revisa la unidad <em>Patologías prostáticas</em>."
    );
  });

  it("leaves plain text and lone asterisks untouched", () => {
    expect(html("PSA de 2,8 ng/mL * sin cambios")).toBe("PSA de 2,8 ng/mL * sin cambios");
  });

  it("turns Markdown bullet lists into a real list, without stray asterisks", () => {
    // Shape of a real Gemini reply: "*   **Term:**" bullets mixed with "-" bullets.
    const text = "Puede elevarse por:\n*   **HPB:** crecimiento benigno.\n*   *Prostatitis:* inflamación.\n- Infecciones urinarias.";
    const { container } = render(<div><RichText text={text} /></div>);

    const items = [...container.querySelectorAll("ul > li")];
    expect(items.map((item) => item.innerHTML)).toEqual([
      "<strong>HPB:</strong> crecimiento benigno.",
      "<em>Prostatitis:</em> inflamación.",
      "Infecciones urinarias.",
    ]);
    expect(container.querySelector("p").textContent).toBe("Puede elevarse por:");
    expect(container.textContent).not.toContain("*");
  });

  it("turns numbered steps into an ordered list", () => {
    const { container } = render(<div><RichText text={"Pasos:\n1. Pedir el PSA.\n2. Hacer el tacto rectal."} /></div>);

    expect([...container.querySelectorAll("ol > li")].map((item) => item.textContent)).toEqual([
      "Pedir el PSA.",
      "Hacer el tacto rectal.",
    ]);
  });

  it("never turns the AI's text into HTML", () => {
    expect(html('**<img src=x onerror="alert(1)">**')).toBe(
      "<strong>&lt;img src=x onerror=\"alert(1)\"&gt;</strong>"
    );
  });
});
