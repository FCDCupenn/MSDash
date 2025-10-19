import math
from typing import Optional

def solve_linear(a0: float, a1: float, y: float) -> Optional[float]:
    if abs(a1) < 1e-12:
        return None
    return (y - a0) / a1

def solve_quadratic(a0: float, a1: float, a2: float, y: float) -> Optional[float]:
    A, B, C = a2, a1, a0 - y
    if abs(A) < 1e-12:
        return solve_linear(a0, a1, y)
    disc = B*B - 4*A*C
    if disc < 0:
        return None
    rdisc = math.sqrt(disc)
    x1 = (-B + rdisc) / (2*A)
    x2 = (-B - rdisc) / (2*A)
    candidates = [x for x in (x1, x2) if x is not None and math.isfinite(x) and x >= 0]
    if not candidates:
        return None
    return min(candidates)
