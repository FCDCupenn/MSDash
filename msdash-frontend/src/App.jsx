import React, { useEffect, useState } from 'react'
import ProjectStudyForm from './components/ProjectStudyForm.jsx'
import RunAndAnalyteIS from './components/RunAndAnalyteIS.jsx'
import CalLevels from './components/CalLevels.jsx'
import Unknowns from './components/Unknowns.jsx'
import ISAreas from './components/ISAreas.jsx'
import StudiesBrowser from './components/StudiesBrowser.jsx'

export default function App(){
  const [tab,setTab] = useState('registry')

  // 🔹 Centralized project/study context
  const [ctx, setCtx] = useState({
    project_id: undefined,
    project_name: '',
    study_id: undefined,
    study_no: '',
    study_name: ''
  })

  const [runId, setRunId] = useState(1)
  const [analyteId, setAnalyteId] = useState('')
  const [isId, setIsId] = useState('')
  const [coeffs, setCoeffs] = useState(null)

  // (kept from your code)
  useEffect(() => {
    const handler = (e) => setIsId(e.detail)
    window.addEventListener('setIs', handler)
    return () => window.removeEventListener('setIs', handler)
  }, [])

  return (
    <div className="container">
      <h1>MS Dash</h1>

      <div className="tabs">
        <button className={tab==='registry'?'active':''} onClick={()=>setTab('registry')}>Register</button>
        <button className={tab==='cal'?'active':''} onClick={()=>setTab('cal')}>Calibration</button>
        <button className={tab==='unknowns'?'active':''} onClick={()=>setTab('unknowns')}>Unknowns</button>
        <button className={tab==='is'?'active':''} onClick={()=>setTab('is')}>IS QC</button>
      </div>

      {/* Register & Update project/study */}
    {tab==='registry' && (
  <>
    <ProjectStudyForm value={ctx} onChange={setCtx} />
    {/* List & pick a study for the selected project */}
    {ctx.project_id && (
      <StudiesBrowser
        projectId={ctx.project_id}
        onPick={(st) => setCtx({
          ...ctx,
          study_id: st.study_id,
          study_no: st.study_no,
          study_name: st.study_name
        })}
      />
    )}
  </>
)}

      {/* Picker for run / analyte / IS (works the same) */}
      {tab!=='registry' && (
        <RunAndAnalyteIS
          runId={runId} setRunId={setRunId}
          analyteId={analyteId} setAnalyteId={setAnalyteId}
          isId={isId} setIsId={setIsId}
        />
      )}

      {/* Calibration tab */}
      {tab==='cal' && (
        <CalLevels
          projectId={ctx.project_id}
          studyId={ctx.study_id}
          runId={runId}
          analyteId={analyteId}
          isId={isId}
          onFitReady={({ coeffs }) => setCoeffs(coeffs)}
        />
      )}

      {/* Unknowns tab */}
      {tab==='unknowns' && (
        <Unknowns
          projectId={ctx.project_id}
          studyId={ctx.study_id}
          runId={runId}
          analyteId={analyteId}
          isId={isId}
          coeffs={coeffs}
        />
      )}

      {/* IS QC tab */}
      {tab==='is' && (
        <ISAreas
          runId={runId}
          analyteId={analyteId}
          isId={isId}
        />
      )}

      <div className="card">
        <small className="mono">
          API: {import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000'}
        </small>
        <br/>
        <small className="mono">
          Current: {ctx.project_name ? `${ctx.project_name} (P${ctx.project_id})` : '—'}
          {ctx.study_id ? ` · ${ctx.study_no} (${ctx.study_name}) [S${ctx.study_id}]` : ''}
        </small>
      </div>
    </div>
  )
}
