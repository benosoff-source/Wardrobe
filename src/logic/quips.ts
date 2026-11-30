/** Ben's line, used as written. */
export const BEN_LINE = "No one finds their drip without getting wet.";

export const INTRO = {
  1: [
    "Trousers first. Everything else is gossip.",
    "Begin with the pair. The rest has to live with them.",
    "Foundation first. The 60%, if you're counting.",
  ],
  2: [
    "The tee is the top. Shirts are for weddings and witnesses.",
    "A tee, and a knit if you feel like being thorough.",
    "Required: the tee. The jumper may decline.",
  ],
  3: [
    "Fleece, coat, hat. All allowed to stay at home.",
    "Outer layers, strictly optional.",
    "A fleece or a jacket over the jumper, a coat if the day insists.",
  ],
  4: [
    "Shoes and socks. The honest end of the outfit.",
    "Down to the ankles. This is where it gets specific.",
    "Last the feet. They do all the walking.",
  ],
} as const;

export const JUMPER_FIRST = [
  "Start with the jumper. The trousers can catch up.",
  "The piece you actually want can go first.",
];

export const STILL_NEEDED = [
  "Almost. A few pieces are still in the drawer.",
  "Not quite. The blanks are the required ones.",
];

export const PICK_LINES = [
  "That'll do nicely.",
  "Noted, and underlined.",
  "Quietly confident.",
  "A sound choice. The others can wait.",
  "Right. Carry on.",
  "The mirror has no notes.",
  "Good. That's in.",
  "Yes. Leave the rest in the drawer.",
];

export const SKIP_KNIT = [
  "Just the tee. Mildly radical.",
  "The jumper has the day off.",
  "No knit. The tee can speak for itself.",
  "Bare of wool. Not of nerve.",
];

export const SKIP_FLEECE = [
  "No fleece. The cold can take a number.",
  "Skipping the fleece. Brave, or indoors.",
];

export const LONG_COAT = [
  "The long coat. Below the hip, and just as happy over joggers.",
  "The Reiss goes long. Smart with the loafers, a good contrast on the sweats.",
];

export const SKIP_COAT = [
  "Trusting the British weather. Bold.",
  "No coat. The clouds have been notified.",
  "Leaving the coat. Optimism, in tailoring.",
  "No coat today. We'll call it a forecast.",
];

export const SKIP_HAT = [
  "No hat. A confident hair day.",
  "The hair is working. Don't interrupt it.",
  "Bareheaded, and quite alright.",
  "No hat. The hair has been briefed.",
];

export const FINALE_LINES = [
  BEN_LINE,
  "There it is. Try not to look too pleased.",
  "Ready. The pavement may form a queue.",
  "Wear it as if you meant it.",
  "Assembled. Only a little vanity involved.",
  "That's the outfit. Off you go.",
  "Presentable, and then some.",
  "A proper get-up. The day can start.",
];

export function allQuips(): string[] {
  return [
    ...INTRO[1],
    ...INTRO[2],
    ...INTRO[3],
    ...INTRO[4],
    ...JUMPER_FIRST,
    ...STILL_NEEDED,
    ...PICK_LINES,
    ...SKIP_KNIT,
    ...SKIP_FLEECE,
    ...LONG_COAT,
    ...SKIP_COAT,
    ...SKIP_HAT,
    ...FINALE_LINES,
  ];
}

export function drawLine(pool: readonly string[], previous: string): string {
  if (pool.length === 0) return previous;
  let line = pool[Math.floor(Math.random() * pool.length)] ?? pool[0];
  let guard = 0;
  while (line === previous && pool.length > 1 && guard < 8) {
    line = pool[Math.floor(Math.random() * pool.length)] ?? line;
    guard += 1;
  }
  return line;
}
