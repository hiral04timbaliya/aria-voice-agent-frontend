import { useState, useEffect } from 'react';
import CallScreen from './components/CallScreen';
import ControlPanel from './components/ControlPanel';
import CallHistory from './components/CallHistory';

export default function App() {
  const [activeNav, setActiveNav] = useState('operations');
  const [refreshKey, setRefreshKey] = useState(0);
  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem('aria_settings');
    return saved ? JSON.parse(saved) : {
      speed: 1.0, tone: 'Friendly', voice: 'anushka',
      language: 'auto', reply_length: 'Short', custom_instructions: ''
    };
  });

  useEffect(() => {
    localStorage.setItem('aria_settings', JSON.stringify(settings));
  }, [settings]);

  const resetSettings = () => {
    setSettings({
      speed: 1.0, tone: 'Friendly', voice: 'anushka',
      language: 'auto', reply_length: 'Short', custom_instructions: ''
    });
  };

  const navItems = [
    { id: 'operations', label: 'Live Operations', icon: '📞' },
    { id: 'history', label: 'Call History', icon: '📋' },
    { id: 'settings', label: 'Voice Config', icon: '🎛️' }
  ];

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex font-sans">
      <aside className="w-64 border-r border-white/10 bg-[#0D1220] flex flex-col fixed h-screen">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30 font-bold text-white text-lg">A</div>
            <div>
              <p className="font-bold text-white text-sm">Aura Skincare</p>
              <p className="text-[11px] text-slate-500">AI Operations</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold px-3 py-2">Workspace</p>
          {navItems.map(item => (
            <button key={item.id} onClick={() => setActiveNav(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${
                activeNav === item.id ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}>
              <span>{item.icon}</span><span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-500 to-indigo-500 flex items-center justify-center text-xs font-bold">M</div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-white truncate">Manager</p>
                <p className="text-[10px] text-slate-500">Support Lead</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Agent Online
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 ml-64">
        <header className="h-16 border-b border-white/10 bg-[#0B0F19]/80 backdrop-blur-xl sticky top-0 z-10 flex items-center justify-between px-6">
          <div>
            <h1 className="text-sm font-semibold text-white">
              {activeNav === 'operations' ? 'Live Call Operations' : activeNav === 'history' ? 'Call History' : 'Voice Configuration'}
            </h1>
            <p className="text-[11px] text-slate-500">
              {activeNav === 'operations' ? 'Manage live voice interactions with Aria' : activeNav === 'history' ? 'Review past calls and transcripts' : 'Customize Aria voice and behavior'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setRefreshKey(k => k + 1)} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300 hover:bg-white/10">↻ Refresh</button>
          </div>
        </header>

        <main className="p-6">
          {activeNav === 'operations' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <CallScreen settings={settings} onDataChange={() => setRefreshKey(k => k + 1)} />
              </div>
              <div className="lg:col-span-1">
                <ControlPanel settings={settings} setSettings={setSettings} resetSettings={resetSettings} />
              </div>
            </div>
          )}
          {activeNav === 'history' && (
            <div className="max-w-2xl">
              <CallHistory key={refreshKey} onDataChange={() => setRefreshKey(k => k + 1)} />
            </div>
          )}
          {activeNav === 'settings' && (
            <div className="max-w-2xl">
              <ControlPanel settings={settings} setSettings={setSettings} resetSettings={resetSettings} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
