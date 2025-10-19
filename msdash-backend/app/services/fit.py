# app/services/fit.py
import numpy as np
from typing import Literal, Dict, Any

FitType = Literal["Linear", "Quadratic"]
Weighting = Literal["None", "1/x", "1/x^2"]

def _weights(x: np.ndarray, mode: Weighting) -> np.ndarray:
    if mode == "None":
        return np.ones_like(x, dtype=float)
    if mode == "1/x":
        w = np.where(x != 0, 1.0 / np.abs(x), 0.0)
    else:  # "1/x^2"
        w = np.where(x != 0, 1.0 / (x**2), 0.0)
    w = np.where(np.isfinite(w) & (w > 0), w, 1e-12)
    return w

def _design(x: np.ndarray, fit_type: FitType) -> np.ndarray:
    if fit_type == "Linear":
        return np.column_stack([np.ones_like(x), x])          # y = a0 + a1 x
    else:
        return np.column_stack([np.ones_like(x), x, x**2])    # y = a0 + a1 x + a2 x^2

def sample_curve(coeffs: Dict[str, float], fit_type: FitType, x_min: float, x_max: float, n: int = 100):
    xs = np.linspace(x_min, x_max, n)
    if fit_type == "Linear":
        a0, a1 = coeffs["a0"], coeffs["a1"]
        ys = a0 + a1 * xs
    else:
        a0, a1, a2 = coeffs["a0"], coeffs["a1"], coeffs.get("a2", 0.0)
        ys = a0 + a1 * xs + a2 * xs**2
    return xs.tolist(), ys.tolist()

def fit_curve(x: np.ndarray, y: np.ndarray, fit_type: FitType, weighting: Weighting) -> Dict[str, Any]:
    x = np.asarray(x, dtype=float)
    y = np.asarray(y, dtype=float)

    w = _weights(x, weighting)
    X = _design(x, fit_type)

    # WLS: solve (X^T W X) b = X^T W y
    W = np.diag(w)
    XT_W = X.T @ W
    beta, *_ = np.linalg.lstsq(XT_W @ X, XT_W @ y, rcond=None)

    y_pred = X @ beta
    resid  = y - y_pred

    ss_res = float(np.sum(resid**2))
    ss_tot = float(np.sum((y - y.mean())**2)) if len(y) > 1 else 0.0
    r2 = None if ss_tot == 0 else 1.0 - ss_res/ss_tot

    if fit_type == "Linear":
        coeffs = {"a0": float(beta[0]), "a1": float(beta[1])}
    else:
        coeffs = {"a0": float(beta[0]), "a1": float(beta[1]), "a2": float(beta[2])}

    return {
        "coeffs": coeffs,
        "metrics": {"r2": r2, "n": int(len(x)), "weighting": weighting, "fit_type": fit_type},
        "y_pred": y_pred.tolist(),
        "resid": resid.tolist(),
    }
