import { describe, expect, it } from "vitest";

import { caseTemplates } from "../../../src/components/clinicalCases/data/casesData";
import { buildCaseContext } from "../../../src/components/tutor/caseContext";

// The tutor's Edge Function keeps at most this many characters of the case data.
const MAX_CASE_CONTEXT_CHARS = 8_000;

describe("buildCaseContext", () => {
  it.each(caseTemplates.map((template) => [template.id, template]))(
    "gives the tutor the whole reasoning of %s within the size the tutor accepts",
    (_, template) => {
      const context = buildCaseContext(template);

      expect(context.length).toBeLessThanOrEqual(MAX_CASE_CONTEXT_CHARS);
      expect(context).toContain(template.topic);
      template.tests.forEach((test) => expect(context).toContain(test.name));
      template.questions.forEach((question) => {
        const correct = question.options.find((option) => option.id === question.correctOptionId);
        // Some answers carry the real patient's value ({densidad}); compare the fixed part.
        expect(context).toContain(`Respuesta correcta: ${correct.text.split("{")[0]}`);
      });
      expect(context).toContain("Análisis:");
      expect(context).not.toMatch(/\{\w+\}/);
    }
  );

  it("marks which tests are indicated and which are not", () => {
    const context = buildCaseContext(caseTemplates[0]);

    expect(context).toMatch(/Resonancia multiparamétrica \(no indicada\)/);
    expect(context).toMatch(/Tacto rectal \(indicada\)/);
  });

  it("always describes the same version of a case", () => {
    expect(buildCaseContext(caseTemplates[1])).toBe(buildCaseContext(caseTemplates[1]));
  });
});
