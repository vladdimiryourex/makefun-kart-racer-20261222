// content.js — every named thing in NEON NECTAR GP: six themed tracks,
// twelve rival racers with distinct behaviour, six garage karts, eight
// items, six track hazards, and the broadcast commentary desk. The cover
// strip numbers are counted from these arrays, never typed by hand.

// Track pattern rows: [segments, curve (-6..6), hill (-40..40)].
export const TRACKS = [
  {
    id: 'nectar-bay', name: 'Nectar Bay Sunset', laps: 3, weather: 'Golden hour',
    hazard: 'puddle', deco: 'palm', shortcut: [0.42, 0.5],
    sky: ['#2b1055', '#7597de', '#ff9a5a'], sun: '#ffd76e', far: '#4a2a72', near: '#2e1a4d',
    ground: ['#1d7a4f', '#17663f'], road: ['#4b4f57', '#454952'], rumble: ['#f4f1de', '#e63946'],
    lane: '#ffe9a8', fog: '#e88ca0', accent: '#ffb703',
    blurb: 'Palm shadows, harbour hairpins, puddles on the racing line.',
    pattern: [[25,0,0],[30,2,10],[25,0,-6],[35,-3,14],[20,0,0],[40,4,-10],[25,-2,18],[30,0,-14],[35,3,6],[25,-4,0],[30,0,12],[25,2,-8]],
  },
  {
    id: 'cactus-canyon', name: 'Cactus Canyon Dust', laps: 3, weather: 'Dust storm',
    hazard: 'sand', deco: 'cactus', shortcut: [0.6, 0.68],
    sky: ['#3a1c00', '#b3541e', '#f2a541'], sun: '#fff3b0', far: '#7a3b12', near: '#4d2408',
    ground: ['#c98a3d', '#b87a32'], road: ['#6b5540', '#62503c'], rumble: ['#f7ead1', '#9c3d1e'],
    lane: '#ffe9a8', fog: '#e0a458', accent: '#ffcf56',
    blurb: 'Sand drifts swallow the apex. The mesa cut saves two seconds.',
    pattern: [[20,0,6],[40,3,-12],[30,-5,20],[25,0,0],[45,2,-18],[30,-3,10],[20,5,0],[35,0,-8],[30,-4,16],[25,2,-6],[40,0,0],[20,-2,8]],
  },
  {
    id: 'frostbite', name: 'Frostbite Aurora', laps: 3, weather: 'Snowfall',
    hazard: 'ice', deco: 'pine', shortcut: [0.3, 0.38],
    sky: ['#04122e', '#0d3b66', '#1d7874'], sun: '#d8f3dc', far: '#123a5c', near: '#0a2740',
    ground: ['#e8f4f8', '#d3e8f2'], road: ['#5a6b7a', '#526374'], rumble: ['#ffffff', '#3a86ff'],
    lane: '#caf0f8', fog: '#a9d6e5', accent: '#80ffdb',
    blurb: 'Aurora overhead, black ice under the wheels. Drift or slide.',
    pattern: [[30,0,0],[35,-2,16],[25,4,-10],[40,0,8],[30,-4,-16],[25,2,0],[45,-3,20],[20,0,-6],[35,5,-12],[30,-2,6],[25,0,0],[30,3,-8]],
  },
  {
    id: 'magma-foundry', name: 'Magma Foundry', laps: 3, weather: 'Ember rain',
    hazard: 'lava', deco: 'chimney', shortcut: [0.72, 0.8],
    sky: ['#160404', '#5c0e0e', '#b23a1d'], sun: '#ff8500', far: '#3d0a0a', near: '#240505',
    ground: ['#2b211f', '#231a18'], road: ['#3d3d42', '#36363c'], rumble: ['#ffd60a', '#d00000'],
    lane: '#ffba08', fog: '#7a2a1a', accent: '#ff8500',
    blurb: 'Lava vents breathe across the straight. Shield up or burn.',
    pattern: [[25,0,-8],[30,4,12],[20,-6,0],[40,2,-16],[25,0,18],[35,-3,-6],[30,5,10],[20,0,0],[40,-4,-14],[30,2,8],[25,-2,-4],[30,0,12]],
  },
  {
    id: 'lotus-lagoon', name: 'Lotus Lagoon Night', laps: 3, weather: 'Fireflies',
    hazard: 'oil', deco: 'lantern', shortcut: [0.18, 0.26],
    sky: ['#03071e', '#14213d', '#1b4332'], sun: '#f1fa8c', far: '#0d2b26', near: '#071a16',
    ground: ['#14532d', '#0f4423'], road: ['#3f4756', '#39414f'], rumble: ['#f1fa8c', '#2a9d8f'],
    lane: '#e9ff70', fog: '#1d4a3a', accent: '#e9ff70',
    blurb: 'Lantern bridges and oil rainbows. The lagoon cut is all boost.',
    pattern: [[35,2,0],[25,-3,10],[40,0,-12],[30,4,16],[20,-2,0],[35,0,-8],[45,-4,14],[25,3,-16],[30,0,6],[35,-5,0],[20,2,-6],[30,0,10]],
  },
  {
    id: 'skyline-skyway', name: 'Skyline Skyway', laps: 3, weather: 'Neon drizzle',
    hazard: 'wind', deco: 'tower', shortcut: [0.5, 0.58],
    sky: ['#0d0221', '#261447', '#451e3e'], sun: '#ff2e88', far: '#1b0f3a', near: '#100826',
    ground: ['#1a1a2e', '#151527'], road: ['#2e2e44', '#29293e'], rumble: ['#00f5d4', '#ff2e88'],
    lane: '#00f5d4', fog: '#3a2a5e', accent: '#00f5d4',
    blurb: 'A rooftop skyway in neon rain. Crosswinds shove you sideways.',
    pattern: [[20,0,14],[35,3,-10],[30,-4,6],[25,0,0],[40,5,-16],[30,-2,18],[25,0,-6],[35,-5,10],[30,2,-12],[25,0,4],[40,-3,0],[20,4,-8]],
  },
];

// Twelve rivals. behaviour drives the AI: line (apex hugger), weaver,
// blocker (mirrors the player), charger (late-race surge), trickster
// (item-happy), steady. stats: top speed, accel, grip, aggression 0..10.
export const RACERS = [
  { name: 'ZARA VOLT',    color: '#ff2e88', helmet: '#ffe45e', behaviour: 'line',     top: 9, accel: 7, grip: 9, aggro: 6, catch: 'The apex is mine.' },
  { name: 'BRUNO BRISK',  color: '#3a86ff', helmet: '#ffffff', behaviour: 'blocker',  top: 8, accel: 8, grip: 8, aggro: 9, catch: 'You shall not pass.' },
  { name: 'MIMI MOSAIC',  color: '#06d6a0', helmet: '#ff2e88', behaviour: 'weaver',   top: 8, accel: 9, grip: 7, aggro: 5, catch: 'Catch the confetti!' },
  { name: 'KOBO KITE',    color: '#ffbe0b', helmet: '#3a86ff', behaviour: 'charger',  top: 10, accel: 6, grip: 6, aggro: 7, catch: 'Last lap, full send.' },
  { name: 'PEPPER PULSE', color: '#ef476f', helmet: '#06d6a0', behaviour: 'trickster', top: 7, accel: 10, grip: 7, aggro: 10, catch: 'Banana? For you.' },
  { name: 'OTTO ORBIT',   color: '#9b5de5', helmet: '#f1fa8c', behaviour: 'steady',   top: 8, accel: 8, grip: 10, aggro: 3, catch: 'Metronome racing.' },
  { name: 'SABLE SPARK',  color: '#22223b', helmet: '#ff8500', behaviour: 'line',     top: 9, accel: 8, grip: 8, aggro: 8, catch: 'Silent, then gone.' },
  { name: 'TITO TORQUE',  color: '#fb5607', helmet: '#ffffff', behaviour: 'charger',  top: 9, accel: 7, grip: 5, aggro: 9, catch: 'Torque talks!' },
  { name: 'LULU LANTERN', color: '#f15bb5', helmet: '#00f5d4', behaviour: 'weaver',   top: 7, accel: 9, grip: 9, aggro: 4, catch: 'Glow and go.' },
  { name: 'FELIX FROST',  color: '#4cc9f0', helmet: '#22223b', behaviour: 'steady',   top: 8, accel: 7, grip: 10, aggro: 4, catch: 'Cool under pressure.' },
  { name: 'GUS GUSTO',    color: '#80b918', helmet: '#ffbe0b', behaviour: 'blocker',  top: 7, accel: 8, grip: 8, aggro: 10, catch: 'Wide kart, wider elbows.' },
  { name: 'NOVA NOCTURNE', color: '#7209b7', helmet: '#80ffdb', behaviour: 'trickster', top: 9, accel: 8, grip: 7, aggro: 8, catch: 'Darkness, delivered.' },
];

export const PLAYER = { name: 'YOU · APRICOT ACE', color: '#ffb703', helmet: '#e63946' };

// Garage: pick a kart, trade top speed against grip and boost.
export const KARTS = [
  { name: 'Apricot Ace',  color: '#ffb703', top: 8, accel: 8, grip: 8, boost: 8, note: 'Balanced all-rounder' },
  { name: 'Comet Dart',   color: '#ff2e88', top: 10, accel: 7, grip: 6, boost: 9, note: 'Top-end rocket' },
  { name: 'Turtle Tank',  color: '#06d6a0', top: 6, accel: 7, grip: 10, boost: 6, note: 'Unshakeable grip' },
  { name: 'Pepper Pod',   color: '#ef476f', top: 7, accel: 10, grip: 7, boost: 8, note: 'Launch monster' },
  { name: 'Midnight Moth', color: '#7209b7', top: 9, accel: 8, grip: 7, boost: 10, note: 'Drift-charge king' },
  { name: 'Lagoon Leaf',  color: '#2a9d8f', top: 8, accel: 9, grip: 9, boost: 7, note: 'Wet-weather wizard' },
];

// Eight items. weight shifts with race position: leaders get defence,
// the back of the pack gets the comeback tools.
export const ITEMS = [
  { id: 'boost',  name: 'Nectar Boost',  icon: '▲', color: '#ff8500', blurb: 'Instant turbo surge' },
  { id: 'triple', name: 'Triple Boost',  icon: '▲▲▲', color: '#ffba08', blurb: 'Three turbo surges' },
  { id: 'comet',  name: 'Comet Shell',   icon: '●', color: '#4cc9f0', blurb: 'Homes to the kart ahead' },
  { id: 'banana', name: 'Banana Peel',   icon: '☾', color: '#ffe45e', blurb: 'Dropped hazard behind you' },
  { id: 'shield', name: 'Bubble Shield', icon: '◎', color: '#80ffdb', blurb: 'Blocks one hit' },
  { id: 'star',   name: 'Aurora Star',   icon: '★', color: '#f1fa8c', blurb: 'Invincible + fast, 6s' },
  { id: 'magnet', name: 'Item Magnet',   icon: '🧲', color: '#f15bb5', blurb: 'Steals a rival item' },
  { id: 'bolt',   name: 'Storm Bolt',    icon: 'ϟ', color: '#e0aaff', blurb: 'Zaps every rival ahead' },
];

export const HAZARDS = {
  puddle: { name: 'Puddle', effect: 'grip loss' },
  sand:   { name: 'Sand drift', effect: 'heavy slowdown' },
  ice:    { name: 'Black ice', effect: 'long slide' },
  lava:   { name: 'Lava vent', effect: 'spin unless shielded' },
  oil:    { name: 'Oil rainbow', effect: 'wild steering' },
  wind:   { name: 'Crosswind', effect: 'sideways shove' },
};

// Championship points for places 1..13.
export const POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 1, 1];

// The commentary desk: 12 templates x 4 race beats = 48 real lines,
// built programmatically so the strip count is honest.
const CALLS = [
  '{r} threads the needle on the inside!',
  '{r} is absolutely flying through the sweepers!',
  'Wheel to wheel — {r} refuses to lift!',
  '{r} finds grip where nobody else dares!',
  'The crowd is on its feet for {r}!',
  '{r} drifts it like the track owes money!',
  'What a move from {r} — textbook karting!',
  '{r} is hunting the leader down, tenth by tenth!',
  'Sparks, smoke, and {r} still holds the line!',
  '{r} takes the shortcut and makes it stick!',
  'That mini-turbo from {r} was perfectly timed!',
  '{r} defends like a champion into the hairpin!',
];
const BEATS = ['LAP 1', 'LAP 2', 'FINAL LAP', 'PHOTO FINISH'];
export const COMMENTARY = [];
for (const beat of BEATS) {
  for (let i = 0; i < CALLS.length; i++) {
    const racer = RACERS[(i + beat.length) % RACERS.length].name;
    COMMENTARY.push(beat + ' · ' + CALLS[i].replace('{r}', racer));
  }
}

export const CENSUS = {
  tracks: TRACKS.length,
  racers: RACERS.length + 1,
  rivals: RACERS.length,
  karts: KARTS.length,
  items: ITEMS.length,
  hazards: Object.keys(HAZARDS).length,
  commentary: COMMENTARY.length,
  weathers: new Set(TRACKS.map((t) => t.weather)).size,
};
