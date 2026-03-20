# Kyron Medical — Cloudflare Worker Proxy

Thin API proxy that keeps API keys secure.

## Setup

1. Install Wrangler: `npm install -g wrangler`
2. Login: `wrangler login`
3. Set secrets:
   ```bash
   wrangler secret put ANTHROPIC_API_KEY
   wrangler secret put VAPI_API_KEY        # optional
   wrangler secret put VAPI_ASSISTANT_ID   # optional
   ```
4. Deploy: `wrangler deploy`

## Endpoints

- `POST /chat` — Proxy to Claude API
- `POST /vapi-config` — Get Vapi assistant configuration
- `GET /health` — Health check
