import React, { useState } from "react";
import {
  createProject,
  createStudy,
  updateProject,
  updateStudy,
} from "../api";

export default function ProjectStudyForm({
  value,
  onChange, // expects { project_id?, project_name?, study_id?, study_no?, study_name? }
}) {
  // Local form state for registering
  const [newProjectName, setNewProjectName] = useState(value?.project_name || "");
  const [newStudyNo, setNewStudyNo] = useState(value?.study_no || "");
  const [newStudyName, setNewStudyName] = useState(value?.study_name || "");

  // Local form state for updating
  const [editProjectName, setEditProjectName] = useState("");
  const [editStudyNo, setEditStudyNo] = useState("");
  const [editStudyName, setEditStudyName] = useState("");

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const setState = (patch) => onChange({ ...(value || {}), ...patch });

  async function handleRegisterProject(e) {
    e.preventDefault();
    setMsg(""); setBusy(true);
    try {
      const proj = await createProject({ project_name: newProjectName.trim() });
      setState({ project_id: proj.project_id, project_name: proj.project_name });
      setMsg(`Project ready: ${proj.project_name} (ID ${proj.project_id})`);
    } catch (err) {
      setMsg(err?.response?.data?.detail || "Failed to register project");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegisterStudy(e) {
    e.preventDefault();
    if (!value?.project_id) {
      setMsg("Register/select a project first."); return;
    }
    setMsg(""); setBusy(true);
    try {
      const st = await createStudy({
        project_id: value.project_id,
        study_no: newStudyNo.trim(),
        study_name: newStudyName.trim(),
      });
      setState({
        study_id: st.study_id,
        study_no: st.study_no,
        study_name: st.study_name,
      });
      setMsg(`Study ready: ${st.study_no} (${st.study_name})`);
    } catch (err) {
      setMsg(err?.response?.data?.detail || "Failed to register study");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateProject(e) {
    e.preventDefault();
    if (!value?.project_id) {
      setMsg("No project selected/created yet."); return;
    }
    const payload = {};
    if (editProjectName.trim()) payload.project_name = editProjectName.trim();
    if (!Object.keys(payload).length) {
      setMsg("Enter a new project name to update."); return;
    }

    setMsg(""); setBusy(true);
    try {
      const proj = await updateProject(value.project_id, payload);
      setState({ project_name: proj.project_name });
      setEditProjectName("");
      setMsg(`Project updated to: ${proj.project_name}`);
    } catch (err) {
      const d = err?.response?.data;
      setMsg(d?.detail || "Failed to update project");
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateStudy(e) {
    e.preventDefault();
    if (!value?.study_id) {
      setMsg("No study selected/created yet."); return;
    }
    const payload = {};
    if (editStudyNo.trim()) payload.study_no = editStudyNo.trim();
    if (editStudyName.trim()) payload.study_name = editStudyName.trim();
    if (!Object.keys(payload).length) {
      setMsg("Enter study_no and/or study_name to update."); return;
    }

    setMsg(""); setBusy(true);
    try {
      const st = await updateStudy(value.study_id, payload);
      setState({
        study_no: st.study_no,
        study_name: st.study_name,
      });
      setEditStudyNo("");
      setEditStudyName("");
      setMsg(`Study updated: ${st.study_no} (${st.study_name})`);
    } catch (err) {
      const d = err?.response?.data;
      setMsg(d?.detail || "Failed to update study");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl shadow p-4">
        <h2 className="font-semibold text-lg mb-3">Register</h2>

        <form onSubmit={handleRegisterProject} className="flex gap-2 mb-3">
          <input
            className="border rounded p-2 flex-1"
            placeholder="Project name (e.g., mPI3Ka)"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
          />
          <button
            className="px-4 py-2 rounded bg-black text-white disabled:opacity-50"
            disabled={busy || !newProjectName.trim()}
          >
            Create / Get Project
          </button>
        </form>

        <div className="text-sm text-gray-600 mb-4">
          Current: {value?.project_name ? `${value.project_name} (ID ${value.project_id})` : "—"}
        </div>

        <form onSubmit={handleRegisterStudy} className="flex gap-2">
          <input
            className="border rounded p-2 w-48"
            placeholder="Study No (e.g., 25-3036)"
            value={newStudyNo}
            onChange={(e) => setNewStudyNo(e.target.value)}
          />
          <input
            className="border rounded p-2 flex-1"
            placeholder="Study Name/Title"
            value={newStudyName}
            onChange={(e) => setNewStudyName(e.target.value)}
          />
          <button
            className="px-4 py-2 rounded bg-black text-white disabled:opacity-50"
            disabled={busy || !value?.project_id || !newStudyNo.trim() || !newStudyName.trim()}
          >
            Create / Get Study
          </button>
        </form>

        <div className="text-sm text-gray-600 mt-2">
          Current: {value?.study_no ? `${value.study_no} (${value.study_name}) [ID ${value.study_id}]` : "—"}
        </div>
      </div>

      <div className="rounded-2xl shadow p-4">
        <h2 className="font-semibold text-lg mb-3">Update</h2>

        <form onSubmit={handleUpdateProject} className="flex gap-2 mb-3">
          <input
            className="border rounded p-2 flex-1"
            placeholder="New project name"
            value={editProjectName}
            onChange={(e) => setEditProjectName(e.target.value)}
          />
          <button
            className="px-4 py-2 rounded bg-blue-600 text-white disabled:opacity-50"
            disabled={busy || !value?.project_id}
          >
            Update Project
          </button>
        </form>

        <form onSubmit={handleUpdateStudy} className="flex gap-2">
          <input
            className="border rounded p-2 w-48"
            placeholder="New study no"
            value={editStudyNo}
            onChange={(e) => setEditStudyNo(e.target.value)}
          />
          <input
            className="border rounded p-2 flex-1"
            placeholder="New study name/title"
            value={editStudyName}
            onChange={(e) => setEditStudyName(e.target.value)}
          />
          <button
            className="px-4 py-2 rounded bg-blue-600 text-white disabled:opacity-50"
            disabled={busy || !value?.study_id}
          >
            Update Study
          </button>
        </form>
      </div>

      {msg && <div className="text-sm text-emerald-700">{msg}</div>}
    </div>
  );
}
