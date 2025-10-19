// src/components/CalLevels.jsx
import React, { useEffect, useMemo, useState } from 'react'
import api from '../api'
import {
  ResponsiveContainer,
  ComposedChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Scatter,
  Line
} from 'recharts'

export default function CalLevels({
  projectId,
  studyId,
  runId,
  analyteId,
  isId,
  onFitReady
}) {
  const [levels, setLevels] = useState([])
  const [fitType, setFitType] = useState('Linear')       // "Linear" | "Quadratic"
  const [weighting, setWeighting] = useState('None')     // "None" | "1/x" | "1/x^2"
  const [selected, setSelected] = useState(new Set())    // cal_level_id set
  const [fit, setFit] = useState(null)                   // server response
  const [msg, setMsg] = useState('')

  // ---------- Load levels whenever run/analyte/IS changes ----------
  useEffect(() => {
    let ignore = false
    ;(async () => {
      setMsg('')
      setFit(null)
      setSelected(new Set())

      if (!(runId && analyteId && isId)) return

      try {
        const { data } = await api.get('/fit/levels', {
          params: {
            run_id: runId,
            analyte_component_id: analyteId,
            is_component_id: isId
          }
        })
        if (ignore) return
        setLevels(data)

        // Preselect "included" rows that have a valid y
        const initial = new Set(
          data
            .filter((r) => r.included && r.y_observed != null)
            .map((r) => r.cal_level_id)
        )
        setSelected(initial)
      } catch (e) {
        if (!ignore) setMsg(e?.response?.data?.detail || e.message)
      }
    })()
    return () => {
      ignore = true
    }
  }, [runId, analyteId, isId])

  // ---------- Helpers ----------
  const toggle = (id) => {
    const n = new Set(selected)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    setSelected(n)
  }
  const useAll = () => {
    setSelected(
      new Set(levels.filter((x) => x.y_observed != null).map((x) => x.cal_level_id))
    )
  }
  const clearSel = () => setSelected(new Set())

  const needPoints = fitType === 'Linear' ? 2 : 3
  const selectedRows = useMemo(
    () =>
      levels
        .filter((l) => selected.has(l.cal_level_id) && l.y_observed != null)
        .map((l) => ({
          id: l.cal_level_id,
          x: +l.x_nominal,
          y: +l.y_observed
        }))
        .sort((a, b) => a.x - b.x),
    [levels, selected]
  )

  // ---------- Request a fit preview ----------
  const doFit = async () => {
    setMsg('')

    if (!(projectId && studyId && runId)) {
      setMsg('Project / Study / Run are required.')
      return
    }
    if (selectedRows.length < needPoints) {
      setMsg(`Select at least ${needPoints} levels for a ${fitType} fit.`)
      return
    }

    try {
      const { data } = await api.post('/fit/preview', {
        project_id: projectId,
        study_id: studyId,
        run_id: runId,
        analyte_component_id: analyteId,
        is_component_id: isId,
        fit_type: fitType,
        weighting,
        cal_level_ids: selectedRows.map((r) => r.id)
      })
      setFit(data)
      onFitReady?.({ coeffs: data.coeffs, analyteId, isId })
    } catch (e) {
      setMsg(e?.response?.data?.detail || e.message)
    }
  }

  // ---------- Chart data ----------
  const scatterData = useMemo(
    () =>
      levels
        .filter((l) => l.y_observed != null)
        .map((l) => ({
          x: +l.x_nominal,
          y: +l.y_observed,
          id: l.cal_level_id,
          sel: selected.has(l.cal_level_id)
        })),
    [levels, selected]
  )

  // a dashed polyline through the selected points (visual cue)
  const connectData = selectedRows.map(({ x, y }) => ({ x, y }))

  // smooth fitted line across x-range
  const lineData = useMemo(() => {
    if (!fit || !scatterData.length) return []
    const xs = scatterData.map((p) => p.x)
    const xmin = Math.min(...xs)
    const xmax = Math.max(...xs)
    if (!isFinite(xmin) || !isFinite(xmax)) return []

    const steps = 100
    const dx = (xmax - xmin) / steps || 1
    const { a0 = 0, a1 = 0, a2 = 0 } = fit.coeffs || {}

    const arr = []
    for (let i = 0; i <= steps; i++) {
      const x = xmin + i * dx
      const y = a0 + a1 * x + a2 * x * x
      arr.push({ x, y })
    }
    return arr
  }, [fit, scatterData])

  return (
    <div className="card">
      <h3>Calibration Levels</h3>

      <div className="row">
        <div className="col">
          <label>Fit type</label>
          <select value={fitType} onChange={(e) => setFitType(e.target.value)}>
            <option>Linear</option>
            <option>Quadratic</option>
          </select>
        </div>

        <div className="col">
          <label>Weighting</label>
          <select value={weighting} onChange={(e) => setWeighting(e.target.value)}>
            <option>None</option>
            <option>1/x</option>
            <option>1/x^2</option>
          </select>
        </div>

        <div className="col" style={{ alignSelf: 'end', gap: 8, display: 'flex' }}>
          <button onClick={useAll}>Use all</button>
          <button onClick={clearSel}>Clear</button>
          <button className="primary" onClick={doFit}>
            Preview Fit ({selectedRows.length} / need ≥ {needPoints})
          </button>
        </div>
      </div>

      <div className="row">
        {/* -------- Left: table -------- */}
        <div className="col">
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Use</th>
                  <th>Level</th>
                  <th>Rep</th>
                  <th>x (nominal)</th>
                  <th>analyte area</th>
                  <th>IS area</th>
                  <th>y (area ratio)</th>
                </tr>
              </thead>
              <tbody>
                {levels.map((l) => {
                  const checked = selected.has(l.cal_level_id)
                  return (
                    <tr key={l.cal_level_id} className={checked ? 'row-sel' : ''}>
                      <td>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(l.cal_level_id)}
                          disabled={l.y_observed == null}
                          title={l.y_observed == null ? 'No y observed' : ''}
                        />
                      </td>
                      <td>{l.level_name ?? ''}</td>
                      <td>{l.replicate_idx ?? ''}</td>
                      <td>{l.x_nominal}</td>
                      <td>{l.analyte_area ?? ''}</td>
                      <td>{l.is_area ?? ''}</td>
                      <td>{l.y_observed ?? ''}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* -------- Right: chart + metrics -------- */}
        <div className="col">
          <ResponsiveContainer width="100%" height={360}>
            <ComposedChart>
              <CartesianGrid stroke="#1f2937" />
              <XAxis
                dataKey="x"
                type="number"
                tick={{ fill: '#9aa8c7' }}
                stroke="#374151"
                domain={['auto', 'auto']}
              />
              <YAxis
                dataKey="y"
                type="number"
                tick={{ fill: '#9aa8c7' }}
                stroke="#374151"
                domain={['auto', 'auto']}
              />
              <Tooltip />

              {/* dots (selected = brighter) */}
              <Scatter
                data={scatterData}
                shape={({ cx, cy, payload }) => (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={payload.sel ? 4 : 3}
                    fill={payload.sel ? '#60a5fa' : '#9ca3af'}
                  />
                )}
              />

              {/* dashed line connecting selected points */}
              {connectData.length >= 2 && (
                <Line
                  type="linear"
                  dataKey="y"
                  data={connectData}
                  dot={false}
                  stroke="#9ca3af"
                  strokeDasharray="4 4"
                />
              )}

              {/* fitted curve */}
              {lineData.length > 0 && (
                <Line
                  type="monotone"
                  dataKey="y"
                  data={lineData}
                  dot={false}
                  stroke="#34d399"
                  strokeWidth={2}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>

          {/* metrics */}
          {fit && (
            <div className="metrics" style={{ marginTop: 8 }}>
              <div className="metric">
                <b>R²</b> {Number(fit.metrics?.r2 ?? 0).toFixed(4)}
              </div>
              <div className="metric">
                <b>Adj R²</b> {Number(fit.metrics?.adj_r2 ?? 0).toFixed(4)}
              </div>
              <div className="metric">
                <b>RMSE</b>{' '}
                {Number(fit.metrics?.rmse ?? 0).toExponential(3)}
              </div>
              <div className="metric">
                <b>Coeffs</b>{' '}
                <small className="mono">
                  a0={Number(fit.coeffs?.a0 ?? 0).toExponential(3)}, a1=
                  {Number(fit.coeffs?.a1 ?? 0).toExponential(3)}
                  {fitType === 'Quadratic' && (
                    <>
                      , a2={Number(fit.coeffs?.a2 ?? 0).toExponential(3)}
                    </>
                  )}
                </small>
              </div>
            </div>
          )}
        </div>
      </div>

      {msg && <small className="error">{msg}</small>}
    </div>
  )
}

