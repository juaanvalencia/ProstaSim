import { describe, expect, it } from "vitest";

import { caseTemplates } from "../../../../src/components/clinicalCases/data/casesData";

const parseNumbers = (text) => [...text.matchAll(/(\d+(?:,\d+)?)/g)].map(([value]) => Number(value.replace(",", ".")));

// PSA density = PSA / prostate volume. A case that reports it must also report
// the volume it was computed from, and both must agree with its PSA values.
describe("clinical case data", () => {
  const withDensity = caseTemplates.filter((template) => template.tests.some((test) => test.id === "psa-density"));

  it.each(withDensity.map((template) => [template.id, template]))(
    "%s reports a PSA density consistent with its PSA and prostate volume",
    (_, template) => {
      const byId = Object.fromEntries(template.tests.map((test) => [test.id, test]));
      const psaValues = parseNumbers(byId.psa.value);
      const psa = psaValues.reduce((sum, value) => sum + value, 0) / psaValues.length;
      const [density] = parseNumbers(byId["psa-density"].value);
      const volumeText = template.tests.map((test) => test.value).find((value) => /volumen \d+ mL/.test(value));

      expect(volumeText, "the case must report the prostate volume").toBeDefined();
      const volume = Number(volumeText.match(/volumen (\d+) mL/)[1]);
      expect(Math.abs(psa / volume - density)).toBeLessThanOrEqual(0.02);
    }
  );
});
