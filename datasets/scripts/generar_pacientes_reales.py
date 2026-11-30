"""Builds the pools of real PI-CAI patients used by the clinical cases.

Usage (from the repository root, standard library only):
    python datasets/scripts/generar_pacientes_reales.py

Each case keeps only the real patients that fit its lesson (for example, case 04
needs a large prostate and a low PSA density, so that avoiding the biopsy stays the
right answer). The app picks one of them every time a case is opened and uses its
age, PSA and prostate volume. The result is written to
src/components/clinicalCases/data/realPatients.json.
"""

import csv
import json
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MARKSHEET = ROOT / "datasets" / "picai" / "marksheet.csv"
OUTPUT = ROOT / "src" / "components" / "clinicalCases" / "data" / "realPatients.json"


def number(value):
    try:
        return float(value)
    except ValueError:
        return None


def max_pirads(row):
    scores = [int(score) for score in row["lesion_PIRADS"].split(",") if score.strip().isdigit()]
    return max(scores) if scores else None


# Lesson of each case -> conditions every real patient must meet.
CASES = {
    # Palpable nodule with a PSA that rose from 4.1 ng/mL; normal-sized gland on DRE.
    "alberto-cancer": lambda p: p["cancer"] and p["pirads"] == 5 and 6 <= p["psa"] <= 20
    and 20 <= p["volume"] <= 40 and 60 <= p["age"] <= 78,
    # Normal DRE (normal size) but high PSA density and a PI-RADS 4 lesion.
    "jorge-cancer": lambda p: p["cancer"] and p["pirads"] == 4 and 4 <= p["psa"] <= 15
    and 20 <= p["volume"] <= 40 and p["density"] > 0.15 and 50 <= p["age"] <= 75,
    # Slightly high PSA explained by a large prostate: low density, no lesion.
    "luis-control": lambda p: not p["cancer"] and (p["pirads"] or 0) <= 2 and 4 <= p["psa"] <= 8
    and 50 <= p["volume"] <= 150 and p["density"] < 0.15 and 50 <= p["age"] <= 74,
    # Indeterminate PI-RADS 3 where a high PSA density justifies the biopsy.
    "pirads3-indeterminado": lambda p: p["pirads"] == 3 and 4 <= p["psa"] <= 15
    and 20 <= p["volume"] <= 40 and p["density"] > 0.20 and 50 <= p["age"] <= 75,
}


def patients():
    with MARKSHEET.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            age, psa, volume = (number(row[field]) for field in ("patient_age", "psa", "prostate_volume"))
            if None in (age, psa, volume) or volume <= 0:
                continue
            psa = round(psa, 1)
            volume = round(volume)
            yield {
                "study": row["study_id"],
                "age": int(age),
                "psa": psa,
                "volume": volume,
                # Rounded as shown in the app, so the thresholds hold for the shown value.
                "density": round(psa / volume, 2),
                "pirads": max_pirads(row),
                "cancer": row["case_csPCa"] == "YES",
            }


# Patients kept per case: few enough to review one by one, and the most typical of
# their group (closest to its median age, PSA and volume), so no extreme case is shown.
PATIENTS_PER_CASE = 5


def most_typical(group, count):
    medians = {key: statistics.median(p[key] for p in group) for key in ("age", "psa", "volume")}

    def distance(patient):
        return sum(abs(patient[key] - medians[key]) / medians[key] for key in medians)

    return sorted(group, key=lambda p: (distance(p), p["study"]))[:count]


def main():
    all_patients = list(patients())
    pools = {}
    for case_id, fits in CASES.items():
        group = [p for p in all_patients if fits(p)]
        chosen = sorted(most_typical(group, PATIENTS_PER_CASE), key=lambda p: p["study"])
        pools[case_id] = [
            {key: p[key] for key in ("study", "age", "psa", "volume", "density")} for p in chosen
        ]
        print(f"{case_id}: {len(chosen)} de {len(group)} pacientes reales que cumplen la lección")

    OUTPUT.write_text(
        json.dumps(
            {
                "source": "PI-CAI Public Training and Development Dataset (marksheet clínico)",
                "license": "CC BY-NC 4.0",
                "cases": pools,
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Escrito: {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
