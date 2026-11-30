"""Profiles real PI-CAI patients that match each clinical case of PROSTA-SIM.

Usage (from the repository root, standard library only):
    python datasets/scripts/perfil_picai.py

Reads datasets/picai/marksheet.csv and prints, for each case profile, the median and
the typical range (25th-75th percentile) of age, PSA, PSA density and prostate volume.
"""

import csv
import statistics
from pathlib import Path

MARKSHEET = Path(__file__).resolve().parents[1] / "picai" / "marksheet.csv"


def number(value):
    try:
        return float(value)
    except ValueError:
        return None


def max_pirads(row):
    scores = [int(score) for score in row["lesion_PIRADS"].split(",") if score.strip().isdigit()]
    return max(scores) if scores else None


def summary(values):
    values = sorted(value for value in values if value is not None)
    if len(values) < 4:
        return f"n={len(values)}"
    p25, _, p75 = statistics.quantiles(values, n=4)
    return f"n={len(values)}  mediana={statistics.median(values):.2f}  P25-P75={p25:.2f}-{p75:.2f}"


PROFILES = {
    "Caso 02 · cáncer clínicamente significativo, PI-RADS 5": lambda r: r["case_csPCa"] == "YES" and max_pirads(r) == 5,
    "Caso 03 · cáncer clínicamente significativo, PI-RADS 4": lambda r: r["case_csPCa"] == "YES" and max_pirads(r) == 4,
    "Caso 04 · sin cáncer significativo, PI-RADS 1-2": lambda r: r["case_csPCa"] == "NO" and (max_pirads(r) or 0) <= 2,
    "Caso 06 · PI-RADS 3": lambda r: max_pirads(r) == 3,
}


def main():
    with MARKSHEET.open(encoding="utf-8") as file:
        rows = list(csv.DictReader(file))
    print(f"PI-CAI: {len(rows)} pacientes")

    for name, matches in PROFILES.items():
        group = [row for row in rows if matches(row)]
        print(f"\n{name}: {len(group)} pacientes")
        for field in ("patient_age", "psa", "psad", "prostate_volume"):
            print(f"  {field:16} {summary(number(row[field]) for row in group)}")

    pirads3 = [row for row in rows if max_pirads(row) == 3 and number(row["psad"]) is not None]
    for label, matches in (
        ("densidad < 0,15", lambda density: density < 0.15),
        ("densidad > 0,20", lambda density: density > 0.20),
    ):
        group = [row for row in pirads3 if matches(number(row["psad"]))]
        positives = sum(row["case_csPCa"] == "YES" for row in group)
        print(f"\nPI-RADS 3 con {label}: {len(group)} pacientes, {positives} con cáncer significativo "
              f"({100 * positives / max(len(group), 1):.0f} %)")


if __name__ == "__main__":
    main()
