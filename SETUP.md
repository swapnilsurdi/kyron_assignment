# Kyron Medical Scheduler - Complete Setup Guide

This guide walks through setting up the Kyron Medical Scheduler as a standalone application.

## 📋 Prerequisites

1. **Node.js** 16+ and npm
2. **Git** (optional, for version control)
3. **Anthropic API Key** - Get from https://console.anthropic.com/
4. **Vapi AI Account** - Sign up at https://dashboard.vapi.ai/
5. **Cloudflare Account** - For deploying the worker proxy
6. **Code Editor** - VS Code recommended

---

## 🔧 Step 1: Initial Setup

### 1.1 Install Dependencies
```bash
npm install
```

This will install all required packages from `package.json`:
- React 18.3.1
- Vite 6.0.7 (build tool)
- @vapi-ai/web (voice integration)
- Other utilities

### 1.2 Create Environment File
```bash
cp .env.example .env
```

---

## 🔐 Step 2: Configure Vapi AI (Voice Calls)

### 2.1 Get Vapi Public Key
1. Go to https://dashboard.vapi.ai/
2. Sign in or create account
3. Navigate to **Account Settings** → **API Keys**
4. Copy your **Public Key**
5. Add to `.env`:
   ```
   VITE_VAPI_PUBLIC_KEY=your_public_key_here
   ```

### 2.2 Create/Get Vapi Assistant ID
1. In Vapi dashboard, go to **Assistants**
2. Create a new assistant or use existing one
3. Copy the **Assistant ID**
4. Add to `.env`:
   ```
   VAPI_ASSISTANT_ID=your_assistant_id_here
   ```

### 2.3 (Optional) Configure Vapi with Claude Backend
If you want Vapi to use Claude AI:
1. In Vapi Assistant settings, set **Model Provider** to Anthropic
2. Select **claude-3.5-sonnet** or preferred model
3. Provide Anthropic API key in Vapi settings

---

## ☁️ Step 3: Setup Cloudflare Worker (API Proxy)

The worker acts as a secure proxy for Claude API calls from the frontend.

### 3.1 Install Wrangler CLI
```bash
npm install -g wrangler
```

### 3.2 Authenticate with Cloudflare
```bash
wrangler login
```

This will open your browser to authenticate.

### 3.3 Update Worker Configuration
Edit `cloudflare-worker/wrangler.toml`:

```toml
name = "kyron-proxy"
main = "worker.js"
compatibility_date = "2024-01-01"

[vars]
ALLOWED_ORIGIN = "https://your-domain.com"  # Update this!

# Optional: Patient context memory storage
[[kv_namespaces]]
binding = "PATIENT_CONTEXT"
id = "your_kv_id"
preview_id = "your_preview_id"
```

### 3.4 Create KV Namespace (Optional - for returning caller memory)
```bash
cd cloudflare-worker
wrangler kv namespace create PATIENT_CONTEXT
```

Copy the returned IDs to `wrangler.toml`.

### 3.5 Deploy Worker
```bash
cd cloudflare-worker
wrangler deploy
```

After deployment, you'll get a URL like:
```
https://kyron-proxy-xyz.workers.dev
```

### 3.6 Set Worker Secrets
```bash
# Add Anthropic API key
wrangler secret put ANTHROPIC_API_KEY
# Paste your key and press Enter

# Add Vapi API key
wrangler secret put VAPI_API_KEY
# Paste your key and press Enter

# Optional: Override assistant ID if needed
wrangler secret put VAPI_ASSISTANT_ID
```

### 3.7 Add Worker URL to Frontend
Update `.env`:
```
VITE_KYRON_WORKER_URL=https://kyron-proxy-xyz.workers.dev
```

---

## 🚀 Step 4: Run Development Server

```bash
npm run dev
```

The app will start on `http://localhost:3000`

### Troubleshooting Dev Server
- **Port 3000 in use**:
  ```bash
  # Kill process on port 3000
  lsof -ti:3000 | xargs kill -9
  # Then run npm run dev again
  ```

- **CORS issues**: Make sure `ALLOWED_ORIGIN` in `wrangler.toml` includes `http://localhost:3000`

---

## 🏗️ Step 5: Build for Production

### 5.1 Create Production Build
```bash
npm run build
```

Output goes to `build/` directory.

### 5.2 Test Production Build Locally
```bash
npm run preview
```

### 5.3 Deploy Frontend
Options:
- **Netlify**: Connect your git repo
- **Vercel**: Import project
- **Static hosting**: Upload `build/` folder to any static host
- **GitHub Pages**: Use GitHub Actions workflow

### 5.4 Update CORS in Worker
After deploying, update `wrangler.toml`:
```toml
[vars]
ALLOWED_ORIGIN = "https://your-production-domain.com"
```

Then redeploy worker:
```bash
cd cloudflare-worker
wrangler deploy
```

---

## 🧪 Testing the Application

### Test Flow:
1. Open `http://localhost:3000` (or your deployed URL)
2. Start chatting with Kyron AI
3. Select an appointment slot
4. (Optional) Click "Start Voice Call" to test Vapi integration
5. Confirm appointment

### Test Credentials
Use these for testing (if configured in Vapi):
- **Patient Name**: Any name
- **Phone**: Any format (or required format from your config)
- **Preferred Doctor**: Select from list

---

## 📁 Environment Variables Reference

| Variable | Required | Location | Purpose |
|----------|----------|----------|---------|
| `VITE_VAPI_PUBLIC_KEY` | Yes | `.env` | Public key for Vapi voice SDK |
| `VAPI_ASSISTANT_ID` | Yes | `.env` | Vapi assistant for voice calls |
| `VITE_KYRON_WORKER_URL` | No | `.env` | Custom worker URL (optional) |
| `ANTHROPIC_API_KEY` | Yes | Worker secret | Claude API key (in worker) |
| `VAPI_API_KEY` | Yes | Worker secret | Vapi API key (in worker) |

---

## 🔍 Debugging

### Enable Detailed Logs
Edit `cloudflare-worker/worker.js` and uncomment console.log statements.

### Check Browser Console
Open DevTools (F12) → Console tab to see client-side errors.

### Vapi Logs
In Vapi dashboard, check **Logs** section for call records and errors.

### Worker Logs
```bash
wrangler tail
```

---

## 🚨 Common Issues & Solutions

### Issue: "Worker URL not reachable"
**Solution**:
- Verify `VITE_KYRON_WORKER_URL` is correct in `.env`
- Check CORS in `wrangler.toml`
- Deploy worker again: `wrangler deploy`

### Issue: "Vapi key not working"
**Solution**:
- Verify public key is in `.env`
- Check Vapi dashboard is still active
- Regenerate key if needed

### Issue: "Claude API errors"
**Solution**:
- Verify `ANTHROPIC_API_KEY` is set in worker secrets
- Check API key hasn't expired
- Check account has available credits

### Issue: "Voice calls not connecting"
**Solution**:
- Check browser permissions (microphone access)
- Verify Vapi assistant is properly configured
- Check internet connection quality
- Test with different browser

---

## 📖 Project Structure

```
kyron-scheduler/
├── src/
│   ├── KyronScheduler/              # Main component
│   │   ├── components/              # UI components
│   │   ├── services/                # API integrations
│   │   └── data/                    # Static data
│   ├── styles/                      # Global styles
│   ├── App.jsx                      # App entry
│   ├── App.css
│   ├── index.css
│   └── main.jsx
├── cloudflare-worker/               # API proxy
│   ├── worker.js
│   └── wrangler.toml
├── index.html
├── package.json
├── vite.config.js
├── .env.example
├── .gitignore
├── README.md
└── SETUP.md                         # This file
```

---

## 🔐 Security Checklist

- [ ] API keys are in `.env` (NOT committed)
- [ ] `.gitignore` includes `.env`
- [ ] `ALLOWED_ORIGIN` in worker is set to production domain
- [ ] Secrets are set in Cloudflare (not in source)
- [ ] CORS is properly configured
- [ ] CSP headers are appropriate for your setup

---

## 📞 Getting Help

- **Anthropic Docs**: https://docs.anthropic.com
- **Vapi Docs**: https://docs.vapi.ai
- **Cloudflare Workers**: https://developers.cloudflare.com/workers/
- **Vite Docs**: https://vitejs.dev

---

## 🎉 Next Steps

1. ✅ Complete this setup
2. 📱 Test all features
3. 🎨 Customize styling (edit `src/KyronScheduler/KyronScheduler.css`)
4. 📋 Update doctor data in `src/KyronScheduler/data/doctors.js`
5. 🚀 Deploy to production

---

**Last Updated**: March 19, 2026
