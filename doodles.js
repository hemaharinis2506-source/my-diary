// Little hand-drawn doodles. Each is drawn in a 64x64 box with a brown pen and a pastel fill.
const P = {
  sun: f => `<circle cx="32" cy="32" r="12" fill="${f}"/><path d="M32 6v9M32 49v9M6 32h9M49 32h9M13 13l6 6M45 45l6 6M51 13l-6 6M19 45l-6 6"/><path d="M27 31q1 2 2 0M35 31q1 2 2 0M27 37q5 4 10 0"/>`,
  leaf: f => `<path d="M14 50C14 26 30 12 52 12c0 24-16 38-38 38z" fill="${f}"/><path d="M14 50L44 20M26 38l-1-10M34 30l9 1"/>`,
  heart: f => `<path d="M32 52S10 38 10 24c0-7 5-12 11-12 5 0 9 3 11 7 2-4 6-7 11-7 6 0 11 5 11 12 0 14-22 28-22 28z" fill="${f}"/><path d="M20 22q2-4 6-4"/>`,
  star: f => `<path d="M32 8l6 15 16 1-12 10 4 16-14-9-14 9 4-16-12-10 16-1z" fill="${f}"/><path d="M52 46l2 4 4 1-4 2-1 4-2-4-4-1 4-2zM10 48l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>`,
  flower: f => `<g fill="${f}"><circle cx="32" cy="18" r="9"/><circle cx="45" cy="28" r="9"/><circle cx="40" cy="43" r="9"/><circle cx="24" cy="43" r="9"/><circle cx="19" cy="28" r="9"/></g><circle cx="32" cy="31" r="6" fill="#FFE7A3"/>`,
  moon: f => `<path d="M40 10a22 22 0 1 0 14 34A18 18 0 0 1 40 10z" fill="${f}"/><path d="M50 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM14 12l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/><path d="M26 34q1 2 2 0M34 38q1 2 2 0"/>`,
  rain: f => `<path d="M16 36a10 10 0 0 1 3-19 13 13 0 0 1 25 2 9 9 0 0 1 3 17z" fill="${f}"/><path d="M22 44l-3 7M32 44l-3 7M42 44l-3 7"/>`,
  swirl: f => `<path d="M32 32c0-3 4-3 4 0 0 5-8 6-9 0-1-8 11-10 14-2 3 9-6 17-15 14-11-3-12-18-3-24 10-7 25-2 27 10" fill="none"/><circle cx="50" cy="48" r="4" fill="${f}"/>`,
  bolt: f => `<path d="M36 6L16 36h14l-4 22 22-32H34z" fill="${f}"/>`,
  letter: f => `<rect x="10" y="18" width="44" height="30" rx="3" fill="${f}"/><path d="M10 20l22 16 22-16"/><path d="M28 44q4-4 8 0"/>`,
  cup: f => `<path d="M14 26h30v12a13 13 0 0 1-13 13h-4a13 13 0 0 1-13-13z" fill="${f}"/><path d="M44 30h4a6 6 0 0 1 0 12h-5M22 18q-3-5 0-9M30 18q-3-5 0-9M38 18q-3-5 0-9M10 56h40"/>`,
  cake: f => `<rect x="12" y="32" width="40" height="20" rx="3" fill="${f}"/><path d="M12 40q5 4 10 0t10 0 10 0 10 0M22 32v-8M32 32v-8M42 32v-8"/><path d="M22 20q-2-3 0-5 2 2 0 5M32 20q-2-3 0-5 2 2 0 5M42 20q-2-3 0-5 2 2 0 5"/>`,
  plane: f => `<path d="M8 34l48-20-16 38-8-14z" fill="${f}"/><path d="M32 38l24-24M8 34l24 4"/><path d="M6 52q8-4 14 0" stroke-dasharray="3 4"/>`,
  note: f => `<path d="M24 46V14l26-6v32" fill="none"/><ellipse cx="18" cy="46" rx="7" ry="5" fill="${f}"/><ellipse cx="44" cy="40" rx="7" ry="5" fill="${f}"/><path d="M24 22l26-6"/>`,
  paw: f => `<g fill="${f}"><ellipse cx="32" cy="42" rx="12" ry="10"/><circle cx="16" cy="28" r="5"/><circle cx="25" cy="18" r="5"/><circle cx="39" cy="18" r="5"/><circle cx="48" cy="28" r="5"/></g>`,
  book: f => `<path d="M8 16q12-4 24 4 12-8 24-4v34q-12-4-24 4-12-8-24-4z" fill="${f}"/><path d="M32 20v34M14 24q7-1 12 2M14 31q7-1 12 2M38 26q5-3 12-2M38 33q5-3 12-2"/>`,
  wave: f => `<path d="M4 40q7-8 14 0t14 0 14 0 14 0v16H4z" fill="${f}"/><circle cx="46" cy="16" r="8" fill="#FFE7A3"/><path d="M4 50q7-6 14 0t14 0 14 0 14 0"/>`,
  people: f => `<circle cx="22" cy="22" r="8" fill="${f}"/><circle cx="42" cy="22" r="8" fill="${f}"/><path d="M8 52q2-16 14-16t12 10M30 46q2-10 12-10 12 0 14 16"/><path d="M30 10l2-3 2 3-2 2z"/>`,
  food: f => `<path d="M8 32h48a24 18 0 0 1-48 0z" fill="${f}"/><path d="M20 26q2-6 6-4M30 24q3-7 7-3M40 26q2-5 5-3M6 32h52"/>`,
  sparkle: f => `<path d="M32 6q3 23 26 26-23 3-26 26-3-23-26-26 23-3 26-26z" fill="${f}"/>`,
  bow: f => `<path d="M32 32L12 20v24zM32 32l20-12v24z" fill="${f}"/><circle cx="32" cy="32" r="4" fill="${f}"/><path d="M30 36l-6 18M34 36l6 18"/>`,
  butterfly: f => `<path d="M32 30C24 12 8 14 10 26s16 8 22 4zM32 30c8-18 24-16 22-4S38 34 32 30zM32 32c-6 4-18 10-14 18s14-8 14-14zM32 32c6 4 18 10 14 18S32 42 32 36z" fill="${f}"/><path d="M32 22v24M30 22l-4-6M34 22l4-6"/>`
};

// Moods: label, pastel colour, doodles
export const MOODS = [
  { id: "happy", label: "Happy", color: "#FFE3A0", doodles: ["sun", "sparkle"] },
  { id: "loved", label: "Loved", color: "#F6C6D2", doodles: ["heart", "bow"] },
  { id: "excited", label: "Excited", color: "#FFD3B6", doodles: ["star", "sparkle"] },
  { id: "grateful", label: "Grateful", color: "#E3D5F5", doodles: ["flower", "butterfly"] },
  { id: "calm", label: "Calm", color: "#C8EAD9", doodles: ["leaf", "moon"] },
  { id: "nostalgic", label: "Nostalgic", color: "#EBD9C1", doodles: ["letter", "flower"] },
  { id: "tired", label: "Tired", color: "#D2E4F6", doodles: ["moon", "cup"] },
  { id: "sad", label: "Sad", color: "#C7D6EA", doodles: ["rain", "heart"] },
  { id: "anxious", label: "Anxious", color: "#E6DAF0", doodles: ["swirl", "leaf"] },
  { id: "angry", label: "Angry", color: "#F5C0B5", doodles: ["bolt", "rain"] }
];
export const moodById = id => MOODS.find(m => m.id === id);

// Words in an entry that bring their own doodle (English plus common romanized Hindi/Tamil)
const WORDS = [
  [/\b(coffee|chai|tea|kaapi|kapi)\b/i, "cup"],
  [/\b(birthday|cake|bday|party)\b/i, "cake"],
  [/\b(trip|travel|flight|airport|holiday|vacation|journey)\b/i, "plane"],
  [/\b(song|songs|music|concert|dance|sing|paattu|gaana)\b/i, "note"],
  [/\b(cat|dog|puppy|kitten|pet|billi|kutta|poonai|naai)\b/i, "paw"],
  [/\b(book|books|read|study|exam|exams|class|college|school|padhai)\b/i, "book"],
  [/\b(beach|sea|ocean|swim|kadal)\b/i, "wave"],
  [/\b(rain|raining|baarish|mazhai|monsoon)\b/i, "rain"],
  [/\b(friend|friends|dost|yaar|nanban|nanbi|family|amma|appa|mummy|papa)\b/i, "people"],
  [/\b(food|dinner|lunch|biryani|dosa|idli|khana|saapadu|sapadu|pizza)\b/i, "food"],
  [/\b(flower|flowers|garden|phool|poo|rose)\b/i, "flower"],
  [/\b(love|crush|date|pyaar|kadhal)\b/i, "heart"]
];

export function doodle(name, fill = "#F6C6D2", size = 56, stroke = "#7A5236") {
  const d = P[name] || P.sparkle;
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d(fill)}</svg>`;
}

// Pick up to 3 doodles for an entry from its mood and words.
export function doodlesFor(entry) {
  const m = moodById(entry.mood);
  const out = [];
  const text = (entry.text || "") + " " + (entry.grateful || "");
  for (const [re, n] of WORDS) if (re.test(text) && !out.includes(n)) out.push(n);
  const fromWords = out.slice(0, 2);
  const fromMood = m ? m.doodles.filter(n => !fromWords.includes(n)) : ["sparkle"];
  return [...fromMood.slice(0, 3 - fromWords.length), ...fromWords].map(n => ({ name: n, color: m?.color || "#F6C6D2" }));
}

export const ALL_DOODLES = Object.keys(P);
