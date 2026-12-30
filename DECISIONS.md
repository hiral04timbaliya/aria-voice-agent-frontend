# Decisions — Aria Voice Agent

## Who uses this
- **Customer:** Calls Aura Skincare in English, Hindi, or Hinglish. Wants a quick, correct answer without logging in.
- **Support Manager:** Uses the Control Panel to change Aria's voice, tone, speed, language, and reply length, and checks past calls in History and Dashboard.

## Three choices made

### 1. Own STT + LLM + TTS pipeline instead of Vapi/Retell
We built our own pipeline (Groq Whisper for STT + Groq Qwen for LLM + edge-tts for TTS) rather than using Vapi/Retell. Reason: we needed strict code-level rules (like `cancel_order` refusing non-Processing orders in JavaScript, not just in a prompt) and wanted full visibility so we can explain every part in the interview. Rejected: Vapi/Retell because they hide the pipeline behind their dashboard.

### 2. edge-tts Neural primary + Sarvam fallback for TTS
Initially we used Sarvam, but male voices failed on our account and browser SpeechSynthesis had no proper male Hindi voice on Windows. We switched to `edge-tts` (free, keyless, clear Microsoft Neural female/male Hindi and English voices) with Sarvam as secondary fallback and browser TTS as last resort. Rejected: browser-only TTS because male Hindi was missing.

### 3. Language detection + gender grammar in code
We added `detectLang()` in `llm.js` that checks Roman Hindi words and forces full Hinglish replies when the customer speaks Hinglish. We also pass the selected voice gender to the prompt so male voices use "kar sakta hoon" and female voices use "kar sakti hoon". Rejected: relying only on a generic prompt because the LLM kept switching to English.

## One thing AI got wrong
The AI initially suggested `llama-3.3-70b-versatile` and `llama-3.1-8b-instant`. Both returned `404 model_not_found` on our Groq account. We caught it from Render logs (`❌ Chat err: 404`), ran `groq.models.list()` manually, found available models (`qwen/qwen3.8-27b`, `openai/gpt-oss-120b`), and updated the model + added a fallback chain.

## What would break first with 50 calls at once
1. **Groq API rate limits (429 RPM):** 50 concurrent calls would hit rate limits; needs a queue or higher tier.
2. **edge-tts rate limits (429):** spawning TTS per reply at 50x concurrency would hit 429s; needs caching/queue.
3. **In-memory sessions:** `sessions = {}` lives in RAM; a Render restart would drop active call histories. Needs Redis.
4. **Render single free instance:** cold starts + limited concurrent connections.
