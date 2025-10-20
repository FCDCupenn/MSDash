// src/api.js
import axios from 'axios'

export const client = axios.create({
  baseURL: (import.meta.env.VITE_API_BASE?.replace(/\/$/, '') || 'http://127.0.0.1:8000'),
  withCredentials: false,
})

// CREATE (if you already have these elsewhere, keep one version only)
export async function createProject(data) {
  const res = await client.post('/projects', data)
  return res.data
}
export async function createStudy(data) {
  const res = await client.post('/studies', data)
  return res.data
}

// UPDATE
export async function updateProject(project_id, data) {
  const res = await client.patch(`/projects/${project_id}`, data)  // ← backticks
  return res.data
}
export async function updateStudy(study_id, data) {
  const res = await client.patch(`/studies/${study_id}`, data)     // ← backticks
  return res.data
}

export async function listStudies(project_id, { q = '', limit = 20, offset = 0 } = {}) {
  const res = await client.get(`/projects/${project_id}/studies`, {
    params: { q: q || undefined, limit, offset }
  });
  return res.data; // { total, limit, offset, items: [...] }
}


// src/api.js (append)
export async function getUnknownsSummary({ study_id, analyte_id, run_id } = {}) {
  // primary: ask the backend for a pre-aggregated summary
  try {
    const res = await client.get(`/unknowns/summary`, {
      params: {
        study_id: study_id ?? undefined,
        analyte_id: analyte_id ?? undefined,
        run_id: run_id ?? undefined,
      },
    });
    return res.data;
  } catch (err) {
    // If your backend doesn’t have this route yet, you’ll get 404 here.
    // You can either add the backend route (below), or implement a local fallback.
    throw err;
  }
}

export default client

