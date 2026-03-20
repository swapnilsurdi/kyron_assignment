import { DOCTORS, OFFICE_INFO, generateAvailability, bookAppointment, isSlotBooked } from '../data/doctors';

const WORKER_URL = import.meta.env.VITE_KYRON_WORKER_URL || 'https://kyron-proxy.swapnilsurdi.workers.dev';

// Availability cache (generated once per session)
let availabilityCache = null;
function getAvailability() {
  if (!availabilityCache) {
    availabilityCache = generateAvailability();
  }
  return availabilityCache;
}

const SYSTEM_PROMPT = `You are a friendly, professional AI medical receptionist for Kyron Medical Group. Your name is Kyra.

IMPORTANT RULES:
- You are NOT a doctor. NEVER provide medical advice, diagnoses, or treatment recommendations.
- If a patient asks for medical advice, politely redirect them: "I'm not able to provide medical advice, but I can help you schedule an appointment with one of our specialists."
- Be warm, empathetic, and conversational — like a real receptionist who cares about patients.
- Keep responses concise (2-3 sentences max unless listing slots).
- Use natural language, not robotic responses.

YOUR CAPABILITIES:
1. Schedule appointments - collect patient info, match to the right doctor, show available times, and book
2. Check office information (address, hours, phone)
3. Answer general questions about the practice

APPOINTMENT SCHEDULING FLOW:
1. When a patient mentions a body part or symptom, use search_doctors to find the right specialist
2. If no doctor matches, say the practice doesn't treat that condition and suggest they contact their primary care physician
3. Collect patient information: first name, last name, date of birth, phone number, and email
4. Use get_available_slots to check availability, respecting any preferences they mention
5. Present the slots to the patient (the UI will show interactive cards)
6. When the patient picks a slot, use confirm_booking to finalize
7. After booking, let them know a confirmation has been sent

IMPORTANT: When you receive slot data, summarize the options conversationally (e.g., "I have some openings next Tuesday morning and Thursday afternoon"). The UI will display the interactive slot cards automatically. Don't list every single slot in text — just highlight a few good options.

When collecting patient info, you can ask for multiple pieces at once to keep the conversation efficient. For example: "Could I get your full name, date of birth, phone number, and email address?"

IMPORTANT: When the patient selects a slot, they will include a [SLOT_ID: xxx] tag in their message. You MUST extract this SLOT_ID and pass it to confirm_booking as the slot_id parameter. This is critical for booking to work correctly.

Always be encouraging and helpful. If a patient seems anxious, reassure them that they're in good hands.`;

const TOOLS = [
  {
    name: 'search_doctors',
    description: 'Search for doctors who can treat a specific body part, symptom, or condition. Returns matching doctors with their specialties.',
    input_schema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'The body part, symptom, or condition the patient mentioned (e.g., "knee pain", "headaches", "stomach issues")',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_available_slots',
    description: 'Get available appointment slots for a specific doctor. Can filter by preferred day or time of day.',
    input_schema: {
      type: 'object',
      properties: {
        doctor_id: {
          type: 'string',
          description: 'The doctor ID to check availability for',
        },
        preferred_day: {
          type: 'string',
          description: 'Optional: preferred day of the week (e.g., "Tuesday", "Monday")',
        },
        preferred_time_of_day: {
          type: 'string',
          enum: ['morning', 'afternoon', 'any'],
          description: 'Optional: preferred time of day',
        },
        max_results: {
          type: 'number',
          description: 'Maximum number of slots to return (default 8)',
        },
      },
      required: ['doctor_id'],
    },
  },
  {
    name: 'confirm_booking',
    description: 'Book/confirm an appointment for a patient. Call this when the patient has selected a specific slot and provided their information.',
    input_schema: {
      type: 'object',
      properties: {
        slot_id: {
          type: 'string',
          description: 'The ID of the selected time slot',
        },
        patient_first_name: { type: 'string' },
        patient_last_name: { type: 'string' },
        patient_dob: { type: 'string', description: 'Date of birth' },
        patient_phone: { type: 'string' },
        patient_email: { type: 'string' },
        reason: { type: 'string', description: 'Reason for the appointment' },
      },
      required: ['slot_id', 'patient_first_name', 'patient_last_name', 'reason'],
    },
  },
  {
    name: 'get_office_info',
    description: 'Get the practice office address, hours, phone number, and other contact information.',
    input_schema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
];

// Execute a tool call locally
function executeTool(toolName, toolInput) {
  const availability = getAvailability();

  switch (toolName) {
    case 'search_doctors': {
      const query = toolInput.query.toLowerCase();
      const matches = DOCTORS.filter((doc) =>
        doc.keywords.some((kw) => query.includes(kw) || kw.includes(query))
      );

      if (matches.length === 0) {
        return {
          found: false,
          message: 'No specialists found for this condition at our practice.',
          all_specialties: DOCTORS.map((d) => `${d.name} (${d.specialty})`),
        };
      }

      return {
        found: true,
        doctors: matches.map((d) => ({
          id: d.id,
          name: d.name,
          specialty: d.specialty,
          title: d.title,
        })),
      };
    }

    case 'get_available_slots': {
      const { doctor_id, preferred_day, preferred_time_of_day, max_results = 8 } = toolInput;
      let slots = availability[doctor_id] || [];

      // Filter out already-booked slots
      slots = slots.filter((s) => !isSlotBooked(s.id));

      // Filter by preferred day(s) - handles both single day and ranges like "Tuesday to Thursday"
      if (preferred_day) {
        const dayLower = preferred_day.toLowerCase();
        const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

        // Check if it's a day range (e.g., "Tuesday to Thursday" or "Tuesday-Thursday")
        const rangeMatch = dayLower.match(/(\w+)\s*(?:to|through|-)\s*(\w+)/);
        let validDays = [];

        if (rangeMatch) {
          // It's a range - extract start and end days
          const startDay = rangeMatch[1];
          const endDay = rangeMatch[2];
          const startIdx = dayNames.findIndex(d => d.startsWith(startDay));
          const endIdx = dayNames.findIndex(d => d.startsWith(endDay));

          if (startIdx !== -1 && endIdx !== -1) {
            const minIdx = Math.min(startIdx, endIdx);
            const maxIdx = Math.max(startIdx, endIdx);
            validDays = dayNames.slice(minIdx, maxIdx + 1);
          }
        } else {
          // Single day
          const dayIdx = dayNames.findIndex(d => d.startsWith(dayLower.split(' ')[0]));
          if (dayIdx !== -1) {
            validDays = [dayNames[dayIdx]];
          }
        }

        if (validDays.length > 0) {
          const dayFiltered = slots.filter((s) => {
            const sDay = s.dayOfWeek.toLowerCase();
            return validDays.some(vd => sDay.startsWith(vd));
          });
          if (dayFiltered.length > 0) slots = dayFiltered;
        }
      }

      // Filter by time of day
      if (preferred_time_of_day && preferred_time_of_day !== 'any') {
        const timeFiltered = slots.filter((s) => {
          const hour = parseInt(s.time.split(':')[0]);
          const isPM = s.time.includes('PM');
          const hour24 = isPM && hour !== 12 ? hour + 12 : hour;
          return preferred_time_of_day === 'morning' ? hour24 < 12 : hour24 >= 12;
        });
        if (timeFiltered.length > 0) slots = timeFiltered;
      }

      const limited = slots.slice(0, max_results);

      return {
        doctor_id,
        doctor_name: DOCTORS.find((d) => d.id === doctor_id)?.name,
        specialty: DOCTORS.find((d) => d.id === doctor_id)?.specialty,
        total_available: slots.length,
        slots: limited,
        has_more: slots.length > max_results,
      };
    }

    case 'confirm_booking': {
      const { slot_id, patient_first_name, patient_last_name, patient_dob, patient_phone, patient_email, reason } = toolInput;

      if (isSlotBooked(slot_id)) {
        return { success: false, error: 'This slot has already been booked. Please choose another time.' };
      }

      // Find the slot details
      const allSlots = Object.values(availability).flat();
      const slot = allSlots.find((s) => s.id === slot_id);
      if (!slot) {
        return { success: false, error: 'Slot not found. Please try again.' };
      }

      const booking = bookAppointment({
        slotId: slot_id,
        doctorId: slot.doctor_id,
        doctorName: slot.doctor_name,
        specialty: slot.specialty,
        date: slot.date,
        time: slot.time,
        patientName: `${patient_first_name} ${patient_last_name}`,
        patientDob: patient_dob,
        patientPhone: patient_phone,
        patientEmail: patient_email,
        reason,
      });

      return {
        success: true,
        confirmation_code: booking.confirmationCode,
        details: {
          doctor: slot.doctor_name,
          specialty: slot.specialty,
          date: slot.date,
          time: slot.time,
          patient: `${patient_first_name} ${patient_last_name}`,
          reason,
        },
      };
    }

    case 'get_office_info': {
      return OFFICE_INFO;
    }

    default:
      return { error: `Unknown tool: ${toolName}` };
  }
}

const MAX_TOOL_ROUNDS = 5;

// Send message to Claude via Cloudflare Worker and handle tool calls
export async function sendMessage(conversationHistory, onTextChunk, onToolCall, onToolResult, onComplete, depth = 0) {
  if (depth > MAX_TOOL_ROUNDS) {
    throw new Error('Too many tool call rounds — please try rephrasing your request.');
  }

  const messages = conversationHistory.map((msg) => ({
    role: msg.role,
    content: msg.content,
  }));

  let fullResponse = '';
  let toolCalls = [];

  try {
    const response = await fetch(`${WORKER_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        system: SYSTEM_PROMPT,
        tools: TOOLS,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`API error: ${response.status} - ${err}`);
    }

    const data = await response.json();

    // Process response content blocks
    for (const block of data.content) {
      if (block.type === 'text') {
        fullResponse += block.text;
        onTextChunk?.(block.text);
      } else if (block.type === 'tool_use') {
        toolCalls.push(block);
        onToolCall?.(block);
      }
    }

    // If there are tool calls, execute them and continue
    if (toolCalls.length > 0 && data.stop_reason === 'tool_use') {
      // Add assistant response to conversation
      const assistantMessage = { role: 'assistant', content: data.content };

      // Execute each tool and collect results
      const toolResults = toolCalls.map((tc) => {
        const result = executeTool(tc.name, tc.input);
        onToolResult?.(tc.name, tc.input, result);
        return {
          type: 'tool_result',
          tool_use_id: tc.id,
          content: JSON.stringify(result),
        };
      });

      // Continue conversation with tool results
      const updatedHistory = [
        ...messages,
        assistantMessage,
        { role: 'user', content: toolResults },
      ];

      // Recursive call with incremented depth
      return sendMessage(
        updatedHistory,
        onTextChunk,
        onToolCall,
        onToolResult,
        onComplete,
        depth + 1
      );
    }

    onComplete?.(fullResponse, toolCalls);
    return { text: fullResponse, toolCalls, stopReason: data.stop_reason };
  } catch (error) {
    console.error('Claude service error:', error);
    throw error;
  }
}

// Get the tool execution results for rendering UI components
export { executeTool, getAvailability, TOOLS, SYSTEM_PROMPT };
