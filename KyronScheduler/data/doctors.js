// Hard-coded doctor data with specialties and keyword matching
export const DOCTORS = [
  {
    id: 'chen',
    name: 'Dr. Sarah Chen',
    specialty: 'Orthopedics',
    title: 'MD, Board Certified Orthopedic Surgeon',
    photo: null,
    keywords: [
      'bone', 'bones', 'joint', 'joints', 'muscle', 'muscles', 'back', 'spine', 'spinal',
      'knee', 'hip', 'shoulder', 'ankle', 'wrist', 'elbow', 'neck', 'fracture', 'arthritis',
      'tendon', 'ligament', 'cartilage', 'sports injury', 'sprain', 'strain', 'posture',
      'scoliosis', 'osteoporosis', 'orthopedic', 'skeletal', 'leg', 'arm', 'foot', 'hand',
      'finger', 'toe', 'rib', 'pelvis', 'broken', 'stiff', 'swollen joint'
    ],
    // Monday, Wednesday, Friday — morning and afternoon
    scheduleDays: [1, 3, 5],
    scheduleSlots: ['9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM'],
  },
  {
    id: 'wilson',
    name: 'Dr. James Wilson',
    specialty: 'Cardiology',
    title: 'MD, FACC, Interventional Cardiologist',
    photo: null,
    keywords: [
      'heart', 'cardiac', 'chest', 'chest pain', 'palpitations', 'blood pressure',
      'hypertension', 'cholesterol', 'arrhythmia', 'heartbeat', 'cardiovascular',
      'shortness of breath', 'dizzy', 'fainting', 'circulation', 'vein', 'artery',
      'stroke risk', 'murmur', 'angina', 'coronary'
    ],
    // Tuesday, Thursday — full day
    scheduleDays: [2, 4],
    scheduleSlots: ['8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM'],
  },
  {
    id: 'rodriguez',
    name: 'Dr. Maria Rodriguez',
    specialty: 'Gastroenterology',
    title: 'MD, Board Certified Gastroenterologist',
    photo: null,
    keywords: [
      'stomach', 'digestive', 'digestion', 'intestine', 'intestines', 'bowel', 'colon',
      'liver', 'gallbladder', 'pancreas', 'nausea', 'vomiting', 'acid reflux', 'heartburn',
      'gerd', 'ulcer', 'bloating', 'constipation', 'diarrhea', 'abdominal', 'abdomen',
      'gut', 'gastric', 'esophagus', 'ibs', 'crohn', 'celiac', 'appetite', 'swallowing',
      'belly', 'tummy'
    ],
    // Monday, Tuesday, Thursday — morning
    scheduleDays: [1, 2, 4],
    scheduleSlots: ['8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM'],
  },
  {
    id: 'park',
    name: 'Dr. Michael Park',
    specialty: 'Neurology',
    title: 'MD, PhD, Board Certified Neurologist',
    photo: null,
    keywords: [
      'brain', 'nerve', 'nerves', 'headache', 'headaches', 'migraine', 'migraines',
      'numbness', 'tingling', 'dizziness', 'seizure', 'seizures', 'epilepsy', 'tremor',
      'memory', 'cognitive', 'concussion', 'neuropathy', 'multiple sclerosis', 'ms',
      'parkinson', 'dementia', 'alzheimer', 'vertigo', 'balance', 'coordination',
      'neurological', 'head', 'scalp', 'confusion', 'blurred vision'
    ],
    // Wednesday, Friday — full day
    scheduleDays: [3, 5],
    scheduleSlots: ['8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM'],
  },
  {
    id: 'thompson',
    name: 'Dr. Emily Thompson',
    specialty: 'Pulmonology',
    title: 'MD, Board Certified Pulmonologist',
    photo: null,
    keywords: [
      'lung', 'lungs', 'breathing', 'breath', 'cough', 'coughing', 'asthma', 'wheezing',
      'pneumonia', 'bronchitis', 'respiratory', 'chest congestion', 'sleep apnea', 'snoring',
      'oxygen', 'inhaler', 'copd', 'emphysema', 'pulmonary', 'tuberculosis', 'airway',
      'sinus', 'nasal', 'throat', 'phlegm', 'mucus'
    ],
    // Monday, Wednesday, Thursday — afternoon
    scheduleDays: [1, 3, 4],
    scheduleSlots: ['1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM'],
  },
];

export const OFFICE_INFO = {
  name: 'Kyron Medical Group',
  address: '450 Medical Center Drive, Suite 200, San Francisco, CA 94107',
  phone: '(415) 555-0192',
  email: 'info@kyronmedical.com',
  hours: {
    weekdays: '8:00 AM - 5:00 PM',
    saturday: '9:00 AM - 1:00 PM (select providers)',
    sunday: 'Closed',
  },
  website: 'www.kyronmedical.com',
};

// Generate availability slots for the next 45 days
export function generateAvailability() {
  const slots = {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Pre-book some random slots to make it realistic
  const random = (seed) => {
    let x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  };

  DOCTORS.forEach((doctor) => {
    slots[doctor.id] = [];
    let slotCounter = 0;

    for (let dayOffset = 1; dayOffset <= 45; dayOffset++) {
      const date = new Date(today);
      date.setDate(date.getDate() + dayOffset);
      const dayOfWeek = date.getDay(); // 0=Sun, 1=Mon, ...

      if (!doctor.scheduleDays.includes(dayOfWeek)) continue;

      doctor.scheduleSlots.forEach((time) => {
        slotCounter++;
        // ~25% of slots are already "booked"
        const randomValue = random(slotCounter * 7 + doctor.id.charCodeAt(0));
        const isBooked = randomValue < 0.25;
        if (isBooked) return;

        const dateStr = date.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        });
        const shortDate = date.toISOString().split('T')[0];

        slots[doctor.id].push({
          id: `${doctor.id}-${shortDate}-${time.replace(/[: ]/g, '')}`,
          date: dateStr,
          shortDate,
          time,
          dayOfWeek: date.toLocaleDateString('en-US', { weekday: 'long' }),
          doctor_id: doctor.id,
          doctor_name: doctor.name,
          specialty: doctor.specialty,
        });
      });
    }
  });

  // Debug: Log availability count for each doctor
  console.log('Availability generated:', Object.entries(slots).reduce((acc, [docId, docSlots]) => {
    acc[docId] = docSlots.length;
    return acc;
  }, {}));

  return slots;
}

// Get booked appointments from localStorage
// NOTE: In production, patient PII (name, DOB, phone, email) should be stored
// server-side with encryption — localStorage is used here for demo purposes only.
export function getBookedAppointments() {
  try {
    return JSON.parse(localStorage.getItem('kyron_appointments') || '[]');
  } catch (e) {
    return [];
  }
}

// Save a booked appointment
export function bookAppointment(appointment) {
  const appointments = getBookedAppointments();
  appointments.push({
    ...appointment,
    bookedAt: new Date().toISOString(),
    confirmationCode: `KM-${Date.now().toString(36).toUpperCase()}`,
  });
  localStorage.setItem('kyron_appointments', JSON.stringify(appointments));
  return appointments[appointments.length - 1];
}

// Check if a slot is already booked
export function isSlotBooked(slotId) {
  return getBookedAppointments().some((a) => a.slotId === slotId);
}
