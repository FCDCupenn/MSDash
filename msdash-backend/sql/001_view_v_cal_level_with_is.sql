CREATE OR REPLACE VIEW v_cal_level_with_is AS
SELECT
  cl.cal_level_id,
  cl.project_id, cl.study_id, cl.run_id,
  cl.analyte_component_id,
  cl.sample_id,
  s.sample_type,
  cl.level_name,
  cl.replicate_idx,
  cl.nominal_conc    AS x_nominal,
  cl.area            AS analyte_area,
  im.is_component_id,
  im.is_area,
  cl.area_ratio,
  cl.included
FROM calibration_levels cl
JOIN samples s ON s.sample_id = cl.sample_id
LEFT JOIN is_measurements im
  ON im.project_id           = cl.project_id
 AND im.study_id             = cl.study_id
 AND im.sample_id            = cl.sample_id
 AND im.analyte_component_id = cl.analyte_component_id
WHERE s.sample_type IN ('Calibrator','Standard','STD');
