import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import TestHelper from './TestHelper';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function CallScreen({ settings, onDataChange }) {
  const [status, setStatus] = useState('idle');
  const [transcript, setTranscript] = useState([]);
  const [callId, setCallId] = useState(null);
  const [error, setError] = useState('');
  const [handoff, setHandoff] = useState(null);
  const [responseTimes, setResponseTimes] = useState([]);
  const [textInput, setTextInput] = useState('');

  const mediaRecorder = useRef(null);
  const audioChunks = useRef([]);
  const streamRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const isActiveRef = useRef(false);
  const isProcessingRef = useRef(false);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const vadLoopRef = useRef(null);
  const historyRef = useRef([]);

  useEffect(() => {
    // Preload voices
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
    return () => {
      isActiveRef.current = false;
      if (vadLoopRef.current) cancelAnimationFrame(vadLoopRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (audioCtxRef.current) audioCtxRef.current.close();
    };
  }, []);

  const startCall = async () => {
    try {
      setError('');
      const id = `CALL-${String(Math.floor(Math.random() * 9000) + 1000)}`;
      setCallId(id);
      setTranscript([]);
      setHandoff(null);
      setResponseTimes([]);
      historyRef.current = [];
      isActiveRef.current = true;
      isProcessingRef.current = false;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      analyserRef.current = analyser;

      const greeting = settings.language === 'en'
        ? "Hello! Thank you for calling Aura Skincare, I'm Aria. How can I help you today?"
        : "Namaste! Aura Skincare mein call karne ke liye dhanyavaad, main Aria hoon. Main aapki kaise madad kar sakti hoon?";

      setTranscript([{ role: 'assistant', text: greeting, ts: new Date().toISOString() }]);
      historyRef.current = [{ role: 'assistant', content: greeting }];

      await speak(greeting, () => {
        setStatus('listening');
        startListeningLoop();
      });
    } catch (e) {
      setError('Microphone blocked. Please allow mic access in Chrome settings.');
      setStatus('idle');
      isActiveRef.current = false;
    }
  };

  const startListeningLoop = () => {
    if (!isActiveRef.current || isSpeakingRef.current || isProcessingRef.current) return;
    if (mediaRecorder.current?.state === 'recording') return;
    const stream = streamRef.current;
    if (!stream) return;

    const mr = new MediaRecorder(stream, { mimeType: 'audio/webm' });
    mediaRecorder.current = mr;
    audioChunks.current = [];

    mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunks.current.push(e.data); };

    mr.onstop = async () => {
      if (vadLoopRef.current) { cancelAnimationFrame(vadLoopRef.current); vadLoopRef.current = null; }
      if (!isActiveRef.current || isSpeakingRef.current || isProcessingRef.current) return;
      const totalSize = audioChunks.current.reduce((s, c) => s + c.size, 0);
      console.log('🎙️ Recorded:', totalSize, 'bytes');
      if (totalSize < 5000) {
        setTimeout(() => { if (isActiveRef.current && !isSpeakingRef.current && !isProcessingRef.current) startListeningLoop(); }, 200);
        return;
      }
      const blob = new Blob(audioChunks.current, { type: 'audio/webm' });
      await processAudio(blob);
    };

    mr.start();
    console.log('🎤 Recording started');

    const analyser = analyserRef.current;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    let silenceStart = null;
    let speechDetected = false;
    const threshold = 10;
    const silenceDuration = 800;
    const maxWait = 6000;

    const checkVolume = () => {
      if (!isActiveRef.current || isSpeakingRef.current || mr.state !== 'recording') return;
      analyser.getByteFrequencyData(dataArray);
      const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;

      if (avg > threshold) {
        if (!speechDetected) console.log('🔊 Speech detected');
        speechDetected = true;
        silenceStart = null;
      } else if (speechDetected) {
        if (!silenceStart) silenceStart = Date.now();
        if (Date.now() - silenceStart > silenceDuration) {
          if (mr.state === 'recording') mr.stop();
          return;
        }
      } else {
        if (!silenceStart) silenceStart = Date.now();
        if (Date.now() - silenceStart > maxWait) {
          if (mr.state === 'recording') mr.stop();
          return;
        }
      }
      vadLoopRef.current = requestAnimationFrame(checkVolume);
    };
    vadLoopRef.current = requestAnimationFrame(checkVolume);
  };

  const processAudio = async (blob) => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setStatus('thinking');
    const t0 = Date.now();
    try {
      const fd = new FormData();
      fd.append('audio', blob, 'audio/webm');
      let sttLang = 'hi';
      if (settings.language === 'en') sttLang = 'en';
      fd.append('language', sttLang);
      const sttRes = await axios.post(`${API}/api/stt`, fd);
      const userText = sttRes.data.text?.trim();
      console.log('📝 STT:', JSON.stringify(userText), '| STT time:', Date.now() - t0, 'ms');
      if (!userText || userText.length < 2 || /^[.\s]+$/.test(userText)) {
        isProcessingRef.current = false;
        if (isActiveRef.current) { setStatus('listening'); startListeningLoop(); }
        return;
      }
      await handleUserMessage(userText, t0);
    } catch (e) {
      isProcessingRef.current = false;
      setError('STT failed: ' + (e.response?.data?.error || e.message));
      if (isActiveRef.current) { setStatus('listening'); startListeningLoop(); }
    }
  };

  const handleTextSubmit = async (e) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    if (!callId) {
      const id = `CALL-${String(Math.floor(Math.random() * 9000) + 1000)}`;
      setCallId(id);
      isActiveRef.current = true;
    }
    const txt = textInput.trim();
    setTextInput('');
    await handleUserMessage(txt, Date.now());
  };

  const handleUserMessage = async (userText, t0) => {
    setStatus('thinking');
    try {
      setTranscript(t => [...t, { role: 'user', text: userText, ts: new Date().toISOString() }]);
      historyRef.current.push({ role: 'user', content: userText });

      const currentCallId = callId || `CALL-${String(Math.floor(Math.random() * 9000) + 1000)}`;
      if (!callId) setCallId(currentCallId);

      const chatRes = await axios.post(`${API}/api/chat`, {
        call_id: currentCallId,
        text: userText,
        settings,
        history: historyRef.current.slice(0, -1)
      });
      const { reply, toolCalls, responseTime } = chatRes.data;
      console.log('🤖 LLM time:', Date.now() - (t0 || Date.now()), 'ms | reply:', reply?.slice(0, 60));

      setResponseTimes(rt => [...rt, Date.now() - (t0 || Date.now())]);
      historyRef.current.push({ role: 'assistant', content: reply });
      setTranscript(t => [...t, {
        role: 'assistant', text: reply, ts: new Date().toISOString(), tools: toolCalls
      }]);

      if (onDataChange) onDataChange();

      const handoffCall = toolCalls.find(t => t.name === 'transfer_to_human');
      if (handoffCall) {
        isProcessingRef.current = false;
        setHandoff(handoffCall.result.handoff);
        endCall(true);
        return;
      }

      await speak(reply, () => {
        isProcessingRef.current = false;
        if (isActiveRef.current) {
          setStatus('listening');
          setTimeout(() => {
            if (isActiveRef.current && !isSpeakingRef.current && !isProcessingRef.current) startListeningLoop();
          }, 200);
        } else {
          setStatus('idle');
        }
      });
    } catch (e) {
      isProcessingRef.current = false;
      setError('Chat failed: ' + (e.response?.data?.error || e.message));
      if (isActiveRef.current) { setStatus('listening'); startListeningLoop(); }
    }
  };

  // 🔥 ULTRA-STRONG BROWSER VOICE PICKER
  const pickBrowserVoice = (lang, gender) => {
    const voices = window.speechSynthesis.getVoices();
    console.log('🔊 Available voices:', voices.map(v => `${v.name} (${v.lang})`).join(', '));
    console.log('🎯 Target:', gender, '| lang:', lang);

    const isHindi = lang === 'hi' || lang === 'hinglish';
    const targetPrefix = isHindi ? 'hi' : 'en';

    // Female voice names (Windows/Mac/Chrome)
    const femaleNames = [
      'Google हिन्दी', 'Google Hindi',
      'Microsoft Swara', 'Microsoft Heera', 'Microsoft Kalpana',
      'Swara', 'Heera', 'Kalpana', 'Veena', 'Neerja',
      'Google UK English Female', 'Google US English',
      'Samantha', 'Karen', 'Victoria', 'Fiona', 'Moira', 'Tessa',
      'Microsoft Zira', 'Microsoft Eva', 'Microsoft Hazel', 'Microsoft Linda'
    ];

    // Male voice names
    const maleNames = [
      'Google UK English Male', 'Google US English Male',
      'Microsoft Ravi', 'Microsoft Hemant', 'Microsoft Madhur', 'Microsoft Prabhat',
      'Ravi', 'Hemant', 'Madhur', 'Prabhat',
      'Microsoft Mark', 'Microsoft David', 'Microsoft George', 'Microsoft Ryan',
      'Daniel', 'Alex', 'Fred', 'Tom', 'Oliver', 'Arthur'
    ];

    const names = gender === 'male' ? maleNames : femaleNames;
    let chosen = null;

    // 1. Try matching female/male name in target language
    for (const n of names) {
      chosen = voices.find(v => v.name.includes(n) && v.lang.toLowerCase().startsWith(targetPrefix));
      if (chosen) { console.log('🎯 Matched:', chosen.name, chosen.lang); return chosen; }
    }

    // 2. Try ANY voice with gender keyword in target language
    if (gender === 'male') {
      chosen = voices.find(v => v.lang.toLowerCase().startsWith(targetPrefix) && 
        (v.name.toLowerCase().includes('male') && !v.name.toLowerCase().includes('female') || 
         v.name.toLowerCase().includes('man') || 
         ['ravi','hemant','madhur','prabhat','mark','david','daniel','alex','fred','tom'].some(n => v.name.toLowerCase().includes(n))));
      if (chosen) { console.log('🎯 Male keyword:', chosen.name, chosen.lang); return chosen; }
    } else {
      chosen = voices.find(v => v.lang.toLowerCase().startsWith(targetPrefix) && 
        (v.name.toLowerCase().includes('female') || 
         v.name.toLowerCase().includes('woman') || 
         ['swara','heera','kalpana','neerja','veena','zira','eva','samantha','karen','fiona','victoria'].some(n => v.name.toLowerCase().includes(n))));
      if (chosen) { console.log('🎯 Female keyword:', chosen.name, chosen.lang); return chosen; }
    }

    // 3. Fallback: any voice in target language
    chosen = voices.find(v => v.lang.toLowerCase().startsWith(targetPrefix));
    if (chosen) { console.log('⚠️ Fallback lang voice:', chosen.name, chosen.lang); return chosen; }

    // 4. Last resort
    console.log('⚠️ No match, using first voice');
    return voices[0];
  };

  const speak = async (text, onDone) => {
    setStatus('speaking');
    isSpeakingRef.current = true;
    if (vadLoopRef.current) { cancelAnimationFrame(vadLoopRef.current); vadLoopRef.current = null; }

    const cleanText = String(text).replace(/[*_#`~]/g, '').trim();
    if (!cleanText) {
      isSpeakingRef.current = false;
      if (onDone) onDone();
      return;
    }

    try {
      const ttsRes = await axios.post(`${API}/api/tts`, {
        text: cleanText, language: settings.language, voice: settings.voice
      });
      if (ttsRes.data.audio_base64) {
        const mime = ttsRes.data.mime || 'audio/mpeg';
        console.log('🔊 Playing (server):', ttsRes.data.provider, ttsRes.data.speaker, mime);
        const audio = new Audio(`data:${mime};base64,${ttsRes.data.audio_base64}`);
        audio.playbackRate = settings.speed;
        await new Promise(res => { audio.onended = res; audio.onerror = res; audio.play(); });
      } else {
        // 🔥 BROWSER FALLBACK — FORCE FEMALE VOICE
        const gender = ttsRes.data.voice_gender || (['abhijit', 'karun', 'hitesh'].includes(settings.voice) ? 'male' : 'female');
        console.log('🔊 Browser fallback → gender:', gender);
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.rate = settings.speed;
        const chosen = pickBrowserVoice(settings.language, gender);
        if (chosen) {
          utter.voice = chosen;
          utter.lang = chosen.lang;
        } else {
          utter.lang = settings.language === 'hi' || settings.language === 'hinglish' ? 'hi-IN' : 'en-IN';
        }
        // 🔥 CRITICAL: pitch FORCE
        utter.pitch = gender === 'male' ? 0.4 : 1.8;
        utter.volume = 1.0;
        await new Promise(res => { utter.onend = res; utter.onerror = res; speechSynthesis.speak(utter); });
      }
    } catch (e) {
      console.error('TTS err:', e);
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.rate = settings.speed;
      utter.lang = 'hi-IN';
      const isMale = ['abhijit', 'karun', 'hitesh'].includes(settings.voice);
      utter.pitch = isMale ? 0.4 : 1.8;
      speechSynthesis.speak(utter);
    }

    isSpeakingRef.current = false;
    if (onDone) onDone();
  };

  const endCall = async (isHandoff = false) => {
    isActiveRef.current = false;
    isSpeakingRef.current = false;
    isProcessingRef.current = false;
    if (vadLoopRef.current) cancelAnimationFrame(vadLoopRef.current);
    if (mediaRecorder.current?.state === 'recording') mediaRecorder.current.stop();
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    if (audioCtxRef.current) audioCtxRef.current.close();
    speechSynthesis.cancel();
    setStatus('idle');

    if (transcript.length === 0) return;

    const record = {
      call_id: callId,
      customer_intent: detectIntent(transcript),
      order_id: detectOrderId(transcript),
      customer_verified: transcript.some(t => t.tools?.some(tc => tc.name === 'get_order_details' && tc.result.success)),
      resolution_status: isHandoff ? 'ESCALATED' : 'RESOLVED',
      tools_used: transcript.flatMap(t => (t.tools || []).map(x => x.name)),
      handed_off_to_human: isHandoff,
      language: settings.language,
      customer_sentiment: 'NEUTRAL',
      voice_settings: { speed: settings.speed, tone: settings.tone, reply_length: settings.reply_length, voice: settings.voice },
      call_summary: `Customer discussed ${detectIntent(transcript).toLowerCase().replace('_', ' ')}.`,
      transcript,
      response_times: responseTimes
    };
    await axios.post(`${API}/api/calls`, record);
    if (onDataChange) onDataChange();
  };

  const detectIntent = (t) => {
    const all = t.map(x => x.text).join(' ').toLowerCase();
    if (all.includes('cancel')) return 'CANCEL_ORDER';
    if (all.includes('where') || all.includes('status') || all.includes('order') || all.includes('kahan')) return 'ORDER_STATUS';
    if (all.includes('return')) return 'RETURN';
    return 'GENERAL';
  };
  const detectOrderId = (t) => {
    const m = t.map(x => x.text).join(' ').match(/ORD[-\s]?\d+/i);
    return m ? m[0].toUpperCase().replace(' ', '-') : null;
  };

  const statusColor = {
    idle: 'text-slate-400 bg-white/5 border-white/10',
    listening: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    thinking: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    speaking: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30'
  }[status];

  return (
    <div className="bg-[#111827]/80 border border-white/10 rounded-2xl p-6 backdrop-blur-xl shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div className="flex items-center gap-4">
          <div className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold uppercase tracking-wider flex items-center gap-2 ${statusColor}`}>
            <span className={`w-2 h-2 rounded-full ${
              status === 'listening' ? 'bg-emerald-400 animate-ping' :
              status === 'thinking' ? 'bg-amber-400 animate-pulse' :
              status === 'speaking' ? 'bg-indigo-400 animate-bounce' : 'bg-slate-500'
            }`} />
            {status}
          </div>
          {callId && <span className="text-xs font-mono text-slate-400 bg-white/5 px-3 py-1.5 rounded-lg border border-white/10">{callId}</span>}
        </div>
        {status === 'idle' ? (
          <button onClick={startCall} className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-semibold px-6 py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 transition flex items-center gap-2">
            <span>🎙️</span> Start Call
          </button>
        ) : (
          <button onClick={() => endCall()} className="bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 text-white font-semibold px-6 py-2.5 rounded-xl shadow-lg shadow-rose-500/20 transition flex items-center gap-2">
            <span>⏹️</span> End Call
          </button>
        )}
      </div>

      {error && <div className="mt-4 bg-red-500/10 border border-red-500/30 text-red-300 p-3 rounded-xl text-sm">⚠️ {error}</div>}

      {handoff && (
        <div className="mt-4 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
          <h4 className="font-semibold text-amber-300 flex items-center gap-2 text-sm"><span>🤝</span> Handoff to Human Agent</h4>
          <div className="text-xs text-amber-100/80 mt-2 grid grid-cols-2 gap-2">
            <p><span className="text-amber-400">Customer:</span> {handoff.customer_name || 'Unknown'}</p>
            <p><span className="text-amber-400">Order:</span> {handoff.order_id || 'N/A'}</p>
            <p className="col-span-2"><span className="text-amber-400">Reason:</span> {handoff.reason}</p>
            <p className="col-span-2"><span className="text-amber-400">Summary:</span> {handoff.summary}</p>
          </div>
        </div>
      )}

      <div className="mt-5 h-[300px] overflow-y-auto rounded-xl bg-[#0B0F19]/70 border border-white/5 p-4 space-y-4">
        {transcript.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-slate-500">
            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-2xl mb-3 border border-white/10">🎧</div>
            <p className="text-sm text-slate-400 font-medium">Ready to assist customers</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm text-center">Click "Start Call" — Aria will greet you first!</p>
          </div>
        )}
        {transcript.map((t, i) => (
          <div key={i} className={`flex gap-3 ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {t.role !== 'user' && <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-xs shrink-0">🤖</div>}
            <div className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm ${t.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-sm' : 'bg-white/5 border border-white/10 text-slate-200 rounded-tl-sm'}`}>
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-[10px] uppercase tracking-wider font-semibold ${t.role === 'user' ? 'text-indigo-200' : 'text-slate-400'}`}>{t.role === 'user' ? 'Customer' : 'Aria'}</span>
                <span className="text-[10px] opacity-60">{new Date(t.ts).toLocaleTimeString()}</span>
              </div>
              <p className="leading-relaxed">{t.text}</p>
              {t.tools?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {t.tools.map((tc, j) => (
                    <span key={j} className={`text-[10px] px-2 py-0.5 rounded-md font-mono ${tc.result.success ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'}`}>⚡ {tc.name} {tc.result.success ? '✓' : '✗'}</span>
                  ))}
                </div>
              )}
            </div>
            {t.role === 'user' && <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-xs shrink-0">👤</div>}
          </div>
        ))}
      </div>

      <form onSubmit={handleTextSubmit} className="mt-4 flex gap-2">
        <input type="text" value={textInput} onChange={e => setTextInput(e.target.value)} placeholder="Type a message (works even if mic fails)..." className="flex-1 bg-[#0B0F19] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none" />
        <button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl text-sm font-medium">Send</button>
      </form>

      <div className="mt-5">
        <TestHelper onDataChange={onDataChange} />
      </div>
    </div>
  );
}
