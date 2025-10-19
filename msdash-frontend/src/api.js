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

export default client

