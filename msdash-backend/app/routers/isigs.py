from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from ..db import get_db
from ..schemas import ISOptionsOut, QuantifyPreviewIn, UnknownQuantOut, UnknownQuantRow
from ..services.quantify import solve_linear, solve_quadratic

router = APIRouter(prefix="/is", tags=["internal-standards"])

@router.get("/options", response_model=ISOptionsOut)
def is_options(run_id: int, analyte_component_id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT DISTINCT im.is_component_id
          FROM calibration_levels cl
          JOIN is_measurements im
            ON im.project_id=cl.project_id
           AND im.study_id=cl.study_id
           AND im.sample_id=cl.sample_id
           AND im.analyte_component_id=cl.analyte_component_id
         WHERE cl.run_id=:r AND cl.analyte_component_id=:a
    """), {"r": run_id, "a": analyte_component_id}).fetchall()
    return {"is_component_ids": [r.is_component_id for r in rows]}

@router.get("/areas")
def is_areas(run_id: int, is_component_id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT im.sample_id, s.source_label, im.is_area
          FROM is_measurements im
          JOIN samples s ON s.sample_id = im.sample_id
         WHERE s.study_id IN (SELECT study_id FROM runs WHERE run_id=:r)
           AND im.is_component_id=:i
         ORDER BY im.sample_id
    """), {"r": run_id, "i": is_component_id}).fetchall()
    return [{"sample_id": r.sample_id, "source_label": r.source_label,
             "is_area": float(r.is_area) if r.is_area is not None else None} for r in rows]

quant_router = APIRouter(prefix="/quantify", tags=["quantify"])

@quant_router.post("/preview", response_model=UnknownQuantOut)
def quantify_preview(payload: QuantifyPreviewIn, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT u.sample_id, s.source_label,
               COALESCE(
                 u.area_ratio,
                 CASE WHEN im.is_area IS NOT NULL AND im.is_area<>0
                      THEN u.area / im.is_area END
               ) AS y_unknown
          FROM unknown_measurements u
          JOIN samples s ON s.sample_id = u.sample_id
          LEFT JOIN is_measurements im
            ON im.project_id=u.project_id
           AND im.study_id=u.study_id
           AND im.sample_id=u.sample_id
           AND im.analyte_component_id=u.analyte_component_id
           AND im.is_component_id=:isid
         WHERE u.project_id=:p AND u.study_id=:s AND s.study_id=:s
           AND u.analyte_component_id=:a
    """), {"p": payload.project_id, "s": payload.study_id,
             "a": payload.analyte_component_id, "isid": payload.is_component_id}).fetchall()

    out = []
    for r in rows:
        y = r.y_unknown
        conc = None
        flag = None
        if y is None:
            flag = "no_y"
        else:
            if abs(payload.a2) < 1e-12:
                conc = solve_linear(payload.a0, payload.a1, float(y))
            else:
                conc = solve_quadratic(payload.a0, payload.a1, payload.a2, float(y))
            if conc is None:
                flag = "no_root"
        out.append(UnknownQuantRow(
            sample_id=r.sample_id, source_label=r.source_label,
            y_unknown=None if y is None else float(y),
            conc_est=None if conc is None else float(conc),
            flag=flag
        ))
    return UnknownQuantOut(analyte_component_id=payload.analyte_component_id,
                           is_component_id=payload.is_component_id,
                           points=out)
