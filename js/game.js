// Rail Rush — Main 3D Endless Runner Loop, Physics, Juice & UI Controller
import { Renderer } from './renderer.js';
import { clamp, damp, lerp, rand } from './math.js';
import {
  createSingleTrackTexture,
  createGraffitiWallTexture,
  createTrainSideTexture,
  createTrainFrontTexture,
  createHazardTexture,
  createRampTexture,
  createShadowTexture,
  createGlowTexture,
} from './textures.js';
import {
  SKINS,
  BOARDS,
  TRAIN_W,
  TRAIN_H,
  RAMP_LEN,
  drawRunner,
  drawInspectorAndDog,
  drawTrain,
  drawBarrier,
  drawCoin,
  drawPowerup,
  drawGantry,
} from './entities.js';
import { World, LANES, LANE_W, JETPACK_Y } from './world.js';
import { sound } from './audio.js';

const GRAVITY = 42;
const JUMP_VEL = 15.2;
const SUPER_JUMP_VEL = 22.8;
const BASE_SPEED = 22;
const MAX_SPEED = 42;

const SAVE_KEY = 'railrush_save_v1';

function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      best: raw.best || 0,
      totalCoins: raw.totalCoins || 0,
      hoverboards: typeof raw.hoverboards === 'number' ? raw.hoverboards : 3,
      ownedSkins: Array.isArray(raw.ownedSkins) ? raw.ownedSkins : ['street'],
      ownedBoards: Array.isArray(raw.ownedBoards) ? raw.ownedBoards : ['classic'],
      skin: raw.skin || 'street',
      board: raw.board || 'classic',
    };
  } catch {
    return {
      best: 0,
      totalCoins: 0,
      hoverboards: 3,
      ownedSkins: ['street'],
      ownedBoards: ['classic'],
      skin: 'street',
      board: 'classic',
    };
  }
}

class RailRushGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.fxCanvas = document.getElementById('fx-canvas');
    this.fxCtx = this.fxCanvas.getContext('2d');

    this.renderer = new Renderer(this.canvas);
    this.registerAllTextures();

    this.world = new World();
    this.save = loadSave();

    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
    this.time = 0;
    this.lastTs = 0;
    this.particles = [];
    this.popups = [];
    this.lastSpaceTime = 0;

    this.resetRunState();
    this.bindUI();
    this.bindControls();
    this.syncHUD();
    this.renderShop();

    requestAnimationFrame((ts) => this.loop(ts));
  }

  persistSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {}
  }

  registerAllTextures() {
    const r = this.renderer;
    r.registerTexture('track', createSingleTrackTexture(), false, true);
    r.registerTexture('wall_0', createGraffitiWallTexture(0), false, false);
    r.registerTexture('wall_1', createGraffitiWallTexture(1), false, false);
    r.registerTexture('wall_2', createGraffitiWallTexture(2), false, false);

    // 4 vibrant Subway Surfers train color schemes
    const trainThemes = [
      ['#0284c7', '#facc15', '#38bdf8'], // Express Cyan/Yellow
      ['#dc2626', '#fef08a', '#fb923c'], // Metro Coral/Gold
      ['#d97706', '#f8fafc', '#1e293b'], // Amber Cargo
      ['#059669', '#a7f3d0', '#facc15'], // Eco Mint/Lime
    ];
    trainThemes.forEach(([b, s, a], i) => {
      r.registerTexture(`trainSide_${i}`, createTrainSideTexture(b, s, a), true, false);
      r.registerTexture(`trainFront_${i}`, createTrainFrontTexture(b, s, false), false, false);
    });
    r.registerTexture('trainFront_express', createTrainFrontTexture('#e11d48', '#facc15', true), false, false);

    r.registerTexture('hazardRed', createHazardTexture('#ef4444', '#ffffff'), false, false);
    r.registerTexture('hazardYellow', createHazardTexture('#facc15', '#0f172a'), false, false);
    r.registerTexture('ramp', createRampTexture(), false, false);
    r.registerTexture('shadow', createShadowTexture(), false, false);
    r.registerTexture('glow', createGlowTexture('255, 255, 255'), false, false);
  }

  getSkin() {
    return SKINS.find((s) => s.id === this.save.skin) || SKINS[0];
  }

  getBoard() {
    return BOARDS.find((b) => b.id === this.save.board) || BOARDS[0];
  }

  resetRunState() {
    this.world.reset();
    this.particles = [];
    this.popups = [];

    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.difficulty = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.milestoneNext = 500;

    this.player = {
      lane: 1,
      prevLane: 1,
      x: 0,
      y: 0,
      z: 0,
      vy: 0,
      shadowY: 0,
      grounded: true,
      coyoteTimer: 0,
      jumpBuffer: 0,
      rollTimer: 0,
      runPhase: 0,
      bank: 0,
      stumbleAnim: 0,
      invulnTimer: 0,
      jetpackTimer: 0,
      magnetTimer: 0,
      sneakersTimer: 0,
      multTimer: 0,
      hoverTimer: 0,
    };

    // Chase inspector starts close behind, drops back cleanly when running smooth!
    this.chase = {
      x: 0,
      y: 0,
      z: 4.8,
      targetZ: 12.8,
      dangerTimer: 0,
    };

    this.cam = {
      x: 0,
      y: 5.5,
      z: 10.6,
      lookY: 2.3,
      fov: 58,
    };
  }

  startGame() {
    sound.unlock();
    this.resetRunState();
    this.state = 'playing';
    this.chase.z = 3.8;
    this.chase.targetZ = 12.8;
    sound.playStumble(); // Fun chase whistle kickoff!
    sound.startMusic();
    this.setOverlays('playing');
    this.syncHUD();
  }

  pauseGame() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.setOverlays('paused');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.lastTs = performance.now();
      this.setOverlays('playing');
    }
  }

  returnToMenu() {
    this.state = 'menu';
    sound.stopMusic();
    this.resetRunState();
    this.setOverlays('menu');
    this.syncHUD();
  }

  setOverlays(mode) {
    document.getElementById('menu-overlay').classList.toggle('hidden', mode !== 'menu');
    document.getElementById('hud').classList.toggle('hidden', mode !== 'playing' && mode !== 'paused');
    document.getElementById('pause-overlay').classList.toggle('hidden', mode !== 'paused');
    document.getElementById('gameover-overlay').classList.toggle('hidden', mode !== 'gameover');
    document.getElementById('shop-overlay').classList.toggle('hidden', mode !== 'shop');
  }

  addPopup(text, color = '#facc15') {
    this.popups.push({
      text,
      color,
      life: 1.0,
      y: 0.36 + rand(-0.04, 0.04),
      x: 0.5 + rand(-0.05, 0.05),
    });
  }

  spawnBurst(x, y, z, color, count = 10, speed = 8, up = 5) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        z,
        vx: rand(-speed, speed),
        vy: rand(1, up + speed * 0.5),
        vz: rand(-speed * 0.5, speed * 0.7),
        s: rand(0.14, 0.32),
        color,
        life: rand(0.32, 0.65),
        maxLife: 0.65,
      });
    }
  }

  // Player actions
  switchLane(dir) {
    if (this.state !== 'playing') return;
    const p = this.player;
    const next = clamp(p.lane + dir, 0, 2);
    if (next !== p.lane) {
      p.prevLane = p.lane;
      p.lane = next;
      sound.playSwitch();
    }
  }

  triggerJump() {
    if (this.state !== 'playing') return;
    const p = this.player;
    if (p.jetpackTimer > 0) return;
    p.jumpBuffer = 0.14;
    // Cancel roll immediately for crisp responsiveness
    p.rollTimer = 0;
  }

  triggerRoll() {
    if (this.state !== 'playing') return;
    const p = this.player;
    if (p.jetpackTimer > 0) return;
    if (!p.grounded) {
      // Classic Subway Surfers fast-fall slam!
      p.vy = -34;
      sound.playFastFall();
    } else {
      sound.playRoll();
    }
    p.rollTimer = 0.64;
  }

  activateHoverboard() {
    if (this.state !== 'playing') return;
    const p = this.player;
    if (p.hoverTimer > 0 || p.jetpackTimer > 0) return;
    if (this.save.hoverboards <= 0) {
      this.addPopup('NO BOARDS!', '#f87171');
      return;
    }
    this.save.hoverboards--;
    this.persistSave();
    p.hoverTimer = 30;
    sound.playHoverActivate();
    this.spawnBurst(p.x, p.y + 0.5, p.z, '#38bdf8', 18, 9, 6);
    this.addPopup('HOVERBOARD!', '#38bdf8');
    this.syncHUD();
  }

  bindUI() {
    document.getElementById('btn-play').addEventListener('click', () => this.startGame());
    document.getElementById('btn-retry').addEventListener('click', () => this.startGame());
    document.getElementById('btn-menu').addEventListener('click', () => this.returnToMenu());
    document.getElementById('btn-resume').addEventListener('click', () => this.pauseGame());
    document.getElementById('btn-pause-menu').addEventListener('click', () => this.returnToMenu());
    document.getElementById('btn-pause').addEventListener('click', () => this.pauseGame());
    document.getElementById('btn-board').addEventListener('click', () => this.activateHoverboard());

    const muteBtn = document.getElementById('btn-mute');
    const menuMute = document.getElementById('btn-menu-mute');
    const updateMuteIcons = () => {
      const icon = sound.muted ? '🔇' : '🔊';
      muteBtn.textContent = icon;
      menuMute.textContent = icon;
    };
    updateMuteIcons();
    const toggleMute = () => {
      sound.unlock();
      sound.toggleMute();
      updateMuteIcons();
    };
    muteBtn.addEventListener('click', toggleMute);
    menuMute.addEventListener('click', toggleMute);

    document.getElementById('btn-shop').addEventListener('click', () => {
      sound.unlock();
      this.renderShop();
      this.setOverlays('shop');
    });
    document.getElementById('btn-shop-close').addEventListener('click', () => {
      this.setOverlays(this.state === 'menu' ? 'menu' : 'gameover');
      this.syncHUD();
    });
    document.getElementById('btn-buy-board').addEventListener('click', () => {
      const price = 50;
      if (this.save.totalCoins < price) return;
      this.save.totalCoins -= price;
      this.save.hoverboards++;
      sound.playBuy();
      this.persistSave();
      this.renderShop();
      this.syncHUD();
    });
  }

  renderShop() {
    document.getElementById('shop-coins').textContent = this.save.totalCoins;
    document.getElementById('shop-board-count').textContent = this.save.hoverboards;
    document.getElementById('btn-buy-board').disabled = this.save.totalCoins < 50;

    const skinGrid = document.getElementById('shop-skins');
    skinGrid.innerHTML = '';
    SKINS.forEach((skin) => {
      const owned = this.save.ownedSkins.includes(skin.id);
      const selected = this.save.skin === skin.id;
      const card = document.createElement('button');
      card.className = `shop-card ${selected ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="swatch" style="background: linear-gradient(135deg, ${skin.jacket} 50%, ${skin.cap} 50%)"></div>
        <div class="card-name">${skin.name}</div>
        <div class="card-price">${selected ? 'EQUIPPED' : owned ? 'SELECT' : `🪙 ${skin.price}`}</div>
      `;
      card.addEventListener('click', () => {
        sound.unlock();
        if (owned) {
          this.save.skin = skin.id;
          sound.playSwitch();
        } else if (this.save.totalCoins >= skin.price) {
          this.save.totalCoins -= skin.price;
          this.save.ownedSkins.push(skin.id);
          this.save.skin = skin.id;
          sound.playBuy();
        }
        this.persistSave();
        this.renderShop();
        this.syncHUD();
      });
      skinGrid.appendChild(card);
    });

    const boardGrid = document.getElementById('shop-boards');
    boardGrid.innerHTML = '';
    BOARDS.forEach((board) => {
      const owned = this.save.ownedBoards.includes(board.id);
      const selected = this.save.board === board.id;
      const card = document.createElement('button');
      card.className = `shop-card ${selected ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="swatch board-swatch" style="background: linear-gradient(90deg, ${board.deck}, ${board.trim})"></div>
        <div class="card-name">${board.name}</div>
        <div class="card-price">${selected ? 'EQUIPPED' : owned ? 'SELECT' : `🪙 ${board.price}`}</div>
      `;
      card.addEventListener('click', () => {
        sound.unlock();
        if (owned) {
          this.save.board = board.id;
          sound.playSwitch();
        } else if (this.save.totalCoins >= board.price) {
          this.save.totalCoins -= board.price;
          this.save.ownedBoards.push(board.id);
          this.save.board = board.id;
          sound.playBuy();
        }
        this.persistSave();
        this.renderShop();
        this.syncHUD();
      });
      boardGrid.appendChild(card);
    });
  }

  bindControls() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      sound.unlock();
      if (e.code === 'KeyM') {
        sound.toggleMute();
        document.getElementById('btn-mute').textContent = sound.muted ? '🔇' : '🔊';
        document.getElementById('btn-menu-mute').textContent = sound.muted ? '🔇' : '🔊';
        return;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.state === 'playing' || this.state === 'paused') this.pauseGame();
        return;
      }
      if (this.state === 'menu' && (e.code === 'Space' || e.code === 'Enter')) {
        this.startGame();
        return;
      }
      if (this.state === 'gameover' && (e.code === 'Space' || e.code === 'Enter')) {
        this.startGame();
        return;
      }
      if (this.state !== 'playing') return;
      if (e.repeat) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.switchLane(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.switchLane(1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') this.triggerJump();
      else if (e.code === 'Space') {
        const now = performance.now();
        if (now - this.lastSpaceTime < 280) {
          this.activateHoverboard();
        }
        this.lastSpaceTime = now;
        this.triggerJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.triggerRoll();
      else if (e.code === 'KeyH' || e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.activateHoverboard();
      }
    });

    // Responsive touch / mouse swipe controls
    let startX = 0, startY = 0, active = false, lastTap = 0;
    const onDown = (x, y) => {
      sound.unlock();
      startX = x; startY = y; active = true;
    };
    const onMove = (x, y) => {
      if (!active || this.state !== 'playing') return;
      const dx = x - startX;
      const dy = y - startY;
      if (Math.hypot(dx, dy) < 28) return;
      active = false;
      if (Math.abs(dx) > Math.abs(dy)) this.switchLane(dx > 0 ? 1 : -1);
      else if (dy < 0) this.triggerJump();
      else this.triggerRoll();
    };
    const onUp = () => {
      if (active && this.state === 'playing') {
        const now = performance.now();
        if (now - lastTap < 280) this.activateHoverboard();
        lastTap = now;
      }
      active = false;
    };

    this.canvas.addEventListener('pointerdown', (e) => onDown(e.clientX, e.clientY));
    window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
    window.addEventListener('pointerup', onUp);
  }

  // Computes exact ground height directly under (px, py) from ramps and train roofs
  computeGroundY(px, py) {
    let gY = 0;
    for (const tr of this.world.trains) {
      if (Math.abs(px - tr.x) > TRAIN_W * 0.5 + 0.34) continue;
      const front = tr.z + tr.len * 0.5;
      const back = tr.z - tr.len * 0.5;

      // Smooth climbable ramp slope!
      if (tr.hasRamp) {
        const rampLow = front + RAMP_LEN;
        if (0 <= rampLow && 0 >= front - 0.15) {
          const t = clamp((rampLow - 0) / RAMP_LEN, 0, 1);
          const rampY = t * TRAIN_H;
          if (py >= rampY - 0.85) gY = Math.max(gY, rampY);
        }
      }

      // Roof surface
      if (0 <= front + 0.35 && 0 >= back - 0.35) {
        if (py >= TRAIN_H - 0.85) {
          gY = Math.max(gY, TRAIN_H);
        }
      }
    }
    return gY;
  }

  handleFatalHit(reason, offender = null) {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    // Hoverboard crash save!
    if (p.hoverTimer > 0) {
      p.hoverTimer = 0;
      p.invulnTimer = 2.0;
      this.hitstop = 0.08;
      this.shake = 1.0;
      this.flashAlpha = 0.65;
      this.flashColor = '#38bdf8';
      sound.playHoverBreak();
      this.spawnBurst(p.x, p.y + 0.8, p.z, '#38bdf8', 28, 12, 8);
      this.spawnBurst(p.x, p.y + 0.8, p.z, '#facc15', 16, 10, 6);
      this.addPopup('SAVED!', '#38bdf8');
      if (offender === 'barrier') {
        // Clear nearby barriers ahead for safe exit
        this.world.barriers = this.world.barriers.filter((b) => Math.abs(b.z) > 10);
      } else {
        // Pop cleanly clear of nearby oncoming/parked train
        this.world.trains = this.world.trains.filter((tr) => {
          const front = tr.z + tr.len * 0.5;
          const back = tr.z - tr.len * 0.5;
          return !(Math.abs(p.x - tr.x) < TRAIN_W * 0.6 && front > -16 && back < 6);
        });
      }
      return;
    }

    // Actual Game Over!
    this.state = 'gameover';
    this.shake = 1.25;
    this.flashAlpha = 0.72;
    this.flashColor = '#ef4444';
    this.chase.x = p.x;
    this.chase.y = p.y;
    this.chase.z = 1.5;
    sound.playCrash();
    sound.stopMusic();
    this.spawnBurst(p.x, p.y + 0.9, p.z, '#facc15', 22, 11, 8);
    this.spawnBurst(p.x, p.y + 0.9, p.z, '#ef4444', 18, 9, 7);

    const finalScore = Math.floor(this.score);
    const isNewBest = finalScore > this.save.best;
    if (isNewBest) this.save.best = finalScore;
    this.save.totalCoins += this.runCoins;
    this.persistSave();

    document.getElementById('go-score').textContent = finalScore.toLocaleString();
    document.getElementById('go-best').textContent = this.save.best.toLocaleString();
    document.getElementById('go-coins').textContent = this.runCoins.toLocaleString();
    document.getElementById('go-dist').textContent = `${Math.floor(this.distance)}m`;
    document.getElementById('go-newbest').classList.toggle('hidden', !isNewBest);
    document.getElementById('go-reason').textContent = reason;
    this.setOverlays('gameover');
    this.syncHUD();
  }

  handleStumble(backLane) {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    // Second stumble while Inspector is right on your heels -> caught!
    if (this.chase.dangerTimer > 0) {
      this.handleFatalHit('CAUGHT BY INSPECTOR!');
      return;
    }

    p.lane = backLane;
    p.prevLane = backLane;
    p.stumbleAnim = 0.6;
    p.invulnTimer = 0.45;
    this.shake = 0.55;
    this.chase.dangerTimer = 8.5;
    this.chase.z = 2.6;
    this.chase.targetZ = 3.2;
    sound.playStumble();
    this.spawnBurst(p.x, p.y + 1.0, p.z, '#fde047', 12, 7, 4);
    this.addPopup('WHOA!', '#fb923c');
  }

  attractAI(dt) {
    // Smooth showcase runner dodging barriers & jumping trains on the live start screen
    const p = this.player;
    const lookAhead = 14;
    const danger = [false, false, false];
    for (const tr of this.world.trains) {
      if (tr.z - tr.len * 0.5 < 2 && tr.z + tr.len * 0.5 > -lookAhead - 6) {
        const idx = LANES.findIndex((lx) => Math.abs(lx - tr.x) < 0.8);
        if (idx >= 0 && !tr.hasRamp) danger[idx] = true;
      }
    }
    for (const b of this.world.barriers) {
      if (b.z > -lookAhead && b.z < 2) {
        const idx = LANES.findIndex((lx) => Math.abs(lx - b.x) < 0.8);
        if (idx >= 0) {
          if (b.kind === 'low' && p.lane === idx && p.grounded && b.z > -6) p.jumpBuffer = 0.12;
          else if (b.kind === 'high' && p.lane === idx && b.z > -6 && p.rollTimer <= 0) p.rollTimer = 0.55;
          else danger[idx] = true;
        }
      }
    }
    if (danger[p.lane]) {
      const safe = [0, 1, 2].filter((i) => !danger[i]);
      if (safe.length > 0) p.lane = safe[Math.floor(Math.random() * safe.length)];
    }
    this.stepSimulation(dt, true);
  }

  stepSimulation(dt, isAttract = false) {
    const p = this.player;

    // Progressive speed curve!
    this.difficulty = clamp(this.distance / 1400, 0, 1);
    const targetSpeed = isAttract ? 22 : lerp(BASE_SPEED, MAX_SPEED, this.difficulty) + (p.jetpackTimer > 0 ? 7 : 0);
    this.speed = damp(this.speed, targetSpeed, 2.2, dt);

    if (!isAttract) {
      const mult = p.multTimer > 0 ? 2 : 1;
      const stepDist = this.speed * dt * 0.42;
      this.distance += stepDist;
      this.score += stepDist * 2.5 * mult;

      if (this.distance >= this.milestoneNext) {
        this.addPopup(`${this.milestoneNext}m!`, '#22c55e');
        sound.playPowerup();
        this.milestoneNext += 500;
      }
    }

    // Timers
    p.rollTimer = Math.max(0, p.rollTimer - dt);
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    p.stumbleAnim = Math.max(0, p.stumbleAnim - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.magnetTimer = Math.max(0, p.magnetTimer - dt);
    p.sneakersTimer = Math.max(0, p.sneakersTimer - dt);
    p.multTimer = Math.max(0, p.multTimer - dt);
    p.hoverTimer = Math.max(0, p.hoverTimer - dt);

    const wasJet = p.jetpackTimer > 0;
    p.jetpackTimer = Math.max(0, p.jetpackTimer - dt);
    if (wasJet && p.jetpackTimer <= 0) {
      // Gentle landing grace when jetpack finishes
      p.invulnTimer = 2.0;
      p.vy = -4;
    }

    // Move world
    this.world.update(dt, this.speed, this.difficulty, p.jetpackTimer > 0);

    // Express train distant horn warning
    if (!isAttract) {
      for (const tr of this.world.trains) {
        if (tr.moving && !tr.hornPlayed && tr.z > -82 && tr.z < -40) {
          tr.hornPlayed = true;
          sound.playHorn();
        }
      }
    }

    // Snappy spring-damped lane switch + subtle banking tilt
    const targetX = LANES[p.lane];
    const prevX = p.x;
    p.x = damp(p.x, targetX, 19, dt);
    const vx = (p.x - prevX) / Math.max(0.001, dt);
    p.bank = damp(p.bank, clamp(vx * 0.08, -1, 1), 16, dt);

    // Vertical physics (Jetpack vs normal jumping/ramps/roofs)
    const groundY = this.computeGroundY(p.x, p.y);
    p.shadowY = groundY;

    if (p.jetpackTimer > 0) {
      p.y = damp(p.y, JETPACK_Y, 6, dt);
      p.vy = 0;
      p.grounded = false;
      // Exhaust sparkle puffs
      if (Math.random() < 0.7) {
        this.particles.push({
          x: p.x + rand(-0.22, 0.22), y: p.y + 0.55, z: p.z + 0.65,
          vx: rand(-0.8, 0.8), vy: rand(-1.5, -0.3), vz: rand(4, 8),
          s: rand(0.16, 0.3), color: Math.random() > 0.4 ? '#fb923c' : '#fef08a',
          life: 0.28, maxLife: 0.28,
        });
      }
    } else {
      const wasGrounded = p.grounded;
      if (p.grounded) p.coyoteTimer = 0.085;
      else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

      if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
        const isSuper = p.sneakersTimer > 0;
        p.vy = isSuper ? SUPER_JUMP_VEL : JUMP_VEL;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        if (!isAttract) sound.playJump(isSuper);
        this.spawnBurst(p.x, p.y + 0.1, p.z, '#e2e8f0', 6, 4, 2);
      }

      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;

      if (p.y <= groundY) {
        if (!wasGrounded && p.vy < -10 && !isAttract) {
          sound.playLand();
          this.spawnBurst(p.x, groundY + 0.08, p.z, '#d6cfc7', 6, 3.5, 1.5);
        }
        p.y = groundY;
        p.vy = 0;
        p.grounded = true;
      } else {
        p.grounded = p.y - groundY < 0.08 && p.vy <= 0;
      }
    }

    // Running stride phase scaled with speed
    p.runPhase += dt * (this.speed * 0.66);

    // Subtle foot dust puffs on ground
    if (p.grounded && p.hoverTimer <= 0 && Math.random() < 0.22) {
      this.particles.push({
        x: p.x + rand(-0.25, 0.25), y: p.y + 0.08, z: p.z + 0.3,
        vx: rand(-0.6, 0.6), vy: rand(0.6, 1.8), vz: rand(3, 6),
        s: rand(0.1, 0.2), color: '#d6ccc2', life: 0.25, maxLife: 0.25,
      });
    }

    // Collisions (skip during attract mode!)
    if (!isAttract) {
      this.checkCollisions(dt);
    } else {
      // Auto collect nearby coins visually in attract mode
      for (const c of this.world.coins) {
        if (Math.abs(c.x - p.x) < 1.2 && Math.abs(c.z) < 1.2 && Math.abs(c.y - (p.y + 0.9)) < 1.6) {
          c.collected = true;
        }
      }
    }

    // Inspector & Dog chase recovery
    if (this.chase.dangerTimer > 0) {
      this.chase.dangerTimer = Math.max(0, this.chase.dangerTimer - dt);
      if (this.chase.dangerTimer <= 0) this.chase.targetZ = 12.8;
    } else {
      this.chase.targetZ = isAttract ? 5.2 : 12.8;
    }
    this.chase.x = damp(this.chase.x, p.x, 7.5, dt);
    this.chase.y = damp(this.chase.y, p.grounded ? p.y : 0, 8, dt);
    this.chase.z = damp(this.chase.z, this.chase.targetZ, 2.2, dt);

    // Particles & popups
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vy -= 14 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    for (const pop of this.popups) {
      pop.life -= dt * 1.1;
      pop.y -= dt * 0.08;
    }
    this.popups = this.popups.filter((pop) => pop.life > 0);

    // Decay screen shake & flash
    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);

    // Dynamic chase camera
    const speedFov = lerp(57, 66, clamp((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1));
    this.cam.fov = damp(this.cam.fov, p.jetpackTimer > 0 ? 68 : speedFov, 4, dt);
    const camTargetX = p.x * 0.62 + (isAttract ? Math.sin(this.time * 0.65) * 1.3 : 0);
    const camTargetY = p.y * 0.68 + (p.jetpackTimer > 0 ? 4.8 : 5.4);
    this.cam.x = damp(this.cam.x, camTargetX, 7.5, dt);
    this.cam.y = damp(this.cam.y, camTargetY, 6.2, dt);
    this.cam.lookY = damp(this.cam.lookY, p.y * 0.6 + 2.1, 7, dt);
  }

  checkCollisions(dt) {
    const p = this.player;
    const pHeight = p.rollTimer > 0 ? 0.78 : 1.78;
    const pTop = p.y + pHeight;

    // 1. Coins (with juicy Magnet pull!)
    for (const c of this.world.coins) {
      if (c.collected) continue;
      const dx = p.x - c.x;
      const dy = p.y + 0.9 - c.y;
      const dz = p.z - c.z;
      const dist = Math.hypot(dx, dy, dz);

      if (p.magnetTimer > 0 && dist < 13.5 && c.z > -16 && c.z < 3) {
        c.x += (dx / (dist || 1)) * 34 * dt;
        c.y += (dy / (dist || 1)) * 34 * dt;
        c.z += (dz / (dist || 1)) * 34 * dt;
      }

      if (Math.abs(p.x - c.x) < 1.05 && Math.abs(c.z) < 1.2 && Math.abs(p.y + 0.9 - c.y) < 1.55) {
        c.collected = true;
        this.runCoins++;
        this.score += p.multTimer > 0 ? 20 : 10;
        sound.playCoin();
        this.spawnBurst(c.x, c.y, c.z, '#facc15', 5, 4.5, 2.8);
      }
    }

    // 2. Power-ups!
    for (const pu of this.world.powerups) {
      if (pu.collected) continue;
      if (Math.abs(p.x - pu.x) < 1.25 && Math.abs(pu.z) < 1.35 && Math.abs(p.y + 0.9 - pu.y) < 1.8) {
        pu.collected = true;
        sound.playPowerup();
        this.spawnBurst(pu.x, pu.y, pu.z, pu.glow, 16, 8, 6);
        if (pu.kind === 'jetpack') {
          p.jetpackTimer = 8.5;
          p.rollTimer = 0;
          this.world.spawnJetpackSkyway(-18, 220);
          this.addPopup('JETPACK!', '#38bdf8');
        } else if (pu.kind === 'magnet') {
          p.magnetTimer = 11;
          this.addPopup('MAGNET!', '#f43f5e');
        } else if (pu.kind === 'sneakers') {
          p.sneakersTimer = 11;
          this.addPopup('SUPER JUMP!', '#22c55e');
        } else if (pu.kind === 'multiplier') {
          p.multTimer = 12;
          this.addPopup('2× SCORE!', '#c084fc');
        } else if (pu.kind === 'hoverboard') {
          this.save.hoverboards++;
          this.persistSave();
          this.addPopup('+1 BOARD!', '#facc15');
        }
      }
    }

    // No obstacle crashes while soaring on Jetpack!
    if (p.jetpackTimer > 0) return;

    // 3. Trains (front crash vs forgiving side-swipe stumble vs near-miss bonus!)
    for (const tr of this.world.trains) {
      const front = tr.z + tr.len * 0.5;
      const back = tr.z - tr.len * 0.5;

      // Near-miss rush bonus when dodging right past an oncoming express train!
      if (tr.moving && !tr.nearMiss && front > -1 && front < 3 && Math.abs(p.x - tr.x) < LANE_W + 0.9 && Math.abs(p.x - tr.x) > 1.5 && p.y < TRAIN_H) {
        tr.nearMiss = true;
        this.score += 50;
        sound.playNearMiss();
        this.addPopup('CLOSE! +50', '#38bdf8');
      }

      const zOverlap = front > -0.58 && back < 0.58;
      if (!zOverlap) continue;

      const dx = Math.abs(p.x - tr.x);
      if (dx < TRAIN_W * 0.5 + 0.28) {
        // Safely riding on top of roof (or climbing off ramp)
        if (p.y >= TRAIN_H - 0.72) continue;

        // If ramping directly onto it
        if (tr.hasRamp && front < 0.6 && p.y >= TRAIN_H - 1.15) continue;

        // Side swipe check vs head-on crash!
        const prevX = LANES[p.prevLane];
        const cameFromSide = Math.abs(prevX - tr.x) > TRAIN_W * 0.55 && dx > TRAIN_W * 0.25 && front > 0.75;
        if (cameFromSide && p.lane !== p.prevLane) {
          this.handleStumble(p.prevLane);
        } else {
          this.handleFatalHit(tr.moving ? 'HIT BY EXPRESS TRAIN!' : 'CRASHED INTO TRAIN!', 'train');
        }
        return;
      }
    }

    // 4. Barriers
    for (const b of this.world.barriers) {
      if (Math.abs(b.z) > 0.68) continue;
      if (Math.abs(p.x - b.x) > 1.25) continue;

      if (b.kind === 'low') {
        if (p.y < 1.15) {
          this.handleFatalHit('TRIPPED ON BARRIER!', 'barrier');
          return;
        }
      } else if (b.kind === 'high') {
        // Big clear gap under y = 1.35 for rolling!
        if (pTop > 1.36 && p.y < 2.9) {
          this.handleFatalHit('BONKED HEAD!', 'barrier');
          return;
        }
      } else {
        // Dual bar: either roll underneath (pTop <= 1.25) OR jump over (p.y >= 1.8)
        if (pTop > 1.25 && p.y < 1.82) {
          this.handleFatalHit('HIT BARRICADE!', 'barrier');
          return;
        }
      }
    }
  }

  renderWorld() {
    const r = this.renderer;
    const shX = this.shake > 0 ? rand(-1, 1) * this.shake * 0.35 : 0;
    const shY = this.shake > 0 ? rand(-1, 1) * this.shake * 0.25 : 0;

    r.beginFrame(
      this.cam.x + shX,
      this.cam.y + shY,
      this.cam.z,
      this.cam.x * 0.55,
      this.cam.lookY,
      -18,
      this.cam.fov
    );

    // Scrolling 3-lane track gravel + wooden ties + gleaming rails (seamless UV scroll!)
    const tileLen = 7.2;
    const uvShift = -(this.world.scrollZ / tileLen);
    for (const lx of LANES) {
      r.draw('plane', lx, 0, -68, LANE_W, 1, 190, '#ffffff', {
        tex: 'track',
        uvX: 1,
        uvY: 190 / tileLen,
        uvOY: uvShift,
      });
    }
    // Slight concrete edge curbs + grass strips outside walls
    for (const side of [-1, 1]) {
      r.draw('box', side * 5.05, 0.14, -68, 2.0, 0.28, 190, '#94a3b8');
      r.draw('plane', side * 19, -0.05, -68, 26, 1, 190, '#6bbf59');
    }

    // Drifting sunlit clouds
    for (const c of this.world.clouds) {
      r.draw('box', c.x, c.y, c.z, c.s * 1.4, c.s * 0.32, c.s * 0.85, '#ffffff', { unlit: true, alpha: 0.92 });
      r.draw('box', c.x - c.s * 0.25, c.y + c.s * 0.18, c.z, c.s * 0.85, c.s * 0.28, c.s * 0.65, '#f0f9ff', { unlit: true, alpha: 0.92 });
    }

    // Scenery: graffiti retaining walls, lamps, trees, colorful urban skyline!
    for (const prop of this.world.props) {
      if (prop.kind === 'wall') {
        r.draw('quad', prop.x, 2.8, prop.z, 16, 5.6, 1, '#ffffff', {
          tex: `wall_${prop.variant}`,
          ry: prop.side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        });
        // Solid concrete wall top cap
        r.draw('box', prop.x + prop.side * 0.45, 5.65, prop.z, 0.9, 0.35, 16, '#cbd5e1');
      } else if (prop.kind === 'lamp') {
        r.draw('cyl', prop.x, 3.8, prop.z, 0.16, 7.6, 0.16, '#334155');
        r.draw('box', prop.x - prop.side * 0.55, 7.55, prop.z, 1.3, 0.16, 0.22, '#334155');
        r.draw('box', prop.x - prop.side * 1.0, 7.38, prop.z, 0.48, 0.18, 0.32, '#fef08a', { unlit: true });
      } else if (prop.kind === 'tree') {
        const s = prop.s;
        r.draw('cyl', prop.x, 2.4 * s, prop.z, 0.55 * s, 4.8 * s, 0.55 * s, '#78350f');
        r.draw('box', prop.x, 5.4 * s, prop.z, 2.6 * s, 2.2 * s, 2.6 * s, '#22c55e');
        r.draw('box', prop.x + 0.5, 6.4 * s, prop.z - 0.3, 1.8 * s, 1.6 * s, 1.8 * s, '#4ade80');
      } else if (prop.kind === 'building') {
        r.draw('box', prop.x, prop.h * 0.5, prop.z, prop.w, prop.h, prop.d, prop.color);
        r.draw('box', prop.x, prop.h + 0.4, prop.z, prop.w + 0.4, 0.8, prop.d + 0.4, prop.roofColor);
        // Simple sunlit window bands facing track
        const wx = prop.x - Math.sign(prop.x) * (prop.w * 0.5 + 0.08);
        for (let wy = 7; wy < prop.h - 2; wy += 3.6) {
          r.draw('box', wx, wy, prop.z, 0.14, 1.5, prop.d * 0.72, prop.windowColor, { emissive: 0.12 });
        }
      }
    }

    // Overhead railway signal gantries
    for (const g of this.world.gantries) drawGantry(r, g.z);

    // Trains, barriers, coins, powerups
    for (const tr of this.world.trains) drawTrain(r, tr, this.time);
    for (const b of this.world.barriers) drawBarrier(r, b);
    for (const c of this.world.coins) drawCoin(r, c, this.time);
    for (const pu of this.world.powerups) drawPowerup(r, pu, this.time);

    // Player & pursuing Inspector + Dog
    drawRunner(r, this.player, this.getSkin(), this.getBoard(), this.time);
    drawInspectorAndDog(r, this.chase.x, this.chase.y, this.chase.z, this.time, this.chase.dangerTimer / 8.5);

    // 3D particles
    for (const pt of this.particles) {
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      r.draw('box', pt.x, pt.y, pt.z, pt.s, pt.s, pt.s, pt.color, {
        unlit: true,
        alpha,
        ry: pt.life * 8,
      });
    }
  }

  renderFXOverlay() {
    const c = this.fxCanvas;
    const ctx = this.fxCtx;
    const w = c.clientWidth || window.innerWidth;
    const h = c.clientHeight || window.innerHeight;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    ctx.clearRect(0, 0, w, h);

    // Kinetic speed lines at high speed or Jetpack flight!
    const speedRatio = clamp((this.speed - 28) / 14, 0, 1);
    const fxIntensity = this.player.jetpackTimer > 0 ? 0.85 : speedRatio * 0.55;
    if (this.state === 'playing' && fxIntensity > 0.05) {
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${fxIntensity * 0.42})`;
      ctx.lineWidth = 2;
      const cx = w * 0.5, cy = h * 0.48;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + this.time * 0.6;
        const r0 = Math.min(w, h) * (0.34 + ((this.time * 5 + i * 0.37) % 0.18));
        const r1 = r0 + 80 + fxIntensity * 90;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
        ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Impact / save flash vignette
    if (this.flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha * 0.38;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Crisp arcade floating popups
    for (const pop of this.popups) {
      ctx.save();
      const alpha = clamp(pop.life * 1.4, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = '900 32px Impact, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0f172a';
      ctx.fillStyle = pop.color;
      const px = pop.x * w;
      const py = pop.y * h;
      ctx.strokeText(pop.text, px, py);
      ctx.fillText(pop.text, px, py);
      ctx.restore();
    }
  }

  syncHUD() {
    document.getElementById('hud-score').textContent = Math.floor(this.score).toLocaleString();
    document.getElementById('hud-coins').textContent = this.runCoins.toLocaleString();
    document.getElementById('hud-mult').textContent = this.player.multTimer > 0 ? '2×' : '1×';
    document.getElementById('hud-mult').classList.toggle('boosted', this.player.multTimer > 0);
    document.getElementById('hud-boards').textContent = this.save.hoverboards;
    document.getElementById('btn-board').classList.toggle('active', this.player.hoverTimer > 0);

    document.getElementById('menu-best').textContent = this.save.best.toLocaleString();
    document.getElementById('menu-coins').textContent = this.save.totalCoins.toLocaleString();

    // Active power-up progress pills
    const barWrap = document.getElementById('powerup-bars');
    const items = [
      { id: 'jetpack', label: '🚀 JET', val: this.player.jetpackTimer, max: 8.5, col: '#38bdf8' },
      { id: 'magnet', label: '🧲 MAG', val: this.player.magnetTimer, max: 11, col: '#f43f5e' },
      { id: 'sneakers', label: '👟 JUMP', val: this.player.sneakersTimer, max: 11, col: '#22c55e' },
      { id: 'mult', label: '⭐ 2×', val: this.player.multTimer, max: 12, col: '#a855f7' },
      { id: 'hover', label: '🛹 BOARD', val: this.player.hoverTimer, max: 30, col: '#facc15' },
    ].filter((it) => it.val > 0);

    barWrap.innerHTML = items.map((it) => {
      const pct = clamp((it.val / it.max) * 100, 0, 100);
      return `<div class="pu-pill">
        <span>${it.label}</span>
        <div class="pu-track"><div class="pu-fill" style="width:${pct}%;background:${it.col}"></div></div>
      </div>`;
    }).join('');
  }

  loop(ts) {
    if (!this.lastTs) this.lastTs = ts;
    const rawDt = Math.min((ts - this.lastTs) / 1000, 0.05);
    this.lastTs = ts;
    this.time += rawDt;

    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
    } else if (this.state === 'playing') {
      this.stepSimulation(rawDt, false);
      this.syncHUD();
    } else if (this.state === 'menu') {
      this.attractAI(rawDt);
    }

    this.renderWorld();
    this.renderFXOverlay();
    requestAnimationFrame((nextTs) => this.loop(nextTs));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    new RailRushGame();
  } catch (err) {
    document.body.innerHTML = `<div style="padding:32px;color:#fff;background:#0f172a;font-family:sans-serif">
      <h2>WebGL initialization failed</h2><p>${err.message}</p></div>`;
  }
});
