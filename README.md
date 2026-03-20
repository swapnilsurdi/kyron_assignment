# Kyron Medical Scheduler

A standalone React application for AI-powered medical appointment scheduling with voice call integration.

## 📁 Project Structure

```
kyron-scheduler/
├── src/
│   ├── KyronScheduler/           # Main Kyron component
│   │   ├── KyronScheduler.js      # Main component
│   │   ├── KyronScheduler.css     # Styling (professional whitish theme)
│   │   ├── components/            # Sub-components
│   │   │   ├── ChatInterface.js
│   │   │   ├── ChatMessage.js
│   │   │   ├── SlotPicker.js
│   │   │   ├── AppointmentConfirmation.js
│   │   │   └── VoiceCallPanel.js
│   │   ├── services/              # API services
│   │   │   ├── claudeService.js   # Claude API integration
│   │   │   └── vapiService.js     # Vapi voice integration
│   │   └── data/
│   │       └── doctors.js         # Mock doctor data
│   ├── styles/                    # Global styles
│   ├── main.jsx                   # React entry point
│   └── index.css                  # Base styles
├── cloudflare-worker/             # Proxy worker
│   ├── worker.js                  # Cloudflare Worker code
│   └── wrangler.toml              # Cloudflare configuration
├── index.html                     # HTML entry point
├── package.json                   # Dependencies
├── vite.config.js                 # Vite configuration
├── .env.example                   # Environment variables template
└── README.md                       # This file

```

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ and npm
- Anthropic API key
- Vapi AI account (for voice functionality)
- Cloudflare account (for worker proxy)

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup Environment Variables
```bash
cp .env.example .env
```

Edit `.env` and add:
- `VITE_VAPI_PUBLIC_KEY`: Get from https://dashboard.vapi.ai → Account → Public Key
- `VAPI_ASSISTANT_ID`: Get from https://dashboard.vapi.ai → Assistants
- `VITE_KYRON_WORKER_URL`: Your Cloudflare Worker URL (optional)

### 3. Start Development Server
```bash
npm run dev
```

The app will start on `http://localhost:3000/?page=kyron`

## 🔧 Cloudflare Worker Setup

The Cloudflare Worker provides a secure proxy for Claude API calls.

### Deploy Worker
```bash
cd cloudflare-worker
wrangler deploy
```

### Configure Secrets
```bash
wrangler secret put ANTHROPIC_API_KEY
wrangler secret put VAPI_API_KEY
```

### KV Namespace Setup (for returning caller memory)
```bash
wrangler kv namespace create PATIENT_CONTEXT
```

Update `wrangler.toml` with the returned namespace IDs.

## 📋 Features

- **AI-Powered Scheduling**: Claude AI manages appointment booking naturally
- **Voice Integration**: Vapi AI for natural voice conversations
- **Patient Context Memory**: Returns callers get context from previous interactions
- **Real-time Slot Selection**: Interactive time slot picker
- **Appointment Confirmation**: Confirmation codes and details display
- **Professional UI**: Clean, minimalistic white theme with blue accents

## 🎨 Styling

The application uses a professional, minimalistic design:
- **Primary Color**: Blue (#2563EB)
- **Background**: White (#FFFFFF)
- **Text**: Dark slate (#1E293B)
- **Accents**: Cyan and blue shades

Main styling files:
- `src/KyronScheduler/KyronScheduler.css` - Component-specific styles
- `src/styles/theme.css` - Global design system
- `src/styles/responsive.css` - Responsive utilities

## 📦 Build

```bash
npm run build
```

Output goes to `build/` directory.

## 🔌 Key Dependencies

- **React** 18.3.1 - UI framework
- **Vite** 6.0.7 - Build tool
- **@vapi-ai/web** 2.5.2 - Voice call SDK
- **Framer Motion** 12.5.0 - Animations
- **React Icons** 5.5.0 - Icon library

## 🌐 API Integration

### Claude API (via Cloudflare Worker)
- Handles medical appointment booking logic
- Returns available doctor slots
- Confirms appointments

### Vapi AI
- Voice call interface
- Natural conversation handling
- Transcript management

## 🔐 Security Notes

- API keys are kept in environment variables (never committed)
- Cloudflare Worker provides secure proxy for API calls
- Patient context stored in Cloudflare KV (encrypted)
- CORS configured for allowed origins

## 📝 Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_VAPI_PUBLIC_KEY` | Yes | Public key for Vapi voice calls |
| `VAPI_ASSISTANT_ID` | Yes | Vapi AI assistant ID |
| `VITE_KYRON_WORKER_URL` | No | Cloudflare Worker proxy URL |

## 🤝 Integration with Main Portfolio

This is a standalone extraction from the main portfolio project. To integrate back:

1. Copy `src/KyronScheduler/` to main portfolio's `src/pages/KyronScheduler/`
2. Copy `cloudflare-worker/` files to main portfolio's `cloudflare-worker/`
3. Merge environment variables into main `.env`
4. Update routing in main App.js if needed

## 📞 Support

For issues or questions about the Kyron Medical Scheduler, refer to the original portfolio project or the specific component files.

---

**Theme**: Professional Whitish Minimalistic (Updated Mar 19, 2026)
