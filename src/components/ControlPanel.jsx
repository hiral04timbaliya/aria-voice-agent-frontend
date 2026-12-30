export default function ControlPanel({ settings, setSettings, resetSettings }) {
  const voices = [
    { id: 'anushka', name: 'Anushka', desc: 'Female · Warm (Hindi)', gender: '♀' },
    { id: 'manisha', name: 'Manisha', desc: 'Female · Clear (Hindi)', gender: '♀' },
    { id: 'vidya', name: 'Vidya', desc: 'Female · Soft (Hindi)', gender: '♀' },
    { id: 'abhijit', name: 'Abhijit', desc: 'Male · Deep (Hindi)', gender: '♂' },
    { id: 'karun', name: 'Karun', desc: 'Male · Clear (Hindi)', gender: '♂' },
    { id: 'hitesh', name: 'Hitesh', desc: 'Male · Warm (Hindi)', gender: '♂' }
  ];

  const preview = async (voiceId) => {
    try {
      const r = await fetch('http://localhost:5000/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'नमस्ते, मैं Aura Skincare से Aria हूँ।',
          language: 'hi',
          voice: voiceId
        })
      });
      const data = await r.json();
      if (data.audio_base64) {
        const audio = new Audio(`data:audio/wav;base64,${data.audio_base64}`);
        audio.playbackRate = settings.speed;
        audio.play();
      } else {
        // Browser fallback
        const utter = new SpeechSynthesisUtterance('नमस्ते, मैं Aura Skincare से Aria हूँ।');
        utter.lang = 'hi-IN';
        utter.rate = settings.speed;
        const isMale = ['abhijit', 'karun', 'hitesh'].includes(voiceId);
        utter.pitch = isMale ? 0.7 : 1.4;
        speechSynthesis.speak(utter);
      }
    } catch (e) {
      console.error('Preview failed:', e);
    }
  };

  return (
    <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6 backdrop-blur-xl">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-sm font-semibold text-white">Voice Control Panel</h2>
          <p className="text-xs text-slate-400">Live configuration</p>
        </div>
        <span className="text-[10px] px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">
          LIVE
        </span>
      </div>

      <div className="space-y-5">
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-slate-300 font-medium">Speed</span>
            <span className="text-indigo-400 font-mono font-semibold">{settings.speed}x</span>
          </div>
          <input type="range" min="0.7" max="1.3" step="0.05"
            value={settings.speed}
            onChange={e => setSettings({ ...settings, speed: parseFloat(e.target.value) })}
            className="w-full accent-indigo-500 cursor-pointer" />
          <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
            <span>0.7x</span><span>1.0x</span><span>1.3x</span>
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-300 font-medium">Tone</label>
          <select value={settings.tone}
            onChange={e => setSettings({ ...settings, tone: e.target.value })}
            className="w-full mt-1.5 bg-[#0B0F19] border border-white/10 rounded-xl p-2.5 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none">
            <option>Friendly</option>
            <option>Formal</option>
            <option>Empathetic</option>
          </select>
        </div>

        <div>
          <label className="text-xs text-slate-300 font-medium mb-1.5 block">Voice</label>
          <div className="space-y-1.5">
            {voices.map(v => (
              <div key={v.id}
                onClick={() => setSettings({ ...settings, voice: v.id })}
                className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition ${
                  settings.voice === v.id
                    ? 'bg-indigo-500/15 border-indigo-500/40'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    settings.voice === v.id ? 'border-indigo-400' : 'border-slate-500'
                  }`}>
                    {settings.voice === v.id && <div className="w-2 h-2 rounded-full bg-indigo-400" />}
                  </div>
                  <div>
                    <p className="text-xs font-medium text-white">{v.gender} {v.name}</p>
                    <p className="text-[10px] text-slate-400">{v.desc}</p>
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); preview(v.id); }}
                  className="text-[11px] bg-white/10 hover:bg-white/20 text-slate-200 px-2 py-1 rounded-lg">
                  ▶
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-300 font-medium">Language</label>
            <select value={settings.language}
              onChange={e => setSettings({ ...settings, language: e.target.value })}
              className="w-full mt-1.5 bg-[#0B0F19] border border-white/10 rounded-xl p-2.5 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none">
              <option value="auto">Auto</option>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-300 font-medium">Reply Length</label>
            <select value={settings.reply_length}
              onChange={e => setSettings({ ...settings, reply_length: e.target.value })}
              className="w-full mt-1.5 bg-[#0B0F19] border border-white/10 rounded-xl p-2.5 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none">
              <option>Short</option>
              <option>Detailed</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-300 font-medium">Custom Instructions</label>
          <textarea
            value={settings.custom_instructions}
            onChange={e => setSettings({ ...settings, custom_instructions: e.target.value })}
            placeholder="e.g. Tell customers about this week's offer, 10% off orders above ₹999."
            className="w-full mt-1.5 bg-[#0B0F19] border border-white/10 rounded-xl p-2.5 text-xs text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none resize-none" rows={3} />
        </div>

        <button onClick={resetSettings}
          className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-medium py-2.5 rounded-xl transition">
          ↺ Reset to Defaults
        </button>
      </div>
    </div>
  );
}
