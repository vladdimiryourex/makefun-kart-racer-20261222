// main.js — NEON NECTAR GP shell: screens (track select + garage, race,
// results, championship), keyboard/mouse input, the game loop, staged
// ?shot=1..4 screenshot states, and a test API for headless playtests.

import { TRACKS, RACERS, KARTS, ITEMS, CENSUS } from './content.js';
import { createRace, updateRace, useItem, autopilotStep, finishRace, updatePlaces } from './engine.js';
import { drawRace, drawSelect, drawResults, W, H } from './render.js';
import { ensureAudio, toggleMute, sfx, engineSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const ui = { screen: 'select', trackIdx: 0, kartIdx: 0, championshipMode: false };
let race = null;
let championship = freshChampionship();
const keys = {};
let lastCount = 4;
let lastPlace = 13;
let lastMessage = '';

function freshChampionship() {
  return {
    round: 0, done: false,
    table: [{ name: 'YOU · APRICOT ACE', color: '#ffb703', isPlayer: true, points: 0 },
      ...RACERS.map((r) => ({ name: r.name, color: r.color, isPlayer: false, points: 0 }))],
  };
}
function applyResultsToChampionship() {
  for (const r of race.results) {
    const row = championship.table.find((t) => t.name === r.name);
    if (row) { row.points += r.points; if (r.isPlayer) row.color = race.kart.color; }
  }
  championship.table.sort((a, b) => b.points - a.points);
  championship.round++;
  championship.done = championship.round >= TRACKS.length;
}

function startRace(trackIdx = ui.trackIdx, kartIdx = ui.kartIdx, seed = 42) {
  ui.trackIdx = trackIdx; ui.kartIdx = kartIdx;
  race = createRace(trackIdx, kartIdx, seed);
  ui.screen = 'race';
  lastCount = 4; lastPlace = 13; lastMessage = '';
  return race;
}

function input() {
  return {
    up: !!(keys.ArrowUp || keys.KeyW),
    down: !!(keys.ArrowDown || keys.KeyS),
    left: !!(keys.ArrowLeft || keys.KeyA),
    right: !!(keys.ArrowRight || keys.KeyD),
    drift: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyK || keys.KeyX),
  };
}

function reactToRaceEvents() {
  if (!race) return;
  if (race.state === 'countdown') {
    const n = Math.ceil(race.countdown);
    if (n !== lastCount && n >= 1 && n <= 3) { sfx.count(false); lastCount = n; }
  }
  if (race.message && race.message !== lastMessage) {
    lastMessage = race.message;
    const m = race.message;
    if (m.startsWith('GO')) sfx.count(true);
    else if (m.startsWith('ITEM')) sfx.item();
    else if (m.includes('BOOST') || m.includes('TURBO')) sfx.boost();
    else if (m.includes('COMET')) sfx.comet();
    else if (m.includes('PEEL')) sfx.banana();
    else if (m.includes('SHIELD')) sfx.shield();
    else if (m.includes('STAR')) sfx.star();
    else if (m.includes('SPIN') || m.includes('LAVA')) sfx.hit();
    else if (m.startsWith('LAP') || m.startsWith('FINAL')) sfx.lap();
    else if (m.startsWith('FINISH')) sfx.finish(race.place === 1);
  }
  lastPlace = race.place;
}

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const time = now / 1000;
  if (ui.screen === 'race' && race) {
    if (!shotMode) updateRace(race, input(), dt);
    reactToRaceEvents();
    engineSound(race.speed / race.maxSpeed, race.state === 'racing');
    drawRace(ctx, race, { time, cover: shotMode === 1, steer: (input().right ? 1 : 0) - (input().left ? 1 : 0) });
    if (race.state === 'finished' && !shotMode) {
      applyResultsToChampionship();
      ui.screen = 'results';
    }
  } else if (ui.screen === 'results' && race) {
    engineSound(0, false);
    drawResults(ctx, race, championship, time);
  } else {
    engineSound(0, false);
    drawSelect(ctx, ui, time);
  }
  requestAnimationFrame(frame);
}

// ---------- input ----------
window.addEventListener('keydown', (e) => {
  ensureAudio();
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (ui.screen === 'select') {
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { ui.trackIdx = (ui.trackIdx + 1) % TRACKS.length; sfx.click(); }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { ui.trackIdx = (ui.trackIdx + TRACKS.length - 1) % TRACKS.length; sfx.click(); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { ui.kartIdx = (ui.kartIdx + 1) % KARTS.length; sfx.click(); }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { ui.kartIdx = (ui.kartIdx + KARTS.length - 1) % KARTS.length; sfx.click(); }
    if (e.code === 'KeyC') { ui.championshipMode = true; championship = freshChampionship(); startRace(0, ui.kartIdx); }
    if (e.code === 'Enter' || e.code === 'Space') { ui.championshipMode = false; championship = freshChampionship(); startRace(); }
  } else if (ui.screen === 'race') {
    if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyL') useItem(race);
    if (e.code === 'Escape') { ui.screen = 'select'; race = null; }
    if (e.code === 'KeyR') startRace();
  } else if (ui.screen === 'results') {
    if (e.code === 'Enter' || e.code === 'Space') {
      if (championship.done) { championship = freshChampionship(); ui.screen = 'select'; }
      else startRace(ui.championshipMode ? championship.round % TRACKS.length : ui.trackIdx, ui.kartIdx);
    }
    if (e.code === 'Escape') ui.screen = 'select';
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('click', (e) => {
  ensureAudio();
  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * W;
  const my = ((e.clientY - rect.top) / rect.height) * H;
  if (ui.screen === 'select') {
    TRACKS.forEach((t, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const x = 44 + col * 404, y = 132 + row * 196;
      if (mx >= x && mx <= x + 384 && my >= y && my <= y + 178) {
        if (ui.trackIdx === i) { ui.championshipMode = false; championship = freshChampionship(); startRace(); }
        else ui.trackIdx = i;
      }
    });
    if (my > 532 && my < 660) ui.kartIdx = (ui.kartIdx + 1) % KARTS.length;
  } else if (ui.screen === 'race') {
    useItem(race);
  } else if (ui.screen === 'results') {
    if (championship.done) { championship = freshChampionship(); ui.screen = 'select'; }
    else startRace(ui.championshipMode ? championship.round % TRACKS.length : ui.trackIdx, ui.kartIdx);
  }
});

// ---------- staged screenshot states (?shot=1..4, real game states) ----------
const params = new URLSearchParams(location.search);
const shotMode = Number(params.get('shot') || 0);

function stageShot(n) {
  if (n === 1) {
    // Cover: mid-race pack on Nectar Bay, lap 2, item in hand, boost lit.
    startRace(0, 0, 7);
    race.countdown = 0; race.state = 'racing';
    for (let i = 0; i < 60 * 17; i++) autopilotStep(race, 1 / 60, { useItem: i % 420 === 419 });
    // Gather the pack around the player for a readable grid battle.
    race.racers.forEach((r, i) => {
      r.dist = race.player.dist + [2600, 1750, 1050, -650, -1500, 3600, -2600, 4800, -3900, 6200, -5400, 7900][i];
      r.x = [-0.45, 0.4, -0.12, -0.62, 0.58, 0.08, -0.3, 0.5, 0.22, -0.52, -0.08, 0.34][i];
      r.speed = race.speed; r.spin = 0;
    });
    updatePlaces(race);
    race.player.shield = 0; race.player.star = 0; race.player.spin = 0;
    race.player.item = 'comet'; race.player.itemCount = 1;
    race.boostTime = 1.4; race.boostPower = 1;
    race.message = ''; race.messageT = 0;
    // keep the staged state frozen for the capture
    race.state = 'racing';
  } else if (n === 2) {
    // Action: aurora star + drift smoke + comet + banana on Frostbite.
    startRace(2, 4, 11);
    race.countdown = 0; race.state = 'racing';
    for (let i = 0; i < 60 * 13; i++) autopilotStep(race, 1 / 60, {});
    race.racers.forEach((r, i) => {
      r.dist = race.player.dist + [2100, 1250, 3300, -800, 4700, -2100, -1500, -3600, 6100, -5200, 7800, -7000][i];
      r.x = [0.32, -0.42, 0.56, -0.58, 0.1, 0.46, -0.66, 0.6, -0.35, 0.2, -0.6, 0.4][i];
      r.speed = race.speed; r.spin = 0;
    });
    updatePlaces(race);
    race.player.star = 5; race.boostTime = 3; race.boostPower = 0.9;
    race.drift = 1; race.driftDir = 1; race.driftCharge = 1.5;
    race.playerX = 0.18;
    race.projectiles.push({ dist: race.player.dist + 2550, x: -0.08, speed: race.speed + 3300, owner: 'player', life: 5 });
    race.bananas.push({ dist: race.player.dist + 1750, x: -0.38, owner: 'PEPPER PULSE' });
    race.bananas.push({ dist: race.player.dist + 5200, x: 0.5, owner: 'GUS GUSTO' });
    race.player.item = 'triple'; race.player.itemCount = 3;
    race.message = 'ULTRA MINI-TURBO!'; race.messageT = 3;
  } else if (n === 3) {
    ui.screen = 'select'; ui.trackIdx = 5; ui.kartIdx = 1;
  } else if (n === 4) {
    // Results: a won Magma Foundry race inside a live championship.
    ui.championshipMode = true;
    championship = freshChampionship();
    startRace(3, 0, 5);
    race.countdown = 0; race.state = 'racing';
    for (let i = 0; i < 60 * 21; i++) autopilotStep(race, 1 / 60, { useItem: i % 360 === 359 });
    race.racers.forEach((r, i) => { r.dist = race.player.dist - (i + 1) * 2600 - (i % 3) * 700; });
    race.lap = race.totalLaps;
    race.bestLap = 13.84; race.raceTime = 43.6;
    finishRace(race);
    // seed two earlier rounds so the table tells a story
    championship.round = 2;
    championship.table.forEach((row, i) => { row.points = [27, 24, 21, 18, 15, 13, 11, 9, 7, 5, 4, 3, 2][i] || 1; });
    applyResultsToChampionship();
    ui.screen = 'results';
  }
}
if (shotMode >= 1 && shotMode <= 4) stageShot(shotMode);

// ---------- test API (headless playtest + census) ----------
window.__game = {
  census: CENSUS,
  tracks: TRACKS.map((t) => t.name),
  racers: RACERS.map((r) => r.name),
  items: ITEMS.map((i) => i.name),
  karts: KARTS.map((k) => k.name),
  get race() { return race; },
  get ui() { return ui; },
  get championship() { return championship; },
  start: (t = 0, k = 0) => startRace(t, k),
  step: (seconds, opts = {}) => {
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps; i++) autopilotStep(race, 1 / 60, opts);
    return race;
  },
  drive: (seconds, inputOverride = {}) => {
    const steps = Math.round(seconds * 60);
    const inp = { up: true, down: false, left: false, right: false, drift: false, ...inputOverride };
    for (let i = 0; i < steps; i++) updateRace(race, inp, 1 / 60);
    return race;
  },
  useItem: () => useItem(race),
  giveItem: (id) => { race.player.item = id; race.player.itemCount = id === 'triple' ? 3 : 1; },
  summary: () => ({
    screen: ui.screen, state: race && race.state, lap: race && race.lap,
    place: race && race.place, speed: race && Math.round(race.speed),
    dist: race && Math.round(race.player.dist), item: race && race.player.item,
    driftCharge: race && Number(race.driftCharge.toFixed(2)),
    boostTime: race && Number(race.boostTime.toFixed(2)),
    results: race && race.results && race.results.slice(0, 3).map((r) => r.name),
  }),
};

requestAnimationFrame(frame);
