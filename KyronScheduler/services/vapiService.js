// Vapi.ai Voice Integration Service
import Vapi from '@vapi-ai/web';

const WORKER_URL = import.meta.env.VITE_KYRON_WORKER_URL || 'https://kyron-proxy.swapnilsurdi.workers.dev';

let vapiInstance = null;

export async function initVapi(publicKey) {
  vapiInstance = new Vapi(publicKey);
  return vapiInstance;
}

export async function startWebCall({
  chatHistory,
  patientInfo,
  returningCallerContext,
  onSpeechStart,
  onSpeechEnd,
  onMessage,
  onCallStart,
  onCallEnd,
  onError,
}) {
  if (!vapiInstance) throw new Error('Vapi not initialized. Call initVapi first.');

  const contextSummary = buildContextSummary(chatHistory, patientInfo, returningCallerContext);

  vapiInstance.on('speech-start', () => onSpeechStart?.());
  vapiInstance.on('speech-end', () => onSpeechEnd?.());
  vapiInstance.on('message', (msg) => onMessage?.(msg));
  vapiInstance.on('call-start', () => onCallStart?.());
  vapiInstance.on('call-end', () => onCallEnd?.());
  vapiInstance.on('error', (err) => onError?.(err));

  try {
    const response = await fetch(`${WORKER_URL}/vapi-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: contextSummary, patientInfo }),
    });
    if (!response.ok) throw new Error('Failed to get Vapi config');
    const config = await response.json();
    await vapiInstance.start(config.assistantId || config.assistant);
    return vapiInstance;
  } catch (error) {
    console.error('Failed to start Vapi call:', error);
    throw error;
  }
}

export async function startPhoneCall({ phoneNumber, chatHistory, patientInfo }) {
  const contextSummary = buildContextSummary(chatHistory, patientInfo, null);
  const response = await fetch(`${WORKER_URL}/vapi-phone-call`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phoneNumber, context: contextSummary, patientInfo }),
  });
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Failed to initiate phone call: ${err}`);
  }
  return response.json();
}

// ---- Returning-caller memory ----

const STORAGE_PREFIX = 'kyron_caller_';

/**
 * Load prior call context for a phone number.
 * Checks localStorage first; falls back to the worker KV endpoint.
 */
export function loadCallerContext(phone) {
  if (!phone) return null;
  const key = STORAGE_PREFIX + phone.replace(/\D/g, '');
  try {
    const stored = localStorage.getItem(key);
    if (stored) return JSON.parse(stored);
  } catch (e) {
    // ignore parse errors
  }
  return null;
}

/**
 * Save call context after a call ends so we can greet returning callers.
 * Persists to localStorage and also pushes to worker KV for cross-device / phone-call support.
 */
export function saveCallerContext(phone, patientName, transcript) {
  if (!phone) return;
  const key = STORAGE_PREFIX + phone.replace(/\D/g, '');

  const summary = transcript
    .filter(t => t.role !== 'system')
    .slice(-20)
    .map(t => `${t.role === 'ai' ? 'Kyra' : 'Patient'}: ${t.text}`)
    .join('\n');

  const existing = loadCallerContext(phone) || {};
  const context = {
    ...existing,
    phone,
    patientName: patientName || existing.patientName || null,
    lastCallAt: new Date().toISOString(),
    lastCallSummary: summary,
  };

  try {
    localStorage.setItem(key, JSON.stringify(context));
  } catch (e) {
    console.warn('localStorage save failed:', e);
  }

  // Best-effort push to worker KV (no await — fire and forget)
  fetch(`${WORKER_URL}/caller-context`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, patientName: context.patientName, summary }),
  }).catch(() => {});
}

// ---- Internal helpers ----

function buildContextSummary(chatHistory, patientInfo, returningCallerContext) {
  const parts = [];

  if (chatHistory?.length > 0) {
    parts.push('Current chat session:');
    chatHistory.slice(-10).forEach((msg) => {
      const role = msg.role === 'user' ? 'Patient' : 'Kyra';
      const text = typeof msg.content === 'string' ? msg.content :
        msg.content?.filter(b => b.type === 'text').map(b => b.text).join(' ') || '';
      if (text) parts.push(`${role}: ${text}`);
    });
  }

  if (patientInfo) {
    parts.push(`\nPatient info collected: ${JSON.stringify(patientInfo)}`);
  }

  if (returningCallerContext?.lastCallSummary) {
    parts.push(`\nPrevious call (${new Date(returningCallerContext.lastCallAt).toLocaleDateString()}):`);
    parts.push(returningCallerContext.lastCallSummary);
  }

  return parts.length > 0 ? parts.join('\n') : null;
}

export function stopCall() { vapiInstance?.stop(); }

export function sendVapiMessage(message) {
  vapiInstance?.send({ type: 'add-message', message: { role: 'system', content: message } });
}

export function isInCall() { return vapiInstance?.isCallActive?.() || false; }

export function getVapiInstance() { return vapiInstance; }
