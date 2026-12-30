import { useEffect, useState } from 'react';
import axios from 'axios';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function Dashboard() {
  const [calls, setCalls] = useState([]);
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    Promise.all([
      axios.get(`${API}/api/calls`).catch(() => ({ data: [] })),
      axios.get(`${API}/api/orders`).catch(() => ({ data: [] }))
    ]).then(([c, o]) => {
      setCalls(c.data);
      setOrders(o.data);
    });
  }, []);

  const total = calls.length;
  const resolved = calls.filter(c => c.resolution_status === 'RESOLVED').length;
  const escalated = calls.filter(c => c.resolution_status === 'ESCALATED').length;
  const resolvedPct = total ? Math.round((resolved / total) * 100) : 0;

  const intentCounts = {};
  calls.forEach(c => {
    const i = c.customer_intent || 'GENERAL';
    intentCounts[i] = (intentCounts[i] || 0) + 1;
  });
  const topIntents = Object.entries(intentCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const needFollowUp = calls.filter(c =>
    c.resolution_status === 'ESCALATED' || !c.customer_verified
  );

  const statusCounts = {};
  orders.forEach(o => { statusCounts[o.status] = (statusCounts[o.status] || 0) + 1; });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-5">
          <p className="text-xs text-slate-400 uppercase tracking-wider">Calls Handled</p>
          <p className="text-3xl font-bold text-white mt-2">{total}</p>
        </div>
        <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-5">
          <p className="text-xs text-slate-400 uppercase tracking-wider">Resolved</p>
          <p className="text-3xl font-bold text-emerald-400 mt-2">{resolved}</p>
          <p className="text-xs text-slate-500">{resolvedPct}% resolution rate</p>
        </div>
        <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-5">
          <p className="text-xs text-slate-400 uppercase tracking-wider">Escalated</p>
          <p className="text-3xl font-bold text-amber-400 mt-2">{escalated}</p>
        </div>
        <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-5">
          <p className="text-xs text-slate-400 uppercase tracking-wider">Orders</p>
          <p className="text-3xl font-bold text-indigo-400 mt-2">{orders.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Top Call Reasons</h3>
          {topIntents.length === 0 && <p className="text-xs text-slate-500">No calls yet.</p>}
          {topIntents.map(([intent, count]) => (
            <div key={intent} className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-0">
              <span className="text-xs text-slate-300">{intent.replace('_', ' ')}</span>
              <span className="text-xs font-mono text-indigo-300">{count}</span>
            </div>
          ))}
        </div>

        <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Order Status Breakdown</h3>
          {Object.entries(statusCounts).map(([status, count]) => (
            <div key={status} className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-0">
              <span className="text-xs text-slate-300">{status}</span>
              <span className="text-xs font-mono text-indigo-300">{count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-3">Calls Needing Follow-up ({needFollowUp.length})</h3>
        {needFollowUp.length === 0 && <p className="text-xs text-slate-500">All calls handled smoothly. ✅</p>}
        {needFollowUp.map(c => (
          <div key={c.call_id} className="bg-white/5 rounded-lg p-3 mb-2 border border-white/10">
            <div className="flex justify-between">
              <span className="text-xs font-mono text-indigo-300">{c.call_id}</span>
              <span className={`text-[10px] px-2 py-0.5 rounded ${c.resolution_status === 'ESCALATED' ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-500/20 text-slate-300'}`}>
                {c.resolution_status === 'ESCALATED' ? 'Escalated' : 'Not verified'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">{c.call_summary}</p>
            {c.order_id && <p className="text-[11px] text-slate-500">Order: {c.order_id}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
