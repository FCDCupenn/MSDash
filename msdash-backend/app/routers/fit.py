from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text, bindparam
import numpy as np
from ..db import get_db
from ..schemas import LevelRow, FitPreviewIn, FitPreviewOut, FitPointOut
from ..services.fit import fit_curve, sample_curve

router = APIRouter(prefix="/fit", tags=["fit"])

@router.get("/options")
def fit_options(run_id: int, db: Session = Depends(get_db)):
    # analytes used in this run (from calibration_levels) + names
    anl_rows = db.execute(text("""
        SELECT DISTINCT
               cl.analyte_component_id AS id,
               c.name                   AS name
          FROM calibration_levels cl
          JOIN components c
            ON c.component_id = cl.analyte_component_id
         WHERE cl.run_id = :r
         ORDER BY id
    """), {"r": run_id}).fetchall()

    # IS present for this run (seen with those same samples) + names
    is_rows = db.execute(text("""
        SELECT DISTINCT
               im.is_component_id AS id,
               c.name             AS name
          FROM calibration_levels cl
          JOIN is_measurements im
            ON im.project_id = cl.project_id
           AND im.study_id   = cl.study_id
           AND im.sample_id  = cl.sample_id
          JOIN components c
            ON c.component_id = im.is_component_id
         WHERE cl.run_id = :r
         ORDER BY id
    """), {"r": run_id}).fetchall()

    analytes = [{"id": int(r.id), "name": r.name or f"Component {int(r.id)}"} for r in anl_rows]
    iss      = [{"id": int(r.id), "name": r.name or f"Component {int(r.id)}"} for r in is_rows]

    # keep legacy arrays so older UI code won’t break
    return {
        "analytes": analytes,
        "iss": iss,
        "analyte_component_ids": [a["id"] for a in analytes],
        "is_component_ids": [i["id"] for i in iss],
    }



@router.get("/levels", response_model=list[LevelRow])
def get_levels(run_id: int, analyte_component_id: int, is_component_id: int, db: Session = Depends(get_db)):
    rows = db.execute(text("""
        SELECT
          cal_level_id, level_name, replicate_idx,
          x_nominal, analyte_area, is_area,
          COALESCE(
            area_ratio,
            CASE WHEN is_area IS NOT NULL AND is_area <> 0
                 THEN analyte_area / is_area END
          ) AS y_observed,
          included
        FROM v_cal_level_with_is
        WHERE run_id=:run
          AND analyte_component_id=:a
          AND is_component_id=:isid
        ORDER BY level_name, COALESCE(replicate_idx,1)
    """), {"run": run_id, "a": analyte_component_id, "isid": is_component_id}).fetchall()
    return [LevelRow(**dict(r._mapping)) for r in rows]

@router.post("/preview", response_model=FitPreviewOut)
def preview_fit(payload: FitPreviewIn, db: Session = Depends(get_db)):
    if not payload.cal_level_ids:
        raise HTTPException(400, "No levels selected")

    sql = text("""
        SELECT cal_level_id, x_nominal,
               COALESCE(
                 area_ratio,
                 CASE WHEN is_area IS NOT NULL AND is_area<>0
                      THEN analyte_area / is_area END
               ) AS y_observed
          FROM v_cal_level_with_is
         WHERE project_id=:p AND study_id=:s AND run_id=:r
           AND analyte_component_id=:a AND is_component_id=:i
           AND cal_level_id IN :ids
    """).bindparams(bindparam("ids", expanding=True))

    rows = db.execute(sql, {
        "p": payload.project_id, "s": payload.study_id, "r": payload.run_id,
        "a": payload.analyte_component_id, "i": payload.is_component_id,
        "ids": list(payload.cal_level_ids)
    }).fetchall()

    # keep only rows with y
    pts = [(float(r.x_nominal), None if r.y_observed is None else float(r.y_observed), int(r.cal_level_id)) for r in rows]
    pts = [t for t in pts if t[1] is not None]

    need = 2 if payload.fit_type == "Linear" else 3
    if len(pts) < need:
        raise HTTPException(400, f"Not enough valid points to fit (need >= {need})")

    x = np.array([t[0] for t in pts], dtype=float)
    y = np.array([t[1] for t in pts], dtype=float)

    res = fit_curve(x, y, payload.fit_type, payload.weighting)
    y_pred = res["y_pred"]
    resid  = res["resid"]
    cal_ids = [t[2] for t in pts]

    # sample smooth curve between min/max X
    xs_curve, ys_curve = sample_curve(res["coeffs"], payload.fit_type, float(x.min()), float(x.max()))

    points = [FitPointOut(
                cal_level_id=c,
                x_nominal=float(xx),
                y_observed=float(yy),
                y_pred=float(yp),
                resid=float(rr))
              for c, xx, yy, yp, rr in zip(cal_ids, x.tolist(), y.tolist(), y_pred, resid)]

    return FitPreviewOut(
        coeffs=res["coeffs"],
        metrics=res["metrics"],
        points=points,
        curve_xy={"xs": xs_curve, "ys": ys_curve}
    )
