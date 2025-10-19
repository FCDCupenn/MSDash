# MS Dash Backend (FastAPI)

Stateless endpoints for:
- Registering projects/studies
- Listing calibration options
- Fetching calibration levels (per chosen IS)
- Previewing fits (Linear/Quadratic, weighted)
- Previewing quantification for unknowns

## 1) Setup

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env
```

Run the SQL in `sql/` in your MySQL (DataGrip / mysql CLI).

## 2) Run

```bash
uvicorn app.main:app --reload --port 8000
```

## 3) Endpoints

- `POST /projects`
- `POST /studies`
- `GET  /fit/options?run_id=1`
- `GET  /fit/levels?run_id=1&analyte_component_id=4&is_component_id=1`
- `POST /fit/preview`
- `GET  /is/options?run_id=1&analyte_component_id=4`
- `GET  /is/areas?run_id=1&is_component_id=1`
- `POST /quantify/preview`
