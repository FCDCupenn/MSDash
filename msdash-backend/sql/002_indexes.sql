CREATE INDEX IF NOT EXISTS idx_cl_run_anal_included
  ON calibration_levels (run_id, analyte_component_id, included);
CREATE INDEX IF NOT EXISTS idx_im_join
  ON is_measurements (project_id, study_id, sample_id, analyte_component_id, is_component_id);
