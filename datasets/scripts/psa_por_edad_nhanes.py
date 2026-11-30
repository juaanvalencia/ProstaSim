"""PSA by age in the general male population (NHANES 2009-2010, CDC).

Download these two public files into datasets/nhanes/ (they are not versioned):
    https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2009/DataFiles/PSA_F.XPT
    https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2009/DataFiles/DEMO_F.XPT

Usage (from the repository root; needs pandas):
    python datasets/scripts/psa_por_edad_nhanes.py

Percentiles use the exam sample weights (WTMEC2YR), as the CDC requires, so they
describe the population and not only the sampled men.
"""

from pathlib import Path

import numpy as np
import pandas as pd

FOLDER = Path(__file__).resolve().parents[1] / "nhanes"
AGE_GROUPS = [(40, 49), (50, 59), (60, 69), (62, 72), (70, 80)]


def weighted_quantiles(values, weights, quantiles):
    order = np.argsort(values)
    values, weights = values[order], weights[order]
    cumulative = (np.cumsum(weights) - 0.5 * weights) / weights.sum()
    return [float(np.interp(q, cumulative, values)) for q in quantiles]


def main():
    psa = pd.read_sas(FOLDER / "PSA_F.XPT", format="xport")[["SEQN", "LBXP1"]]
    demo = pd.read_sas(FOLDER / "DEMO_F.XPT", format="xport")[["SEQN", "RIAGENDR", "RIDAGEYR", "WTMEC2YR"]]
    men = psa.merge(demo, on="SEQN").dropna(subset=["LBXP1"])
    men = men[men.RIAGENDR == 1]
    print(f"NHANES 2009-2010: {len(men)} hombres con PSA medido")

    for low, high in AGE_GROUPS:
        group = men[(men.RIDAGEYR >= low) & (men.RIDAGEYR <= high)]
        p25, p50, p75, p95 = weighted_quantiles(
            group.LBXP1.to_numpy(), group.WTMEC2YR.to_numpy(), [0.25, 0.5, 0.75, 0.95]
        )
        print(f"{low}-{high} años: n={len(group):4}  P25={p25:.2f}  mediana={p50:.2f}  "
              f"P75={p75:.2f}  P95={p95:.2f} ng/mL")


if __name__ == "__main__":
    main()
