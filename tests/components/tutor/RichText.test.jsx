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

  it("never turns the AI's text into HTML", () => {
    expect(html('**<img src=x onerror="alert(1)">**')).toBe(
      "<strong>&lt;img src=x onerror=\"alert(1)\"&gt;</strong>"
    );
  });
});
