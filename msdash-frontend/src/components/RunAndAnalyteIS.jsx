import React, { useEffect, useState } from 'react'
import api from '../api'

export default function RunAndAnalyteIS({runId,setRunId, analyteId,setAnalyteId, isId,setIsId}){
  const [opts,setOpts]=useState({analyte_component_ids:[], is_component_ids:[]})
  const [err,setErr]=useState('')

  useEffect(()=>{
    const fetchOpts=async()=>{
      setErr('')
      if(!runId) return
      try{
        const {data}=await api.get('/fit/options',{params:{run_id:runId}})
        setOpts(data)
        if(data.analyte_component_ids?.length && !analyteId) setAnalyteId(data.analyte_component_ids[0])
        if(data.is_component_ids?.length && !isId) setIsId(data.is_component_ids[0])
      }catch(e){
        setErr(e?.response?.data?.detail||e.message)
      }
    }
    fetchOpts()
  },[runId])

  return (
    <div className="card">
      <h3>Run / Analyte / IS</h3>
      <div className="row">
        <div className="col">
          <label>Run ID</label>
          <input type="number" value={runId||''} onChange={e=>setRunId(parseInt(e.target.value||0)||'')} placeholder="e.g. 1"/>
        </div>
        <div className="col">
          <label>Analyte</label>
          <select value={analyteId||''} onChange={e=>setAnalyteId(parseInt(e.target.value))}>
            {/* Prefer new shape with names; fallback to legacy id list */}
            {(opts.analytes?.length ? opts.analytes : (opts.analyte_component_ids||[])).map(opt => {
              const id   = typeof opt === 'object' ? opt.id   : opt
              const name = typeof opt === 'object' ? opt.name : String(opt)
              return <option key={id} value={id}>{name}</option>
            })}
          </select>
        </div>

        <div className="col">
          <label>Internal Standard (IS)</label>
          <select value={isId||''} onChange={e=>setIsId(parseInt(e.target.value))}>
            {(opts.iss?.length ? opts.iss : (opts.is_component_ids||[])).map(opt => {
              const id   = typeof opt === 'object' ? opt.id   : opt
              const name = typeof opt === 'object' ? opt.name : String(opt)
              return <option key={id} value={id}>{name}</option>
            })}
          </select>
        </div>

      </div>
      {err && <small className="error">{err}</small>}
      <div><small className="mono">Tip: options come from /fit/options</small></div>
    </div>
  )
}
