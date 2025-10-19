import React, { useEffect, useState } from 'react'
import api from '../api'
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

export default function ISAreas({runId, analyteId, isId}){
  const [options,setOptions]=useState([])
  const [data,setData]=useState([])
  const [msg,setMsg]=useState('')

  useEffect(()=>{
    const loadOpts=async()=>{
      setMsg('')
      if(!runId || !analyteId) return
      try{
        const {data}=await api.get('/is/options',{params:{run_id:runId, analyte_component_id:analyteId}})
        setOptions(data.is_component_ids||[])
      }catch(e){ setMsg(e?.response?.data?.detail||e.message) }
    }
    loadOpts()
  },[runId,analyteId])

  useEffect(()=>{
    const load=async()=>{
      setData([]); setMsg('')
      if(!runId || !isId) return
      try{
        const {data}=await api.get('/is/areas',{params:{run_id:runId, is_component_id:isId}})
        const rows = (data||[]).map((r,i)=>({idx:i+1, label:r.source_label, area:r.is_area}))
        setData(rows)
      }catch(e){ setMsg(e?.response?.data?.detail||e.message) }
    }
    load()
  },[runId,isId])

  return (
    <div className="card">
      <h3>Internal Standard Areas</h3>
      <div className="row">
        <div className="col">
          <label>IS</label>
          <select value={isId||''} onChange={e=>window.dispatchEvent(new CustomEvent('setIs',{detail:parseInt(e.target.value)}))}>
            {options.map(id=> <option key={id} value={id}>{id}</option>)}
          </select>
        </div>
      </div>
      <LineChart width={920} height={320} data={data}>
        <CartesianGrid stroke="#1f2937" />
        <XAxis dataKey="idx" tick={{fill:'#9aa8c7'}} />
        <YAxis tick={{fill:'#9aa8c7'}} />
        <Tooltip />
        <Line type="monotone" dataKey="area" stroke="#a78bfa" dot={false} />
      </LineChart>
      {msg && <small className="error">{msg}</small>}
      <div><small className="mono">Switch IS from the dropdown to inspect stability.</small></div>
    </div>
  )
}
