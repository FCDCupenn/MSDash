# app/routers/quant.py
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
import math

from ..db import get_db
from ..schemas import QuantifyPreviewIn, UnknownQuantRow, UnknownQuantOut

router = APIRouter(prefix="/quant", tags=["quant"])

@router.post("/preview", response_model=UnknownQuantOut)
def quantify_preview(payload: QuantifyPreviewIn, db: Session = Depends(get_db)):
    a0 = float(payload.a0)
    a1 = float(payload.a1)
    a2 = float(payload.a2 or 0.0)

    rows = db.execute(
    text("""
        SELECT
          u.sample_id,
          s.source_label,
          s.matrix,
          s.subject_group       AS group_no,
          s.nominal_day,
          s.nominal_time_min,
          u.area                AS analyte_area,
          im.is_area            AS is_area
        FROM unknown_measurements u
        JOIN samples s
          ON s.sample_id = u.sample_id
        LEFT JOIN is_measurements im
          ON im.project_id           = u.project_id
         AND im.study_id             = u.study_id
         AND im.sample_id            = u.sample_id
         AND im.analyte_component_id = u.analyte_component_id
         AND im.is_component_id      = :isid
        WHERE u.project_id = :p
          AND u.study_id   = :s
          AND u.analyte_component_id = :a
          AND s.sample_type = 'Unknown'
        ORDER BY s.subject_group, s.matrix, s.nominal_day, s.nominal_time_min, u.sample_id
    """),
    {
        "p": int(payload.project_id),
        "s": int(payload.study_id),
        "a": int(payload.analyte_component_id),
        "isid": int(payload.is_component_id),
    }
).fetchall()

    out = []
    for r in rows:
        # derive time (hours) from day/min
        day = r.nominal_day if r.nominal_day is not None else 0
        tmin = r.nominal_time_min if r.nominal_time_min is not None else 0
        time_hr = (float(tmin) / 60.0) if (r.nominal_day is not None or r.nominal_time_min is not None) else None

        y_unknown = None
        conc_est  = None
        flag      = None

        analyte_area = r.analyte_area
        is_area = r.is_area
        if analyte_area is None or is_area in (None, 0):
            flag = "Missing/zero IS or analyte area"
        else:
            y_unknown = float(analyte_area) / float(is_area)
            if abs(a2) < 1e-12:
                if abs(a1) < 1e-12:
                    flag = "Invalid linear (a1≈0)"
                else:
                    conc_est = (y_unknown - a0) / a1
            else:
                c = a0 - y_unknown
                D = a1*a1 - 4*a2*c
                if D < 0:
                    flag = "No real root"
                else:
                    sqrtD = math.sqrt(D)
                    x1 = (-a1 + sqrtD) / (2*a2)
                    x2 = (-a1 - sqrtD) / (2*a2)
                    candidates = [x for x in (x1, x2) if x is not None]
                    pos = [x for x in candidates if x >= 0]
                    conc_est = min(pos) if pos else (max(candidates) if candidates else None)

        out.append(UnknownQuantRow(
            sample_id    = int(r.sample_id),
            source_label = r.source_label,
            matrix       = r.matrix,
            group_no     = int(r.group_no) if r.group_no is not None else None,
            time_hr      = time_hr,
            # NEW:
            day          = int(r.nominal_day) if r.nominal_day is not None else None,
            time_min     = int(r.nominal_time_min) if r.nominal_time_min is not None else None,
            y_unknown    = (float(y_unknown) if y_unknown is not None else None),
            conc_est     = (float(conc_est) if conc_est is not None else None),
            flag         = flag
        ))

    def none_last(v): return (1, 0) if v is None else (0, v)
    out.sort(key=lambda q: (
        none_last((q.matrix or "").lower() if q.matrix else None),
        none_last(q.group_no),
        none_last(q.time_hr)
    ))

    return UnknownQuantOut(
        analyte_component_id=payload.analyte_component_id,
        is_component_id=payload.is_component_id,
        points=out
    )
