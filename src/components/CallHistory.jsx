import { useEffect, useState } from 'react';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function CallHistory({ onDataChange }) {
  const [calls, setCalls] = useState([]);
  const [selected, setSelected] = useState(null);

  const load = async () => {
    try {
      const r = await axios.get(`${API}/api/calls`);
      setCalls(r.data.reverse());
    } catch (e) {}
  };

  useEffect(() => { load(); }, [onDataChange]);

  return (
    <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6 backdrop-blur-xl">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Call History</h2>
          <p className="text-xs text-slate-400">{calls.length} calls recorded</p>
        </div>
        <button onClick={load} className="text-[11px] bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1 rounded-lg text-slate-300">↻ Refresh</button>
      </div>
      {calls.length === 0 && (
        <div className="text-center py-8">
          <span className="text-3xl">📋</span>
          <p className="text-xs text-slate-500 mt-2">No calls recorded yet</p>
        </div>
      )}
      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {calls.map(c => (
          <div key={c.call_id} onClick={() => setSelected(c)} className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl p-3 cursor-pointer transition">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono font-semibold text-indigo-300">{c.call_id}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded border ${c.resolution_status === 'RESOLVED' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : c.resolution_status === 'ESCALATED' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-slate-500/20 text-slate-300 border-slate-500/30'}`}>{c.resolution_status}</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 line-clamp-1">{c.call_summary}</p>
          </div>
        ))}
      </div>
      {selected && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-xs font-semibold text-white">Record · {selected.call_id}</h3>
            <button onClick={() => setSelected(null)} className="text-[11px] text-slate-400 hover:text-white">✕</button>
          </div>
          <pre className="text-[10px] bg-[#0B0F19] border border-white/10 p-3 rounded-xl overflow-x-auto max-h-56 text-slate-300 font-mono">{JSON.stringify(selected, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
