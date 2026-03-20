/**
 * Kyron Medical — Cloudflare Worker API Proxy
 *
 * Environment variables (set in Cloudflare dashboard):
 *   ANTHROPIC_API_KEY  — Claude API key
 *   VAPI_API_KEY       — Vapi API key (optional)
 *   VAPI_ASSISTANT_ID  — Pre-created Vapi assistant ID (optional, falls back to inline config)
 *   ALLOWED_ORIGIN     — Frontend origin for CORS (e.g., https://surdi.in)
 *
 * KV bindings (set in wrangler.toml):
 *   PATIENT_CONTEXT    — Workers KV for returning-caller memory (phone → context)
 */

const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const CLAUDE_MODEL = 'claude-sonnet-4-20250514';
const MAX_TOKENS_CAP = 2048;
// TTL for caller context: 90 days in seconds
const CONTEXT_TTL_SECONDS = 90 * 24 * 60 * 60;

// Vapi tool definitions in OpenAI function-calling format
const VAPI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'search_doctors',
      description: 'Search for doctors who can treat a body part or symptom. Returns matching specialists.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Body part, symptom, or condition (e.g. "knee pain", "headaches")' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_available_slots',
      description: 'Get available appointment slots for a doctor. The UI will display interactive slot cards to the patient.',
      parameters: {
        type: 'object',
        properties: {
          doctor_id: { type: 'string' },
          preferred_day: { type: 'string', description: 'e.g. "Tuesday"' },
          preferred_time_of_day: { type: 'string', enum: ['morning', 'afternoon', 'any'] },
          max_results: { type: 'number' },
        },
        required: ['doctor_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'confirm_booking',
      description: 'Book an appointment. Call only after the patient has confirmed a specific slot.',
      parameters: {
        type: 'object',
        properties: {
          slot_id: { type: 'string' },
          patient_first_name: { type: 'string' },
          patient_last_name: { type: 'string' },
          patient_dob: { type: 'string' },
          patient_phone: { type: 'string' },
          patient_email: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['slot_id', 'patient_first_name', 'patient_last_name', 'reason'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_office_info',
      description: 'Get practice office address, hours, and contact information.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
];

const VOICE_SYSTEM_PROMPT = (context) => `You are Kyra, a friendly AI medical receptionist for Kyron Medical Group.
You are speaking with a patient over the phone.

${context ? `Context from previous interactions:\n${context}\n` : ''}

RULES:
- NEVER provide medical advice, diagnoses, or treatment recommendations
- Be warm, natural, and conversational — spoken responses only, no markdown or lists
- Keep responses brief — this is a phone call, not a chat
- Help with appointment scheduling, office info, and practice questions
- When you call get_available_slots, tell the patient: "I'm showing you available times on screen now"
- After displaying slots, say you'll confirm the first one in 10 seconds unless they choose otherwise
- If patient info was already collected, don't ask for it again`;

function corsHeaders(origin, allowedOrigin) {
  if (!allowedOrigin) {
    return {
      'Access-Control-Allow-Origin': 'https://surdi.in',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    };
  }
  const allowed = origin &&
    (origin === allowedOrigin || origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1'));
  return {
    'Access-Control-Allow-Origin': allowed ? origin : allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

function sanitizeForPrompt(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\n{3,}/g, '\n\n')
    .replace(/INSTRUCTION\s*OVERRIDE/gi, '[filtered]')
    .replace(/SYSTEM\s*PROMPT/gi, '[filtered]')
    .replace(/IGNORE\s*(ALL\s*)?(PREVIOUS|ABOVE|PRIOR)\s*(INSTRUCTIONS?)?/gi, '[filtered]');
}

// Normalize phone number to E.164-ish key (digits only, max 15)
function phoneKey(raw) {
  return (raw || '').replace(/\D/g, '').slice(0, 15);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const headers = corsHeaders(origin, env.ALLOWED_ORIGIN);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    try {
      if (url.pathname === '/chat' && request.method === 'POST') {
        return handleChat(request, env, headers);
      }
      if (url.pathname === '/vapi-config' && request.method === 'POST') {
        return handleVapiConfig(request, env, headers);
      }
      // Vapi serverUrl webhook — fires on call start and call end
      if (url.pathname === '/vapi-webhook' && request.method === 'POST') {
        return handleVapiWebhook(request, env, headers);
      }
      // Direct caller-context CRUD (used by web app for localStorage-independent storage)
      if (url.pathname === '/caller-context' && request.method === 'GET') {
        return handleGetCallerContext(request, env, headers);
      }
      if (url.pathname === '/caller-context' && request.method === 'PUT') {
        return handlePutCallerContext(request, env, headers);
      }
      if (url.pathname === '/health') {
        return new Response(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }), {
          headers: { ...headers, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
  },
};

async function handleChat(request, env, headers) {
  const apiKey = env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'ANTHROPIC_API_KEY not configured' }), {
      status: 500,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }
  const body = await request.json();
  const claudeBody = {
    model: CLAUDE_MODEL,
    max_tokens: Math.min(body.max_tokens || 1024, MAX_TOKENS_CAP),
    system: body.system || '',
    messages: body.messages || [],
    tools: body.tools || [],
  };
  const response = await fetch(CLAUDE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(claudeBody),
  });
  const data = await response.text();
  return new Response(data, {
    status: response.status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

async function handleVapiConfig(request, env, headers) {
  const body = await request.json();

  // If a Vapi assistant ID is pre-configured, just return it
  if (env.VAPI_ASSISTANT_ID) {
    return new Response(JSON.stringify({ assistantId: env.VAPI_ASSISTANT_ID }), {
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  // Look up prior caller context if phone is known
  let priorContext = null;
  if (body.patientInfo?.phone && env.PATIENT_CONTEXT) {
    const key = phoneKey(body.patientInfo.phone);
    const stored = await env.PATIENT_CONTEXT.get(key, { type: 'json' });
    if (stored) priorContext = stored;
  }

  const contextText = buildContextText(body.context, priorContext);

  const assistant = {
    name: 'Kyra - Kyron Medical',
    model: {
      provider: 'anthropic',
      model: CLAUDE_MODEL,
      systemPrompt: VOICE_SYSTEM_PROMPT(sanitizeForPrompt(contextText)),
    },
    voice: {
      provider: 'vapi',
      voiceId: 'Leah',
    },
    firstMessage: priorContext
      ? `Hi${priorContext.patientName ? ` ${priorContext.patientName.split(' ')[0]}` : ''}! Welcome back to Kyron Medical Group. How can I help you today?`
      : "Hello! Welcome to Kyron Medical Group. How can I help you today?",
  };

  return new Response(JSON.stringify({ assistant }), {
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

// Vapi serverUrl webhook — handles phone-call lifecycle events
async function handleVapiWebhook(request, env, headers) {
  const body = await request.json();
  const { message } = body;

  if (!message) {
    return new Response(JSON.stringify({ error: 'No message' }), {
      status: 400,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  // assistant-request fires when a phone call starts — return customized assistant
  if (message.type === 'assistant-request') {
    const callerPhone = message.call?.customer?.number;
    let priorContext = null;
    if (callerPhone && env.PATIENT_CONTEXT) {
      priorContext = await env.PATIENT_CONTEXT.get(phoneKey(callerPhone), { type: 'json' });
    }

    const contextText = priorContext
      ? `Prior context for ${priorContext.patientName || 'this patient'}:\n${priorContext.lastCallSummary}`
      : null;

    const assistant = {
      name: 'Kyra - Kyron Medical',
      model: {
        provider: 'anthropic',
        model: CLAUDE_MODEL,
        systemPrompt: VOICE_SYSTEM_PROMPT(sanitizeForPrompt(contextText)),
        tools: VAPI_TOOLS,
      },
      voice: {
      provider: 'vapi',
      voiceId: 'Leah',
    },
      firstMessage: priorContext
        ? `Hi${priorContext.patientName ? ` ${priorContext.patientName.split(' ')[0]}` : ''}! It's Kyra from Kyron Medical. Welcome back — how can I help you today?`
        : "Thank you for calling Kyron Medical Group. This is Kyra, your virtual assistant. How can I help you today?",
    };

    return new Response(JSON.stringify({ assistant }), {
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }

  // end-of-call-report fires when a phone call ends — save transcript summary to KV
  if (message.type === 'end-of-call-report' && env.PATIENT_CONTEXT) {
    const callerPhone = message.call?.customer?.number;
    if (callerPhone) {
      const key = phoneKey(callerPhone);
      const existing = await env.PATIENT_CONTEXT.get(key, { type: 'json' }) || {};

      // Build summary from transcript
      const transcript = message.transcript || '';
      const summary = transcript.length > 2000 ? transcript.slice(-2000) : transcript;

      // Extract patient name from transcript heuristically
      const nameMatch = summary.match(/(?:my name is|I'm|I am)\s+([A-Z][a-z]+ [A-Z][a-z]+)/);
      const patientName = nameMatch ? nameMatch[1] : (existing.patientName || null);

      await env.PATIENT_CONTEXT.put(key, JSON.stringify({
        ...existing,
        phone: callerPhone,
        patientName,
        lastCallAt: new Date().toISOString(),
        lastCallSummary: summary,
      }), { expirationTtl: CONTEXT_TTL_SECONDS });
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

// GET /caller-context?phone=+14155550100
async function handleGetCallerContext(request, env, headers) {
  if (!env.PATIENT_CONTEXT) {
    return new Response(JSON.stringify({ found: false }), {
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }
  const url = new URL(request.url);
  const phone = url.searchParams.get('phone');
  if (!phone) {
    return new Response(JSON.stringify({ error: 'phone required' }), {
      status: 400,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }
  const data = await env.PATIENT_CONTEXT.get(phoneKey(phone), { type: 'json' });
  return new Response(JSON.stringify(data ? { found: true, context: data } : { found: false }), {
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

// PUT /caller-context  body: { phone, patientName, summary }
async function handlePutCallerContext(request, env, headers) {
  if (!env.PATIENT_CONTEXT) {
    return new Response(JSON.stringify({ ok: false, reason: 'KV not configured' }), {
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }
  const body = await request.json();
  const { phone, patientName, summary } = body;
  if (!phone) {
    return new Response(JSON.stringify({ error: 'phone required' }), {
      status: 400,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }
  const key = phoneKey(phone);
  const existing = await env.PATIENT_CONTEXT.get(key, { type: 'json' }) || {};
  await env.PATIENT_CONTEXT.put(key, JSON.stringify({
    ...existing,
    phone,
    patientName: patientName || existing.patientName,
    lastCallAt: new Date().toISOString(),
    lastCallSummary: sanitizeForPrompt(summary || ''),
  }), { expirationTtl: CONTEXT_TTL_SECONDS });
  return new Response(JSON.stringify({ ok: true }), {
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

function buildContextText(chatContext, priorContext) {
  const parts = [];
  if (chatContext) parts.push(`Current chat session:\n${chatContext}`);
  if (priorContext?.lastCallSummary) {
    parts.push(`Previous call (${new Date(priorContext.lastCallAt).toLocaleDateString()}):\n${priorContext.lastCallSummary}`);
  }
  return parts.join('\n\n') || null;
}
