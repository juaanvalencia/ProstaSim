import { describe, expect, it } from "vitest";

import { caseTemplates } from "../../../../src/components/clinicalCases/data/casesData";
import { buildCaseVariant } from "../../../../src/components/clinicalCases/logic/caseVariants";

const parseNumbers = (text) => [...text.matchAll(/(\d+(?:,\d+)?)/g)].map(([value]) => Number(value.replace(",", ".")));

// The palpation exercise asks the student to describe what the 3D model shows when
// touched, so it may only ask about findings the model can display. Pain or
// temperature cannot be seen; cases built on them must not have the exercise.
const FINDINGS_THE_MODEL_SHOWS = ["size", "consistency", "surface", "nodule", "location"];

describe("palpation exercise", () => {
  const withPalpation = caseTemplates.filter((template) => template.palpation);

  it.each(withPalpation.map((template) => [template.id, template]))(
    "%s only asks about findings the 3D model can show",
    (_, template) => {
      template.palpation.findings.forEach((finding) => {
        expect(FINDINGS_THE_MODEL_SHOWS, `"${finding.label}" cannot be seen on the model`).toContain(finding.id);
      });
    }
  );
});

// PSA density = PSA / prostate volume. A case that reports it must also report
// the volume it was computed from, and both must agree with its PSA values, for
// every patient the case can show (values come from real PI-CAI patients).
describe("clinical case data", () => {
  const withDensity = caseTemplates.filter((template) => template.tests.some((test) => test.id === "psa-density"));
  const SEEDS = Array.from({ length: 60 }, (_, index) => index * 104729 + 3);

  it.each(withDensity.map((template) => [template.id, template]))(
    "%s reports a PSA density consistent with its PSA and prostate volume",
    (_, template) => {
      SEEDS.forEach((seed) => {
        const { tests } = buildCaseVariant(template, seed);
        const byId = Object.fromEntries(tests.map((test) => [test.id, test]));
        const psaValues = parseNumbers(byId.psa.value);
        const psa = psaValues.reduce((sum, value) => sum + value, 0) / psaValues.length;
        const [density] = parseNumbers(byId["psa-density"].value);
        const volumeText = tests.map((test) => test.value).find((value) => /volumen \d+ mL/.test(value));

        expect(volumeText, "the case must report the prostate volume").toBeDefined();
        const volume = Number(volumeText.match(/volumen (\d+) mL/)[1]);
        expect(Math.abs(psa / volume - density)).toBeLessThanOrEqual(0.01);
      });
    }
  );
});
