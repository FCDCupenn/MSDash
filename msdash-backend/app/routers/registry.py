from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from ..db import get_db
from ..schemas import ProjectCreate, StudyCreate, ProjectUpdate, StudyUpdate, ProjectOut, StudyOut
from typing import Optional

router = APIRouter(prefix="", tags=["registry"])

# Projects
@router.post("/projects")
def create_project(body: ProjectCreate, db = Depends(get_db)):
    # Try fetch by name first (idempotent)
    row = db.execute(text("""
        SELECT project_id, project_name
        FROM projects
        WHERE project_name = :n
    """), {"n": body.project_name}).fetchone()
    if row:
        return dict(row._mapping)

    # Insert; rely on UNIQUE(project_name)
    try:
        db.execute(text("""
            INSERT INTO projects (project_name)
            VALUES (:n)
        """), {"n": body.project_name})
        db.commit()
    except IntegrityError:
        db.rollback()
        # Someone else created it between our SELECT and INSERT → fetch it
        row = db.execute(text("""
            SELECT project_id, project_name
            FROM projects
            WHERE project_name = :n
        """), {"n": body.project_name}).fetchone()
        return dict(row._mapping)

    row = db.execute(text("""
        SELECT project_id, project_name
        FROM projects
        WHERE project_name = :n
    """), {"n": body.project_name}).fetchone()
    return dict(row._mapping)

@router.patch("/projects/{project_id}")
def update_project(project_id: int, body: ProjectUpdate, db = Depends(get_db)):
    # Require at least one field
    if body.project_name is None:
        raise HTTPException(status_code=400, detail="Nothing to update")

    # Build SET clause dynamically (only what’s provided)
    sets = []
    params = {"id": project_id}

    if body.project_name is not None:
        sets.append("project_name = :project_name")
        params["project_name"] = body.project_name

    sql = f"UPDATE projects SET {', '.join(sets)} WHERE project_id = :id"
    try:
        res = db.execute(text(sql), params)
        if res.rowcount == 0:
            raise HTTPException(status_code=404, detail="Project not found")
        db.commit()
    except IntegrityError as e:
        # e.g., UNIQUE(project_name) violation
        db.rollback()
        raise HTTPException(status_code=409, detail="Project name already exists") from e

    row = db.execute(
        text("SELECT project_id, project_name FROM projects WHERE project_id=:id"),
        {"id": project_id},
    ).fetchone()
    return dict(row._mapping)

@router.get("/projects/{project_id}/studies")
def list_studies_for_project(
    project_id: int,
    q: Optional[str] = Query(None, description="Search in study_no or study_name"),
    limit: int = Query(20, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db = Depends(get_db),
):
    # Adjust the `study_name` alias if your column is called `title`
    base = """
        SELECT
            s.study_id,
            s.project_id,
            s.study_no,
            s.study_name AS study_name,
            s.created_at
        FROM studies s
        WHERE s.project_id = :pid
    """
    params = {"pid": project_id, "limit": limit, "offset": offset}

    if q:
        base += " AND (s.study_no LIKE :pat OR s.study_name LIKE :pat) "
        params["pat"] = f"%{q}%"

    # total count (for pagination)
    count_sql = "SELECT COUNT(*) AS total FROM (" + base + ") t"
    total = db.execute(text(count_sql), params).scalar()

    base += " ORDER BY s.created_at DESC, s.study_id DESC LIMIT :limit OFFSET :offset"
    rows = db.execute(text(base), params).fetchall()

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": [dict(r._mapping) for r in rows],
    }




# studies
@router.post("/studies", response_model=StudyOut)
def create_study(payload: StudyCreate, db: Session = Depends(get_db)):
    row = db.execute(text("""
        SELECT study_id, project_id, study_no, study_name
          FROM studies WHERE project_id=:p AND study_no=:s
    """), {"p": payload.project_id, "s": payload.study_no}).fetchone()
    if row:
        return dict(row._mapping)

    db.execute(text("""
        INSERT INTO studies (project_id, study_no, study_name)
        VALUES (:p, :s, :n)
    """), {"p": payload.project_id, "s": payload.study_no, "n": payload.study_name})
    sid = db.execute(text("SELECT LAST_INSERT_ID()")).scalar()
    db.commit()
    return {"study_id": sid, "project_id": payload.project_id,
            "study_no": payload.study_no, "study_name": payload.study_name}


@router.patch("/studies/{study_id}")
def update_study(study_id: int, body: StudyUpdate, db = Depends(get_db)):
    if body.study_no is None and body.study_name is None:
        raise HTTPException(status_code=400, detail="Nothing to update")

    # Your DB uses `study_name` or `title`:
    # If your column is named `title`, change the line below to:  set_parts.append("title = :study_name")
    set_parts = []
    params = {"id": study_id}

    if body.study_no is not None:
        set_parts.append("study_no = :study_no")
        params["study_no"] = body.study_no

    # CHANGE THIS depending on your studies table column name:
    # If you renamed to `study_name` (per your last step), keep this:
    if body.study_name is not None:
        set_parts.append("study_name = :study_name")
        params["study_name"] = body.study_name
    # If instead your column is still `title`, use this instead:
    # if body.study_name is not None:
    #     set_parts.append("title = :study_name")
    #     params["study_name"] = body.study_name

    sql = f"UPDATE studies SET {', '.join(set_parts)} WHERE study_id = :id"
    try:
        res = db.execute(text(sql), params)
        if res.rowcount == 0:
            raise HTTPException(status_code=404, detail="Study not found")
        db.commit()
    except IntegrityError as e:
        # e.g., UNIQUE(project_id, study_no) violation if you added that constraint
        db.rollback()
        raise HTTPException(status_code=409, detail="Study number already exists for this project") from e

    # Return the updated row (alias study_name if needed)
    row = db.execute(
        text("""
            SELECT
                s.study_id,
                s.project_id,
                s.study_no,
                /* If column is title, alias it: title AS study_name */
                s.study_name AS study_name
            FROM studies s
            WHERE s.study_id = :id
        """),
        {"id": study_id},
    ).fetchone()
    return dict(row._mapping)