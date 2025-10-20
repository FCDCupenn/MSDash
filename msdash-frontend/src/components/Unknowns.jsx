// src/components/Unknowns.jsx
import React, { useEffect, useMemo, useState } from 'react'
import api from '../api'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

function tpLabelFromHours(hr) {
  if (hr == null) return '—'
  // show whole hours for integers, otherwise keep decimals
  return `${hr % 1 === 0 ? hr.toFixed(0) : hr} h`
}


export default function Unknowns({
  projectId, studyId, runId, analyteId, isId, coeffs
}) {
  const [rows, setRows]   = useState([])
  const [msg, setMsg]     = useState('')
  const [showStats, setShowStats] = useState(true)
  const [groupIdx, setGroupIdx] = useState(0)
  const canRun = projectId && studyId && analyteId && isId && coeffs

  const load = async () => {
    setMsg('')
    setRows([])
    if (!canRun) {
      setMsg('Pick Project, Study, Analyte and IS, and preview a fit first.')
      return
    }
    try {
      const body = {
        project_id: projectId,
        study_id: studyId,
        run_id: runId || 0,
        analyte_component_id: +analyteId,
        is_component_id: +isId,
        a0: coeffs.a0 ?? 0,
        a1: coeffs.a1 ?? 0,
        a2: coeffs.a2 ?? 0
      }
      const { data } = await api.post('/quant/preview', body)
      setRows(data.points || [])
    } catch (e) {
      setMsg(e?.response?.data?.detail || e.message)
    }
  }

  useEffect(() => { if (coeffs) load() /* eslint-disable-next-line */ }, [coeffs, projectId, studyId, analyteId, isId])
    // whenever rows change, reset to first group
  useEffect(() => {
    setGroupIdx(0)
  }, [rows])

  // group: group_no -> matrix -> time (hr) -> [rows]
  const byGroup = useMemo(() => {
    const gmap = new Map()
    for (const r of rows) {
      const g = r.group_no ?? 0
      if (!gmap.has(g)) gmap.set(g, new Map())
      const mmap = gmap.get(g)

      const m = r.matrix || 'Unknown'
      if (!mmap.has(m)) mmap.set(m, new Map())
      const tmap = mmap.get(m)

      // key times by a stable string to avoid float issues
      const th = r.time_hr == null ? 'null' : String(r.time_hr)
      if (!tmap.has(th)) tmap.set(th, [])
      tmap.get(th).push(r)
    }
    // sort inner arrays by time_hr asc for deterministic display
    for (const [, mmap] of gmap) {
      for (const [, tmap] of mmap) {
        const sorted = Array.from(tmap.entries()).sort((a, b) => {
          const av = a[0] === 'null' ? Number.POSITIVE_INFINITY : parseFloat(a[0])
          const bv = b[0] === 'null' ? Number.POSITIVE_INFINITY : parseFloat(b[0])
          return av - bv
        })
        // replace with sorted map
        const nmap = new Map(sorted)
        // eslint-disable-next-line no-loop-func
        for (const [k, arr] of nmap) arr.sort((x, y) => (x.sample_id - y.sample_id))
        // mutate original
        tmap.clear()
        for (const [k, arr] of nmap) tmap.set(k, arr)
      }
    }
    return gmap
  }, [rows])

  // sorted list of group numbers for pagination
  const groupList = useMemo(() => {
  const arr = Array.from(byGroup.keys())
    arr.sort((a, b) => (a ?? 0) - (b ?? 0))
    return arr
  }, [byGroup])

  const hasGroups = groupList.length > 0
  const currentGroupNo = hasGroups ? groupList[groupIdx] : null
  const currentMatrixMap = currentGroupNo != null ? byGroup.get(currentGroupNo) : null

  const prevGroup = () => setGroupIdx(i => Math.max(0, i - 1))
  const nextGroup = () => setGroupIdx(i => Math.min(groupList.length - 1, i + 1))

  // keyboard nav
    useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') prevGroup()
      if (e.key === 'ArrowRight') nextGroup()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [groupIdx, groupList.length])  // keep deps minimal

  // stats helpers
  function stats(arr) {
    const xs = arr.map(x => +x.conc_est).filter(Number.isFinite)
    const n = xs.length
    if (!n) return { n: 0, mean: null, sd: null, cv: null, min: null, max: null }
    const mean = xs.reduce((s, v) => s + v, 0) / n
    const sd = n > 1 ? Math.sqrt(xs.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1)) : 0
    const cv = mean !== 0 && n > 1 ? (100 * sd) / mean : null
    const min = Math.min(...xs)
    const max = Math.max(...xs)
    return { n, mean, sd, cv, min, max }
  }

  return (
    <div className="card">
      <h3>Unknown Concentrations</h3>

      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <button className="primary" onClick={load} disabled={!canRun}>
          Refresh Unknowns
        </button>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <input type="checkbox" checked={showStats} onChange={e => setShowStats(e.target.checked)} />
          Show summary statistics
        </label>
        {!canRun && <small>Preview a fit on the Calibration tab first.</small>}
      </div>

      {/* GROUP PAGER HEADER */}
    <div className="row" style={{ gap: 8, alignItems: 'center', marginTop: 12 }}>
      <button onClick={prevGroup} disabled={!hasGroups || groupIdx === 0}>◀︎ Prev</button>

      <div style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
        <div style={{ minWidth: 160, textAlign: 'center' }}>
          {hasGroups ? <>Group {currentGroupNo} ({groupIdx + 1} / {groupList.length})</> : 'No groups'}
        </div>
        {hasGroups && (
          <select value={groupIdx} onChange={e => setGroupIdx(+e.target.value)}>
            {groupList.map((g, i) => (
              <option key={g} value={i}>Group {g}</option>
            ))}
          </select> // add the select for direct jump
        )}
      </div>

      <button onClick={nextGroup} disabled={!hasGroups || groupIdx === groupList.length - 1}>Next ▶︎</button>
    </div>

    {/* Only render current group */}
    {hasGroups && currentMatrixMap && (
      <div key={`g-${currentGroupNo}`} style={{ marginTop: 18 }}>
        <h4 style={{ marginBottom: 6 }}>Group {currentGroupNo}</h4>

        {/* per-group chart: concentration vs sample id */}
        <div style={{ width: '100%', height: 240, marginBottom: 10 }}>
          <ResponsiveContainer>
            <BarChart
              data={Array.from(currentMatrixMap.values())
                .flatMap(tmap => Array.from(tmap.values()).flat())
                .map(r => ({ sample_id: r.sample_id, conc: r.conc_est }))
                .sort((a, b) => a.sample_id - b.sample_id)
              }
            >
              // change coloring here if desired
              <CartesianGrid stroke="#444" strokeDasharray="3 3" />
              <XAxis
                dataKey="sample_id"
                tick={{ fill: '#ddd' }}
                stroke="#ddd"
                label={{ value: 'Sample ID', position: 'insideBottom', offset: -2, fill: '#ddd' }}
              />
              <YAxis
                tick={{ fill: '#ddd' }}
                stroke="#ddd"
                label={{ value: 'Concentration', angle: -90, position: 'insideLeft', fill: '#ddd' }}
              />
              <Tooltip
                wrapperStyle={{ border: '1px solid #555' }}
                contentStyle={{ background: '#1e1e1e', border: '1px solid #555', color: '#eee' }}
              />
              <Bar dataKey="conc" fill="#6aa6ff" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {Array.from(currentMatrixMap.entries()).map(([matrix, tmap]) => (
          <div key={`g-${currentGroupNo}-${matrix}`} style={{ marginBottom: 16 }}>
            <div className="subtle" style={{ marginBottom: 4 }}>{matrix}</div>

            {/* Optional stats table per timepoint */}
            {showStats && (
              <div style={{ overflowX: 'auto', marginBottom: 10 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th className="right">n</th>
                      <th className="right">Mean</th>
                      <th className="right">SD</th>
                      <th className="right">CV%</th>
                      <th className="right">Min</th>
                      <th className="right">Max</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from(tmap.entries()).map(([th, arr]) => {
                      const s = stats(arr)
                      const timeHr = th === 'null' ? null : parseFloat(th)
                      return (
                        <tr key={`stat-${currentGroupNo}-${matrix}-${th}`}>
                          <td>{tpLabelFromHours(timeHr)}</td>
                          <td className="right">{s.n}</td>
                          <td className="right">{s.mean == null ? '—' : s.mean.toPrecision(6)}</td>
                          <td className="right">{s.sd == null ? '—' : s.sd.toPrecision(6)}</td>
                          <td className="right">{s.cv == null ? '—' : s.cv.toFixed(1)}</td>
                          <td className="right">{s.min == null ? '—' : s.min.toPrecision(6)}</td>
                          <td className="right">{s.max == null ? '—' : s.max.toPrecision(6)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Per-sample detail table */}
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Sample ID</th>
                    <th>Sample Label</th>
                    <th>Study Day</th>
                    <th>Time (h)</th>
                    <th>Matrix</th>
                    <th className="right">y = Area/IS</th>
                    <th className="right">Conc (est)</th>
                    <th>Flag</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from(tmap.entries()).flatMap(([th, arr]) => {
                    const sortedArr = [...arr].sort((a,b) => a.sample_id - b.sample_id)
                    return sortedArr.map(r => (
                      <tr key={`row-${currentGroupNo}-${matrix}-${r.sample_id}`}>
                        <td>{r.sample_id}</td>
                        <td title={r.source_label || ''} style={{ maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.source_label}
                        </td>
                        <td>{r.day ?? '—'}</td>
                        <td>{tpLabelFromHours(r.time_hr)}</td>
                        <td>{r.matrix || '—'}</td>
                        <td className="right">{r.y_unknown != null ? r.y_unknown.toPrecision(6) : '—'}</td>
                        <td className="right">{r.conc_est  != null ? r.conc_est.toPrecision(6)  : '—'}</td>
                        <td>{r.flag || ''}</td>
                      </tr>
                    ))
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    )}
        {rows.length === 0 && !msg && canRun && (
          <small>No unknowns found for this selection.</small>
        )}
        {msg && <small className="error">{msg}</small>}
      </div>
  )
}






