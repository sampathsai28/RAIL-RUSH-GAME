// Fair procedural wave & urban scenery generator (guarantees solvable paths!)
import { pick, rand, randInt } from './math.js';
import { TRAIN_H, RAMP_LEN } from './entities.js';

export const LANE_W = 2.75;
export const LANES = [-LANE_W, 0, LANE_W];
export const JETPACK_Y = 7.2;

const BUILDING_COLORS = ['#fef3c7', '#fecdd3', '#bae6fd', '#ddd6fe', '#fed7aa', '#bbf7d0', '#e2e8f0'];
const POWERUP_TYPES = [
  { kind: 'jetpack', glow: '#38bdf8' },
  { kind: 'magnet', glow: '#f43f5e' },
  { kind: 'sneakers', glow: '#22c55e' },
  { kind: 'multiplier', glow: '#a855f7' },
  { kind: 'hoverboard', glow: '#facc15' },
];

export class World {
  constructor() {
    this.reset();
  }

  reset() {
    this.trains = [];
    this.barriers = [];
    this.coins = [];
    this.powerups = [];
    this.gantries = [];
    this.props = [];
    this.clouds = [];
    this.scrollZ = 0;
    this.nextWaveZ = -36;
    this.nextSceneryZ = 18;
    this.nextGantryZ = -48;
    this.lastPowerupWave = 0;
    this.waveCount = 0;
    this.coinId = 1;

    // Seed roadside walls, city skyline buildings, streetlamps, trees
    while (this.nextSceneryZ > -170) {
      this.spawnScenerySlice(this.nextSceneryZ);
      this.nextSceneryZ -= 16;
    }

    // Seed drifting fluffy clouds
    for (let i = 0; i < 16; i++) {
      this.clouds.push({
        x: rand(-55, 55),
        y: rand(22, 38),
        z: rand(-150, -10),
        s: rand(4.5, 11),
        speed: rand(0.8, 2.2),
      });
    }

    // Starting gentle coin welcome strip!
    this.addCoinLine(1, 0.85, -12, -28, 2.8);
    this.spawnGantries();
  }

  addCoinLine(laneIdx, y, zStart, zEnd, step = 2.6) {
    const x = LANES[laneIdx];
    const dir = zEnd < zStart ? -1 : 1;
    for (let z = zStart; dir < 0 ? z >= zEnd : z <= zEnd; z += dir * step) {
      this.coins.push({ id: this.coinId++, x, y, z, phase: z * 0.35, collected: false });
    }
  }

  addCoinArc(laneIdx, zCenter, baseY = 0.85, peakY = 3.1, count = 5, span = 9.0) {
    const x = LANES[laneIdx];
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1)) * 2 - 1; // -1..1
      const z = zCenter + u * (span * 0.5);
      const y = baseY + (1 - u * u) * (peakY - baseY);
      this.coins.push({ id: this.coinId++, x, y, z, phase: i * 0.5, collected: false });
    }
  }

  addCoinRamp(laneIdx, rampFrontZ) {
    const x = LANES[laneIdx];
    const count = 4;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const z = rampFrontZ - t * RAMP_LEN;
      const y = t * TRAIN_H + 0.85;
      this.coins.push({ id: this.coinId++, x, y, z, phase: i * 0.6, collected: false });
    }
  }

  spawnJetpackSkyway(zStart = -24, length = 190) {
    // Three gorgeous winding ribbons of floating sky coins!
    let lane = 1;
    for (let d = 0; d < length; d += 3.0) {
      if (d > 10 && Math.floor(d / 18) !== Math.floor((d - 3.0) / 18)) {
        lane = randInt(0, 2);
      }
      this.coins.push({
        id: this.coinId++,
        x: LANES[lane],
        y: JETPACK_Y + 0.9,
        z: zStart - d,
        phase: d * 0.25,
        collected: false,
      });
    }
  }

  spawnGantries() {
    while (this.nextGantryZ > -160) {
      this.gantries.push({ z: this.nextGantryZ });
      this.nextGantryZ -= rand(34, 48);
    }
  }

  spawnScenerySlice(z) {
    const wallX = 6.2;
    const variant = Math.abs(Math.floor(z / 16)) % 3;

    // Left and right graffiti brick retaining walls
    for (const side of [-1, 1]) {
      this.props.push({
        kind: 'wall',
        x: side * wallX,
        z,
        side,
        variant: (variant + (side > 0 ? 1 : 0)) % 3,
      });

      // Street lamp or tree peeking over the retaining wall
      if (Math.random() < 0.72) {
        this.props.push({
          kind: 'lamp',
          x: side * (wallX - 0.5),
          z: z + rand(-3, 3),
          side,
        });
      }
      if (Math.random() < 0.65) {
        this.props.push({
          kind: 'tree',
          x: side * (wallX + 2.5 + rand(0, 1.5)),
          z: z + rand(-5, 5),
          s: rand(1.1, 1.75),
        });
      }

      // Colorful urban skyline apartments right beyond the wall!
      const bW = rand(6.5, 11.5);
      const bH = rand(12, 28);
      const bX = side * (wallX + 9.2 + rand(0, 5.5));
      this.props.push({
        kind: 'building',
        x: bX,
        z: z + rand(-2, 2),
        w: bW,
        h: bH,
        d: rand(9, 14),
        color: pick(BUILDING_COLORS),
        roofColor: pick(['#64748b', '#94a3b8', '#475569']),
        windowColor: pick(['#38bdf8', '#7dd3fc', '#bae6fd']),
      });
    }
  }

  spawnWave(zBase, difficulty) {
    this.waveCount++;
    const safeLane = randInt(0, 2);

    // Pick a fun fair pattern!
    const patterns = this.waveCount < 3
      ? ['slalom', 'rampIntro', 'barriers']
      : ['slalom', 'trainCanyon', 'expressAlley', 'barriers', 'roofHop', 'dualExpress', 'mixed'];
    const pat = pick(patterns);
    let len = 32;

    if (pat === 'slalom') {
      const a = pick([0, 1, 2]);
      const b = (a + 1) % 3;
      const c = (a + 2) % 3;
      this.barriers.push({ x: LANES[a], z: zBase, kind: 'low' });
      this.addCoinArc(a, zBase);
      this.barriers.push({ x: LANES[b], z: zBase - 12, kind: pick(['high', 'dual']) });
      this.addCoinLine(c, 0.85, zBase + 2, zBase - 18, 2.8);
      this.barriers.push({ x: LANES[c], z: zBase - 24, kind: 'low' });
      len = 34;
    } else if (pat === 'rampIntro' || pat === 'trainCanyon') {
      const rampLane = randInt(0, 2);
      const tLen = rand(18, 24);
      const tz = zBase - RAMP_LEN - tLen * 0.5;
      // Ramped parked train
      this.trains.push({
        x: LANES[rampLane], z: tz, len: tLen, variant: randInt(0, 3),
        hasRamp: true, moving: false, speed: 0, hornPlayed: false, nearMiss: false,
      });
      this.addCoinRamp(rampLane, tz + tLen * 0.5 + RAMP_LEN);
      this.addCoinLine(rampLane, TRAIN_H + 0.9, tz + tLen * 0.4, tz - tLen * 0.42, 2.6);

      // Block another lane with a parked train (always leaving 1 open street lane!)
      const otherLanes = [0, 1, 2].filter((i) => i !== rampLane);
      const blockLane = pick(otherLanes);
      const openLane = otherLanes.find((i) => i !== blockLane);
      const tLen2 = rand(16, 26);
      this.trains.push({
        x: LANES[blockLane], z: zBase - tLen2 * 0.5 - 4, len: tLen2, variant: randInt(0, 3),
        hasRamp: false, moving: false, speed: 0, hornPlayed: false, nearMiss: false,
      });
      this.barriers.push({ x: LANES[openLane], z: zBase - 12, kind: pick(['high', 'low']) });
      if (Math.random() < 0.7) this.addCoinLine(openLane, 0.85, zBase, zBase - 22, 3.0);
      len = tLen + RAMP_LEN + 14;
    } else if (pat === 'expressAlley') {
      // One oncoming moving express train with horn + clear side lanes!
      const expLane = randInt(0, 2);
      const tLen = 19;
      this.trains.push({
        x: LANES[expLane], z: zBase - 42, len: tLen, variant: 1,
        hasRamp: false, moving: true, speed: 12 + difficulty * 11, hornPlayed: false, nearMiss: false,
      });
      const side = (expLane + 1) % 3;
      const side2 = (expLane + 2) % 3;
      this.barriers.push({ x: LANES[side], z: zBase - 6, kind: 'low' });
      this.addCoinLine(side2, 0.85, zBase + 2, zBase - 24, 2.7);
      this.addCoinArc(side, zBase - 6);
      len = 36;
    } else if (pat === 'dualExpress') {
      // Two oncoming express trains staggered slightly, 1 completely clear lane with coins!
      const clearLane = safeLane;
      const busy = [0, 1, 2].filter((i) => i !== clearLane);
      this.trains.push({
        x: LANES[busy[0]], z: zBase - 34, len: 18, variant: 1,
        hasRamp: false, moving: true, speed: 11 + difficulty * 10, hornPlayed: false, nearMiss: false,
      });
      this.trains.push({
        x: LANES[busy[1]], z: zBase - 62, len: 18, variant: 0,
        hasRamp: false, moving: true, speed: 13 + difficulty * 10, hornPlayed: false, nearMiss: false,
      });
      this.addCoinLine(clearLane, 0.85, zBase, zBase - 28, 2.8);
      len = 40;
    } else if (pat === 'roofHop') {
      // Parallel ramped train + adjacent tall train to jump sideways between roofs!
      const first = randInt(0, 1);
      const second = first + 1;
      const third = first === 0 ? 2 : 0;
      const tLen = 22;
      const tz = zBase - RAMP_LEN - tLen * 0.5;
      this.trains.push({
        x: LANES[first], z: tz, len: tLen, variant: 0,
        hasRamp: true, moving: false, speed: 0, hornPlayed: false, nearMiss: false,
      });
      this.trains.push({
        x: LANES[second], z: tz - 8, len: tLen + 10, variant: 2,
        hasRamp: false, moving: false, speed: 0, hornPlayed: false, nearMiss: false,
      });
      this.addCoinRamp(first, tz + tLen * 0.5 + RAMP_LEN);
      this.addCoinLine(first, TRAIN_H + 0.9, tz + 6, tz - 6, 2.5);
      this.addCoinLine(second, TRAIN_H + 0.9, tz - 4, tz - 19, 2.5);
      // Open escape lane with a quick roll barrier
      this.barriers.push({ x: LANES[third], z: zBase - 14, kind: 'high' });
      len = 44;
    } else if (pat === 'barriers') {
      // Fast rhythmic jump / roll combo!
      const order = [0, 1, 2].sort(() => Math.random() - 0.5);
      this.barriers.push({ x: LANES[order[0]], z: zBase, kind: 'low' });
      this.barriers.push({ x: LANES[order[1]], z: zBase, kind: 'high' });
      this.addCoinArc(order[0], zBase);
      this.addCoinLine(order[2], 0.85, zBase + 3, zBase - 16, 2.6);
      this.barriers.push({ x: LANES[order[2]], z: zBase - 18, kind: 'high' });
      this.barriers.push({ x: LANES[order[0]], z: zBase - 18, kind: 'low' });
      len = 34;
    } else {
      // Mixed: parked train + moving express + jumpable barrier
      const tLen = 19;
      this.trains.push({
        x: LANES[0], z: zBase - tLen * 0.5 - RAMP_LEN, len: tLen, variant: 3,
        hasRamp: true, moving: false, speed: 0, hornPlayed: false, nearMiss: false,
      });
      this.trains.push({
        x: LANES[2], z: zBase - 46, len: 18, variant: 1,
        hasRamp: false, moving: true, speed: 12 + difficulty * 9, hornPlayed: false, nearMiss: false,
      });
      this.barriers.push({ x: LANES[1], z: zBase - 12, kind: 'low' });
      this.addCoinArc(1, zBase - 12);
      this.addCoinRamp(0, zBase);
      this.addCoinLine(0, TRAIN_H + 0.9, zBase - RAMP_LEN - 2, zBase - RAMP_LEN - tLen + 2, 2.6);
      len = 40;
    }

    // Spawn a juicy glowing power-up every 3–5 waves!
    if (this.waveCount - this.lastPowerupWave >= randInt(3, 5)) {
      this.lastPowerupWave = this.waveCount;
      const puType = pick(POWERUP_TYPES);
      const puLane = safeLane;
      this.powerups.push({
        x: LANES[puLane],
        y: 1.45,
        z: zBase - 4,
        kind: puType.kind,
        glow: puType.glow,
        collected: false,
      });
    }

    return len;
  }

  update(dt, speed, difficulty, isJetpack) {
    const dz = speed * dt;
    this.scrollZ += dz;

    // Move scenery
    for (const p of this.props) p.z += dz;
    this.props = this.props.filter((p) => p.z < 26);
    this.nextSceneryZ += dz;
    while (this.nextSceneryZ > -170) {
      this.spawnScenerySlice(this.nextSceneryZ);
      this.nextSceneryZ -= 16;
    }

    // Move gantries
    for (const g of this.gantries) g.z += dz;
    this.gantries = this.gantries.filter((g) => g.z < 22);
    this.nextGantryZ += dz;
    this.spawnGantries();

    // Drift clouds gently
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > 65) c.x = -65;
    }

    // Move trains
    for (const tr of this.trains) {
      tr.z += dz + (tr.moving ? tr.speed * dt : 0);
    }
    this.trains = this.trains.filter((tr) => tr.z - tr.len * 0.5 < 24);

    // Move barriers
    for (const b of this.barriers) b.z += dz;
    this.barriers = this.barriers.filter((b) => b.z < 18);

    // Move coins & powerups
    for (const c of this.coins) c.z += dz;
    this.coins = this.coins.filter((c) => !c.collected && c.z < 16);

    for (const pu of this.powerups) pu.z += dz;
    this.powerups = this.powerups.filter((pu) => !pu.collected && pu.z < 16);

    // Spawn upcoming waves (pause ground clutter slightly when flying skyway)
    this.nextWaveZ += dz;
    if (!isJetpack) {
      while (this.nextWaveZ > -128) {
        const used = this.spawnWave(this.nextWaveZ, difficulty);
        this.nextWaveZ -= used;
      }
    } else if (this.nextWaveZ > -95) {
      this.nextWaveZ -= 26;
    }
  }
}
