import React, { useEffect, useState } from "react";
import { listStudies } from "../api";

export default function StudiesBrowser({ projectId, onPick }) {
  const [q, setQ] = useState("");
  const [data, setData] = useState({ total: 0, items: [], limit: 20, offset: 0 });
  const [busy, setBusy] = useState(false);

  async function load(offset = 0) {
    if (!projectId) return;
    setBusy(true);
    try {
      const res = await listStudies(projectId, { q, limit: 20, offset });
      setData(res);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { load(0); }, [projectId]); // reload when project changes

  return (
    <div className="rounded-2xl shadow p-4 mt-4">
      <div className="flex gap-2 mb-3 items-center">
        <input
          className="border rounded p-2 flex-1"
          placeholder="Search studies by number or name…"
          value={q}
          onChange={e => setQ(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && load(0)}
        />
        <button className="px-3 py-2 rounded bg-black text-white" onClick={() => load(0)} disabled={busy}>
          Search
        </button>
      </div>

      <div className="text-sm text-gray-600 mb-2">
        {projectId ? `Project ${projectId} · ${data.total} studies` : "Pick a project first"}
      </div>

      <div className="divide-y">
        {data.items.map(st => (
          <div key={st.study_id} className="py-2 flex justify-between items-center">
            <div>
              <div className="font-medium">{st.study_no}</div>
              <div className="text-sm text-gray-600">{st.study_name || "—"}</div>
            </div>
            <button
              className="px-3 py-1 rounded bg-blue-600 text-white"
              onClick={() => onPick?.(st)}
            >
              Use
            </button>
          </div>
        ))}
        {!data.items.length && <div className="py-4 text-gray-500">No results</div>}
      </div>

      <div className="flex justify-end gap-2 mt-3">
        <button
          className="px-3 py-1 border rounded"
          disabled={data.offset === 0 || busy}
          onClick={() => load(Math.max(0, data.offset - data.limit))}
        >
          Prev
        </button>
        <button
          className="px-3 py-1 border rounded"
          disabled={data.offset + data.limit >= data.total || busy}
          onClick={() => load(data.offset + data.limit)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
