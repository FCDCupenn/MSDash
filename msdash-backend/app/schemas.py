from pydantic import BaseModel, Field
from typing import List, Optional, Literal, Dict

class ProjectCreate(BaseModel):
    project_name: str = Field(min_length=1, max_length=255)

class ProjectOut(BaseModel):
    project_id: int
    project_name: str

class ProjectUpdate(BaseModel):
    project_name: Optional[str] = None  # new name

class StudyCreate(BaseModel):
    project_id: int
    study_no: str = Field(min_length=1, max_length=255)
    study_name: Optional[str] = None

class StudyOut(BaseModel):
    study_id: int
    project_id: int
    study_no: str
    study_name: Optional[str] = None

class StudyUpdate(BaseModel):
    study_no: Optional[str] = None      # can change study number
    study_name: Optional[str] = None    # rename title/study_name

class LevelRow(BaseModel):
    cal_level_id: int
    level_name: Optional[str]
    replicate_idx: Optional[int]
    x_nominal: float
    analyte_area: Optional[float]
    is_area: Optional[float]
    y_observed: Optional[float]
    included: bool

class FitPreviewIn(BaseModel):
    project_id: int
    study_id: int
    run_id: int
    analyte_component_id: int
    is_component_id: int
    fit_type: Literal["Linear","Quadratic"] = "Linear"
    weighting: Literal["None","1/x","1/x^2"] = "None"
    cal_level_ids: List[int]

class FitPointOut(BaseModel):
    cal_level_id: int
    x_nominal: float
    y_observed: float
    y_pred: float
    resid: float

class FitPreviewOut(BaseModel):
    coeffs: dict
    metrics: dict
    points: List[FitPointOut]
    curve_xy: Dict[str, List[float]]   # {"xs":[...], "ys":[...]}

class QuantifyPreviewIn(BaseModel):
    project_id: int
    study_id: int
    run_id: int
    analyte_component_id: int
    is_component_id: int
    a0: float
    a1: float
    a2: float = 0.0

class UnknownQuantRow(BaseModel):
    sample_id: int
    source_label: str
    matrix: Optional[str] = None
    group_no: Optional[int] = None
    time_hr: Optional[float] = None
    y_unknown: Optional[float]
    conc_est: Optional[float]
    flag: Optional[str] = None
    day: Optional[int] = None

class UnknownQuantOut(BaseModel):
    analyte_component_id: int
    is_component_id: int
    points: List[UnknownQuantRow]

class ISOptionsOut(BaseModel):
    is_component_ids: List[int]
