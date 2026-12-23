// engine.js — race simulation: segment track building, player kart
// physics (drift + mini-turbo), twelve AI rivals with distinct behaviour,
// items, projectiles, dropped hazards, laps, positions, championship.

import { TRACKS, RACERS, KARTS, ITEMS, POINTS, COMMENTARY } from './content.js';

export const SEG_LEN = 200;
export const RUMBLE = 3;
export const ROAD_W = 2000;
export const CAM_H = 1150;
export const CAM_DEPTH = 0.84;
export const DRAW_DIST = 110;
export const PLAYER_Z = CAM_H * CAM_DEPTH;

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (x1, w1, x2, w2, p = 1) => {
  const h1 = (w1 * p) / 2, h2 = (w2 * p) / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};

// Build one track's segment loop from its pattern rows. Roadside sprites,
// item-box rows, hazard patches and the boost shortcut are placed from a
// seeded rng so every run of a track is the same circuit.
export function buildTrack(trackIdx) {
  const track = TRACKS[trackIdx];
  const rng = makeRng(1234 + trackIdx * 777);
  const segments = [];
  let y = 0;
  const addSeg = (curve, dy) => {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { y, z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y: y + dy, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], boxes: [], hazardX: null, shortcut: false, fog: 0, looped: false, clip: 0,
    });
    y += dy;
  };
  for (const [len, curve, hill] of track.pattern) {
    const startY = y;
    const endY = y + hill * SEG_LEN * 0.06;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const ease = t * t * (3 - 2 * t);
      const dy = (startY + (endY - startY) * ease - y) + (endY - startY) / len * 0.0;
      const before = y;
      addSeg(curve * Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5), 0);
      segments[segments.length - 1].p2.world.y = startY + (endY - startY) * ((i + 1) / len) ** 1.0;
      segments[segments.length - 1].p1.world.y = before === startY && i === 0 ? startY
        : startY + (endY - startY) * (i / len);
      y = segments[segments.length - 1].p2.world.y;
    }
    y = endY;
  }
  // Close the loop vertically so the start/finish seam is smooth.
  const total = segments.length;
  const drift = segments[total - 1].p2.world.y - segments[0].p1.world.y;
  segments.forEach((s, i) => {
    const f = i / total;
    s.p1.world.y -= drift * f;
    s.p2.world.y -= drift * ((i + 1) / total);
  });
  segments[total - 1].p2.world.y = segments[0].p1.world.y;

  const [sc0, sc1] = track.shortcut;
  for (let i = 0; i < total; i++) {
    const s = segments[i];
    const f = i / total;
    s.shortcut = f >= sc0 && f <= sc1;
    if (i % 2 === 0) {
      const side = i % 4 === 0 ? -1 : 1;
      s.sprites.push({ kind: track.deco, offset: side * (2.7 + rng() * 3.0), scale: 0.62 + rng() * 0.62, seed: rng() });
      if (rng() < 0.4) s.sprites.push({ kind: track.deco, offset: -side * (3.0 + rng() * 3.4), scale: 0.55 + rng() * 0.55, seed: rng() });
    }
    if (i % 11 === 0) s.sprites.push({ kind: 'sign', offset: (i % 22 === 0 ? -1.85 : 1.85), scale: 1, seed: rng() });
    if (s.shortcut && i % 3 === 0) s.sprites.push({ kind: 'boostpad', offset: 1.45, scale: 1, seed: rng() });
    // Item-box rows: three floating cubes across the road.
    if (i > 12 && i % 42 === 0) s.boxes = [-0.55, 0, 0.55];
    // Hazard patches on the racing line, never on the start straight.
    if (i > 20 && i % 37 === 13 && !s.shortcut) s.hazardX = (rng() * 1.2 - 0.6);
  }
  // Start gantry + grid markers.
  segments[2].sprites.push({ kind: 'gantry', offset: 0, scale: 1, seed: 0 });
  return { track, segments, length: total * SEG_LEN, total };
}

export function findSegment(built, z) {
  const n = built.total;
  return built.segments[Math.floor(z / SEG_LEN) % n];
}

export function createRace(trackIdx, kartIdx, seed = 42) {
  const built = buildTrack(trackIdx);
  const kart = KARTS[kartIdx];
  const rng = makeRng(seed + trackIdx * 131);
  const racers = RACERS.map((r, i) => ({
    ...r, isPlayer: false, dist: -(i + 1) * 900 - (i % 2) * 350,
    x: (i % 2 === 0 ? -0.45 : 0.45), speed: 0, spin: 0, shield: 0, star: 0,
    item: null, itemTimer: 4 + rng() * 8, finished: false, finishTime: 0,
    wobble: rng() * Math.PI * 2, place: i + 2,
  }));
  const player = {
    name: 'YOU · APRICOT ACE', color: kart.color, helmet: '#e63946', isPlayer: true,
    dist: 0, x: 0, speed: 0, spin: 0, shield: 0, star: 0, item: null, itemCount: 0,
    finished: false, finishTime: 0, place: 1,
  };
  return {
    built, trackIdx, kartIdx, kart, rng,
    racers, player, all: [player, ...racers],
    position: 0, playerX: 0, speed: 0,
    maxSpeed: 4300 + kart.top * 170,
    lap: 1, lapTime: 0, raceTime: 0, bestLap: 0, lastLap: 0,
    countdown: 3.2, state: 'countdown',
    drift: 0, driftDir: 0, driftCharge: 0, boostTime: 0, boostPower: 0,
    offroad: false, hazardTime: 0, hazardKind: null, windPush: 0,
    projectiles: [], bananas: [], particles: [], events: [],
    tickerIdx: Math.floor(rng() * COMMENTARY.length), tickerT: 0,
    message: '', messageT: 0, shake: 0, place: 13, prevPlace: 13,
    totalLaps: built.track.laps, results: null,
  };
}

function say(race, text) {
  race.message = text;
  race.messageT = 2.6;
  race.events.push(text);
  if (race.events.length > 40) race.events.shift();
}

function grantItem(race) {
  const p = race.player;
  const place = race.place, total = race.all.length;
  const back = (place - 1) / (total - 1); // 0 leading, 1 last
  const table = [
    ['banana', 3 - back * 2], ['shield', 3 - back * 1.5], ['boost', 2 + back * 2],
    ['comet', 1 + back * 3], ['triple', back * 2.5], ['star', Math.max(0, back - 0.45) * 4],
    ['magnet', 1 + back], ['bolt', Math.max(0, back - 0.6) * 3],
  ];
  let sum = 0; for (const [, w] of table) sum += Math.max(0.05, w);
  let roll = race.rng() * sum, pick = 'boost';
  for (const [id, w] of table) { roll -= Math.max(0.05, w); if (roll <= 0) { pick = id; break; } }
  p.item = pick;
  p.itemCount = pick === 'triple' ? 3 : 1;
  const def = ITEMS.find((i) => i.id === pick);
  say(race, 'ITEM: ' + def.name.toUpperCase());
  return pick;
}

export function useItem(race) {
  const p = race.player;
  if (!p.item || race.state !== 'racing') return null;
  const id = p.item;
  if (id === 'boost' || id === 'triple') {
    race.boostTime = Math.max(race.boostTime, 1.6);
    race.boostPower = 1;
    say(race, 'NECTAR BOOST!');
  } else if (id === 'comet') {
    race.projectiles.push({ dist: p.dist + 600, x: p.x, speed: race.speed + 3300, owner: 'player', life: 6 });
    say(race, 'COMET AWAY!');
  } else if (id === 'banana') {
    race.bananas.push({ dist: p.dist - 500, x: p.x, owner: 'player' });
    say(race, 'PEEL DROPPED!');
  } else if (id === 'shield') {
    p.shield = 12; say(race, 'BUBBLE SHIELD UP!');
  } else if (id === 'star') {
    p.star = 6; race.boostTime = Math.max(race.boostTime, 6); race.boostPower = 0.75;
    say(race, 'AURORA STAR!');
  } else if (id === 'magnet') {
    const donor = race.racers.find((r) => r.item && r.dist > p.dist);
    if (donor) { p.item = donor.item; p.itemCount = 1; donor.item = null; say(race, 'STOLE ' + p.item.toUpperCase() + '!'); return id; }
    race.boostTime = Math.max(race.boostTime, 1.2); race.boostPower = 0.8;
    say(race, 'MAGNET PULLS YOU FORWARD!');
  } else if (id === 'bolt') {
    let hit = 0;
    for (const r of race.racers) {
      if (r.dist > p.dist && r.dist - p.dist < race.built.length * 0.6 && r.shield <= 0) {
        r.spin = Math.max(r.spin, 1.4); hit++;
      }
    }
    say(race, 'STORM BOLT HITS ' + hit + ' RIVALS!');
  }
  if (id === 'triple' && p.itemCount > 1) p.itemCount--;
  else { p.item = null; p.itemCount = 0; }
  return id;
}

function hitRacer(race, r, cause) {
  if (r.star > 0) return false;
  if (r.shield > 0) { r.shield = 0; if (r.isPlayer) say(race, 'SHIELD BLOCKED IT!'); return false; }
  r.spin = Math.max(r.spin, 1.5);
  if (r.isPlayer) { race.shake = 0.7; say(race, cause + ' — YOU SPIN!'); }
  else if (Math.abs(r.dist - race.player.dist) < race.built.length * 0.25) {
    say(race, r.name + ' SPINS OUT!');
  }
  return true;
}

function updateAI(race, r, dt) {
  const built = race.built;
  const seg = findSegment(built, ((r.dist % built.length) + built.length) % built.length);
  const curve = seg.curve;
  r.wobble += dt * (0.7 + r.aggro * 0.06);
  // Target lane by behaviour.
  let targetX = clamp(-curve * 0.09, -0.62, 0.62);
  if (r.behaviour === 'weaver') targetX = Math.sin(r.wobble) * 0.68;
  if (r.behaviour === 'blocker' && Math.abs(r.dist - race.player.dist) < 9000) {
    targetX = clamp(race.playerX, -0.7, 0.7);
  }
  if (r.behaviour === 'trickster') targetX = Math.sin(r.wobble * 1.7) * 0.5;
  if (seg.shortcut && r.grip >= 8) targetX = 0.72; // smart rivals take the cut
  r.x += clamp(targetX - r.x, -dt * (0.55 + r.grip * 0.05), dt * (0.55 + r.grip * 0.05));
  r.x = clamp(r.x, -0.92, 0.92);

  let top = 3980 + r.top * 195;
  // Rubber-banding keeps the pack honest but beatable.
  const gap = r.dist - race.player.dist;
  if (gap > built.length * 0.35) top *= 0.94;
  if (gap < -built.length * 0.35) top *= 1.045;
  if (r.behaviour === 'charger' && race.lap >= race.totalLaps) top *= 1.05;
  top *= 1 - Math.min(0.32, Math.abs(curve) * 0.035 * (11 - r.grip) * 0.28);
  if (seg.shortcut && r.x > 0.45) top *= 1.09;
  if (r.star > 0) top *= 1.16;
  if (r.spin > 0) { r.spin -= dt; top = 420; }
  const accel = 720 + r.accel * 115;
  r.speed += clamp(top - r.speed, -2600 * dt, accel * dt);
  r.dist += r.speed * dt;
  if (r.shield > 0) r.shield -= dt;
  if (r.star > 0) r.star -= dt;

  // Items: rivals pick up boxes by passing rows, then use them.
  if (!r.item && seg.boxes.length && race.rng() < dt * 0.5) {
    r.item = ['boost', 'banana', 'comet', 'shield'][Math.floor(race.rng() * 4)];
    r.itemTimer = 2 + race.rng() * (10 - r.aggro);
  }
  if (r.item) {
    r.itemTimer -= dt;
    if (r.itemTimer <= 0) {
      if (r.item === 'banana') race.bananas.push({ dist: r.dist - 500, x: r.x, owner: r.name });
      else if (r.item === 'comet') race.projectiles.push({ dist: r.dist + 600, x: r.x, speed: r.speed + 3100, owner: r.name, life: 6 });
      else if (r.item === 'shield') r.shield = 10;
      else r.star = Math.max(r.star, 1.4);
      r.item = null;
    }
  }
  const totalDist = race.totalLaps * built.length;
  if (!r.finished && r.dist >= totalDist) {
    r.finished = true; r.finishTime = race.raceTime;
  }
}

export function updateRace(race, input, dt) {
  const built = race.built;
  const p = race.player;
  race.tickerT += dt;
  if (race.tickerT > 5) { race.tickerT = 0; race.tickerIdx = (race.tickerIdx + 1) % COMMENTARY.length; }
  if (race.messageT > 0) race.messageT -= dt;
  if (race.shake > 0) race.shake -= dt;

  if (race.state === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.state = 'racing'; say(race, 'GO! GO! GO!'); }
    return race;
  }
  if (race.state !== 'racing') return race;
  race.raceTime += dt;
  race.lapTime += dt;

  const playerSeg = findSegment(built, (race.position + PLAYER_Z) % built.length);
  const speedPct = race.speed / race.maxSpeed;
  const startPos = race.position;

  // --- steering + drift ---
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const gripFactor = 0.72 + race.kart.grip * 0.045;
  const wantDrift = input.drift && steer !== 0 && speedPct > 0.42 && p.spin <= 0;
  if (wantDrift && race.drift === 0) { race.drift = 1; race.driftDir = steer; }
  if (!input.drift || speedPct < 0.3) {
    if (race.drift === 1 && race.driftCharge > 0.45) {
      race.boostTime = Math.max(race.boostTime, 0.7 + race.driftCharge * (0.5 + race.kart.boost * 0.07));
      race.boostPower = 0.9;
      say(race, race.driftCharge > 1.4 ? 'ULTRA MINI-TURBO!' : 'MINI-TURBO!');
    }
    race.drift = 0; race.driftCharge = 0;
  }
  if (race.drift === 1) {
    race.driftCharge += dt * (0.75 + race.kart.boost * 0.05);
    race.playerX += race.driftDir * dt * 1.55 * speedPct;
    if (steer !== 0 && steer !== race.driftDir) race.playerX += steer * dt * 0.8;
    spawnSmoke(race);
  } else {
    race.playerX += steer * dt * 2.05 * Math.max(0.25, speedPct) * gripFactor;
  }
  // Centrifugal push + hazard steering effects.
  race.playerX -= playerSeg.curve * speedPct * dt * 0.34;
  if (race.hazardTime > 0) {
    race.hazardTime -= dt;
    if (race.hazardKind === 'oil' || race.hazardKind === 'ice') {
      race.playerX += Math.sin(race.raceTime * 7) * dt * 0.85;
    }
    if (race.hazardKind === 'wind') race.playerX += race.windPush * dt;
  }
  race.playerX = clamp(race.playerX, -2.35, 2.35);

  // --- speed ---
  let top = race.maxSpeed;
  race.offroad = Math.abs(race.playerX) > 1.02;
  const onShortcut = playerSeg.shortcut && race.playerX > 0.55 && race.playerX < 1.9;
  if (onShortcut) top *= 1.12;
  else if (race.offroad) top = Math.min(top, 1650);
  if (race.boostTime > 0) { race.boostTime -= dt; top = race.maxSpeed * (1.22 + race.boostPower * 0.16); }
  if (p.star > 0) { p.star -= dt; top = Math.max(top, race.maxSpeed * 1.2); }
  if (p.shield > 0) p.shield -= dt;
  if (p.spin > 0) { p.spin -= dt; top = 380; race.drift = 0; race.driftCharge = 0; }
  const accel = 950 + race.kart.accel * 145;
  if (input.up) race.speed += accel * dt;
  else if (input.down) race.speed -= 3100 * dt;
  else race.speed -= 460 * dt;
  if (race.speed > top) race.speed -= Math.min(race.speed - top, 1900 * dt);
  race.speed = clamp(race.speed, 0, race.maxSpeed * 1.45);
  if (race.boostTime > 0) spawnFlames(race);

  p.dist += race.speed * dt;
  race.position = ((p.dist % built.length) + built.length) % built.length;
  p.x = race.playerX;
  p.speed = race.speed;

  // --- lap crossing (distances stay absolute so places never wrap) ---
  const lapNow = Math.floor(p.dist / built.length) + 1;
  if (lapNow > race.lap) {
    race.lastLap = race.lapTime;
    if (!race.bestLap || race.lapTime < race.bestLap) race.bestLap = race.lapTime;
    race.lapTime = 0;
    race.lap = lapNow;
    if (race.lap > race.totalLaps) { finishRace(race); return race; }
    say(race, race.lap === race.totalLaps ? 'FINAL LAP!' : 'LAP ' + race.lap + '!');
  }
  void startPos;

  // --- item boxes + hazards on the player's segment ---
  if (playerSeg.boxes.length && !p.item) {
    for (const bx of playerSeg.boxes) {
      if (Math.abs(race.playerX - bx) < 0.34) { grantItem(race); break; }
    }
  }
  if (playerSeg.hazardX !== null && Math.abs(race.playerX - playerSeg.hazardX) < 0.4 && race.hazardTime <= 0 && p.star <= 0) {
    const kind = built.track.hazard;
    race.hazardKind = kind;
    if (kind === 'lava') { if (hitRacer(race, p, 'LAVA VENT')) race.hazardTime = 2; }
    else if (kind === 'sand') { race.speed *= 0.55; race.hazardTime = 1.2; say(race, 'SAND DRIFT!'); }
    else if (kind === 'wind') { race.windPush = race.rng() < 0.5 ? -1.1 : 1.1; race.hazardTime = 1.6; say(race, 'CROSSWIND!'); }
    else { race.hazardTime = kind === 'ice' ? 1.8 : 1.2; say(race, kind.toUpperCase() + '!'); }
  }

  // --- rivals, bumps, projectiles, bananas ---
  for (const r of race.racers) updateAI(race, r, dt);
  for (const r of race.racers) {
    const dz = r.dist - p.dist;
    if (Math.abs(dz) < 420 && overlap(race.playerX, 0.62, r.x, 0.62, 0.85)) {
      if (p.star > 0) hitRacer(race, r, 'STAR');
      else if (dz > 0 && race.speed > r.speed) {
        race.speed = Math.min(race.speed, r.speed * 0.92);
        race.playerX += (race.playerX < r.x ? -1 : 1) * dt * 2.2;
        race.shake = Math.max(race.shake, 0.18);
      }
    }
  }
  for (const pr of race.projectiles) {
    pr.dist += pr.speed * dt;
    pr.life -= dt;
    // Comet homes toward the nearest kart ahead of it.
    let best = null, bestDz = 1e9;
    for (const r of race.all) {
      if (pr.owner === 'player' && r.isPlayer) continue;
      if (pr.owner !== 'player' && !r.isPlayer) continue;
      const dz = r.dist - pr.dist;
      if (dz > -200 && dz < bestDz) { bestDz = dz; best = r; }
    }
    if (best) {
      pr.x += clamp(best.x - pr.x, -dt * 2.4, dt * 2.4);
      if (bestDz < 380 && Math.abs(best.x - pr.x) < 0.45) {
        hitRacer(race, best, 'COMET');
        pr.life = 0;
      }
    }
  }
  race.projectiles = race.projectiles.filter((pr) => pr.life > 0);
  for (const b of race.bananas) {
    for (const r of race.all) {
      if (Math.abs(r.dist - b.dist) < 360 && Math.abs(r.x - b.x) < 0.42) {
        if (hitRacer(race, r, 'BANANA')) b.dist = -1e9;
      }
    }
  }
  race.bananas = race.bananas.filter((b) => b.dist > -1e8 && p.dist - b.dist < built.length * 0.5);

  updateParticles(race, dt);
  updatePlaces(race);
  return race;
}

function spawnSmoke(race) {
  for (let i = 0; i < 2; i++) {
    race.particles.push({ kind: 'smoke', x: race.playerX + (race.rng() - 0.5) * 0.5, z: race.position, vx: (race.rng() - 0.5), life: 0.7, size: 0.5 + race.rng() });
  }
}
function spawnFlames(race) {
  race.particles.push({ kind: 'flame', x: race.playerX + (race.rng() - 0.5) * 0.3, z: race.position, vx: 0, life: 0.32, size: 0.7 + race.rng() * 0.8 });
}
function updateParticles(race, dt) {
  for (const pt of race.particles) { pt.life -= dt; pt.x += pt.vx * dt; }
  race.particles = race.particles.filter((pt) => pt.life > 0).slice(-90);
}

export function updatePlaces(race) {
  const sorted = [...race.all].sort((a, b) => b.dist - a.dist);
  sorted.forEach((r, i) => { r.place = i + 1; });
  race.prevPlace = race.place;
  race.place = race.player.place;
  if (race.state === 'racing' && race.place < race.prevPlace && race.place <= 3) {
    say(race, 'P' + race.place + ' — PODIUM ZONE!');
  }
  return sorted;
}

export function finishRace(race) {
  race.state = 'finished';
  race.player.finished = true;
  race.player.finishTime = race.raceTime;
  const sorted = updatePlaces(race);
  race.results = sorted.map((r, i) => ({
    name: r.name, color: r.color, isPlayer: !!r.isPlayer,
    place: i + 1, points: POINTS[i] || 1,
    time: r.finished ? r.finishTime : race.raceTime + (race.player.dist - r.dist) / 9000,
  }));
  say(race, 'FINISH P' + race.place + '!');
  return race.results;
}

// Fast-forward helper for staged screenshots and the playtest: drives the
// player with a simple autopilot (steer to the racing line, use items).
export function autopilotStep(race, dt, opts = {}) {
  const seg = findSegment(race.built, (race.position + PLAYER_Z * 3) % race.built.length);
  const targetX = opts.targetX !== undefined ? opts.targetX : clamp(-seg.curve * 0.08, -0.55, 0.55);
  const input = {
    up: true, down: false,
    left: race.playerX > targetX + 0.06,
    right: race.playerX < targetX - 0.06,
    drift: !!opts.drift && Math.abs(seg.curve) > 1.2,
  };
  if (opts.useItem && race.player.item) useItem(race);
  return updateRace(race, input, dt);
}

export { clamp, overlap, say };
