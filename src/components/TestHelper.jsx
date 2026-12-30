import { useEffect, useState } from 'react';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function TestHelper({ onDataChange }) {
  const [orders, setOrders] = useState([]);
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const r = await axios.get(`${API}/api/orders`);
      setOrders(r.data);
    } catch (e) {}
  };

  useEffect(() => { load(); }, [onDataChange]);

  const reset = async () => {
    await axios.post(`${API}/api/orders/reset`);
    setMsg('Demo data restored ✓');
    await load();
    if (onDataChange) onDataChange();
    setTimeout(() => setMsg(''), 2500);
  };

  const statusBadge = (s) => {
    if (s === 'Processing') return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    if (s === 'Delivered') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    if (s === 'Cancelled') return 'bg-rose-500/20 text-rose-300 border-rose-500/30';
    return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
  };

  return (
    <div className="bg-[#0B0F19]/70 border border-white/10 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Sample Orders ({orders.length})</span>
        <button onClick={reset} className="text-[11px] bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2.5 py-1 rounded-lg transition">↺ Reset Demo Data</button>
      </div>
      {msg && <p className="text-[11px] text-emerald-400 mb-2">{msg}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
        {orders.map(o => (
          <div key={o.order_id} className="flex items-center justify-between bg-white/5 border border-white/5 px-3 py-1.5 rounded-lg text-[11px]">
            <div className="truncate">
              <span className="font-mono text-indigo-300 font-semibold">{o.order_id}</span>
              <span className="text-slate-400 ml-1.5">· {o.phone_last_4}</span>
            </div>
            <span className={`px-2 py-0.5 rounded border text-[10px] shrink-0 ${statusBadge(o.status)}`}>{o.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
