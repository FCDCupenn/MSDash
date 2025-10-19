import React, { useState } from 'react'
import api from '../api'
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

function makeHistogram(values, bins=20){
  const finite = values.filter(v=>Number.isFinite(v))
  if(!finite.length) return []
  const min = Math.min(...finite), max = Math.max(...finite)
  const step = (max-min)/(bins||1) || 1
  const edges = Array.from({length: bins+1}, (_,i)=> min + i*step)
  const counts = Array(bins).fill(0)
  for(const v of finite){
    let idx = Math.floor((v-min)/step)
    if(idx>=bins) idx=bins-1
    counts[idx]++
  }
  return counts.map((c,i)=>({bin:`${(edges[i]).toFixed(2)}–${(edges[i+1]).toFixed(2)}`, count:c}))
}

export default function Unknowns({projectId,studyId,runId, analyteId, isId, coeffs}){
  const [rows,setRows]=useState([])
  const [msg,setMsg]=useState('')

  const quantify = async()=>{
    setMsg('')
    if(!coeffs){ setMsg('Run a fit first.'); return }
    try{
      const {data}=await api.post('/quantify/preview',{
        project_id:projectId, study_id:studyId, run_id:runId,
        analyte_component_id:analyteId, is_component_id:isId,
        a0:coeffs.a0, a1:coeffs.a1, a2:coeffs.a2 || 0.0
      })
      setRows(data.points||[])
    }catch(e){ setMsg(e?.response?.data?.detail||e.message) }
  }

  const hist = makeHistogram(rows.map(r=>r.conc_est).filter(v=>v!=null), 24)

  return (
    <div className="card">
      <h3>Unknowns — Preview Concentrations</h3>
      <button className="primary" onClick={quantify}>Compute Unknowns</button>
      {msg && <div><small className="error">{msg}</small></div>}
      <div className="row">
        <div className="col">
          <div style={{maxHeight:340,overflow:'auto'}}>
            <table>
              <thead><tr><th>Sample</th><th>y (unknown)</th><th>Conc</th><th>Flag</th></tr></thead>
              <tbody>
                {rows.map(r=> (
                  <tr key={r.sample_id}>
                    <td>{r.source_label}</td>
                    <td>{r.y_unknown ?? ''}</td>
                    <td>{r.conc_est ?? ''}</td>
                    <td>{r.flag ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="col">
          <BarChart width={520} height={360} data={hist}>
            <CartesianGrid stroke="#1f2937" />
            <XAxis dataKey="bin" tick={{fill:'#9aa8c7'}} hide />
            <YAxis tick={{fill:'#9aa8c7'}} />
            <Tooltip />
            <Bar dataKey="count" fill="#34d399" />
          </BarChart>
          <small className="mono">Histogram of estimated concentrations</small>
        </div>
      </div>
    </div>
  )
}
