# Aria — AI Voice Agent for Aura Skincare

Browser-based AI voice agent with a live Voice Control Panel, Call History, and Manager Dashboard. Built for the Datastraw AI Voice Agent Assessment.

## Live Links
- **Live App (Frontend):** https://aria-voice-agent-frontend-6758.vercel.app/
- **Backend API:** https://aria-voice-agent-backend-4zoc.onrender.com/api/orders
- **Frontend Repo:** https://github.com/hiral04timbaliya/aria-voice-agent-frontend
- **Backend Repo:** https://github.com/hiral04timbaliya/aria-voice-agent-backend

## Architecture
```text
Browser (React + Vite + Tailwind)
   │
   ├── /api/stt  ──► Groq Whisper (whisper-large-v3)
   ├── /api/chat ──► Groq LLM (qwen/qwen3.8-27b) + Tools
   └── /api/tts  ──► edge-tts Neural (female/male, HI/EN) + Sarvam fallback
                      │
                      ▼
              Node.js + Express Backend (Render)
                      │
                      ▼
              data/orders.json (40 sample orders)
