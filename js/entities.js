// Stylized 3D character, chaser, train, barrier, power-up, coin, and scenery drawing

export const SKINS = [
  {
    id: 'street',
    name: 'Street Kid',
    price: 0,
    jacket: '#ef4444',
    hood: '#facc15',
    pants: '#1e3a8a',
    shoes: '#f8fafc',
    cap: '#0ea5e9',
    pack: '#10b981',
    skin: '#f5c29b',
    accent: '#ef4444',
  },
  {
    id: 'neon',
    name: 'Cyan Drift',
    price: 150,
    jacket: '#06b6d4',
    hood: '#f43f5e',
    pants: '#0f172a',
    shoes: '#facc15',
    cap: '#f43f5e',
    pack: '#a855f7',
    skin: '#e0a27a',
    accent: '#06b6d4',
  },
  {
    id: 'sunset',
    name: 'Sunset Pro',
    price: 300,
    jacket: '#f97316',
    hood: '#fef08a',
    pants: '#312e81',
    shoes: '#fb7185',
    cap: '#7c3aed',
    pack: '#facc15',
    skin: '#c6865e',
    accent: '#f97316',
  },
  {
    id: 'mint',
    name: 'Mint Dash',
    price: 500,
    jacket: '#10b981',
    hood: '#ffffff',
    pants: '#334155',
    shoes: '#38bdf8',
    cap: '#facc15',
    pack: '#f43f5e',
    skin: '#f7c9a6',
    accent: '#10b981',
  },
];

export const BOARDS = [
  { id: 'classic', name: 'Sky Glider', price: 0, deck: '#0ea5e9', trim: '#facc15', glow: '#38bdf8' },
  { id: 'flame', name: 'Hot Rod', price: 200, deck: '#ef4444', trim: '#fef08a', glow: '#fb923c' },
  { id: 'star', name: 'Hyper Mint', price: 400, deck: '#a855f7', trim: '#22c55e', glow: '#e879f9' },
];

export function drawShadow(r, x, y, z, sx, sz, alpha = 0.55) {
  r.draw('plane', x, y + 0.03, z, sx, 1, sz, '#ffffff', {
    tex: 'shadow',
    unlit: true,
    alpha,
    depthWrite: false,
  });
}

// Draw articulated Subway Surfers-style runner facing -Z (camera sees back/profile)
export function drawRunner(r, p, skin, board, t) {
  const x = p.x;
  const y = p.y;
  const z = p.z;

  // Dynamic ground shadow right underneath the runner on current surface
  const shadowH = Math.max(0, y - p.shadowY);
  const shScale = Math.max(0.42, 1.35 - shadowH * 0.14);
  const shAlpha = Math.max(0.18, 0.65 - shadowH * 0.09);
  drawShadow(r, x, p.shadowY, z, 1.3 * shScale, 1.1 * shScale, shAlpha);

  const isHover = p.hoverTimer > 0;
  const isJet = p.jetpackTimer > 0;
  const isRoll = p.rollTimer > 0;
  const isSuper = p.sneakersTimer > 0;
  const isAir = !p.grounded && !isJet;
  const blink = p.invulnTimer > 0 && Math.floor(t * 22) % 2 === 0;
  const alpha = blink ? 0.45 : 1.0;

  // Hoverboard deck drawn underneath feet
  if (isHover) {
    const hBob = Math.sin(t * 14) * 0.08;
    const hTilt = p.bank * 0.35;
    r.draw('box', x, y + 0.16 + hBob, z, 0.85, 0.1, 2.05, board.deck, {
      rz: hTilt,
      ry: p.bank * 0.28,
      alpha,
    });
    r.draw('box', x, y + 0.22 + hBob, z, 0.56, 0.04, 1.55, board.trim, {
      rz: hTilt,
      ry: p.bank * 0.28,
      emissive: 0.25,
      alpha,
    });
    // Glow jets under board
    r.draw('plane', x, y + 0.06 + hBob, z, 1.1, 1, 2.2, board.glow, {
      tex: 'glow',
      unlit: true,
      alpha: 0.55 * alpha,
      depthWrite: false,
    });
  }

  // Run cycle phase
  const stride = Math.sin(p.runPhase);
  const opp = -stride;
  const bob = isAir || isJet || isHover || isRoll ? 0 : Math.abs(Math.cos(p.runPhase)) * 0.14;

  // Base body vertical offset & lean
  let bodyY = y + bob + (isHover ? 0.24 + Math.sin(t * 14) * 0.08 : 0);
  let bodyLeanX = -0.18;
  let bodyTwistY = 0;
  let bodyRollZ = -p.bank * 0.36;

  if (isJet) {
    bodyLeanX = -0.78;
    bodyY += 0.18 + Math.sin(t * 9) * 0.08;
  } else if (isHover) {
    bodyLeanX = -0.14;
    bodyTwistY = 0.55; // Surfing stance
  } else if (isAir) {
    bodyLeanX = p.vy > 0 ? -0.32 : 0.1;
  } else if (p.stumbleAnim > 0) {
    bodyRollZ += Math.sin(t * 40) * 0.22;
    bodyLeanX = -0.35;
  }

  // Compact tucked roll animation
  if (isRoll) {
    const spin = -t * 18;
    const cy = y + 0.48;
    r.draw('box', x, cy, z, 0.72, 0.68, 0.72, skin.jacket, { rx: spin, rz: bodyRollZ, alpha });
    r.draw('box', x, cy + 0.05, z, 0.56, 0.5, 0.76, skin.pants, { rx: spin + 0.5, rz: bodyRollZ, alpha });
    r.draw('box', x, cy + 0.12, z, 0.44, 0.44, 0.44, skin.cap, { rx: spin, rz: bodyRollZ, alpha });
    return;
  }

  const shoeScale = isSuper ? 1.55 : 1.0;
  const shoeColor = isSuper ? '#22c55e' : skin.shoes;

  // Helper to transform local limb point around runner origin
  const sinT = Math.sin(bodyTwistY), cosT = Math.cos(bodyTwistY);
  const place = (lx, ly, lz) => [
    x + lx * cosT + lz * sinT,
    bodyY + ly,
    z - lx * sinT + lz * cosT,
  ];

  // Legs
  let lLegAng = isJet ? 0.45 : isHover ? -0.18 : isAir ? 0.65 : stride * 0.95;
  let rLegAng = isJet ? 0.35 : isHover ? 0.22 : isAir ? -0.45 : opp * 0.95;
  if (isHover) {
    lLegAng = -0.15;
    rLegAng = 0.22;
  }

  for (const [side, ang] of [[-0.17, lLegAng], [0.17, rLegAng]]) {
    const hip = place(side, 0.76, 0);
    const kneeZ = Math.sin(ang) * 0.36;
    const kneeY = -Math.cos(ang) * 0.36;
    r.draw('box', hip[0], hip[1] + kneeY * 0.5, hip[2] + kneeZ * 0.5, 0.24, 0.42, 0.24, skin.pants, {
      rx: ang,
      ry: bodyTwistY,
      rz: bodyRollZ * 0.5,
      alpha,
    });
    const footZ = hip[2] + kneeZ + Math.sin(ang + 0.25) * 0.3;
    const footY = hip[1] + kneeY - Math.cos(ang + 0.25) * 0.3;
    r.draw('box', hip[0], footY, footZ, 0.25 * shoeScale, 0.16 * shoeScale, 0.4 * shoeScale, shoeColor, {
      rx: ang * 0.5,
      ry: bodyTwistY,
      alpha,
      emissive: isSuper ? 0.25 : 0,
    });
    // Crisp sole accent
    r.draw('box', hip[0], footY - 0.08 * shoeScale, footZ, 0.26 * shoeScale, 0.06 * shoeScale, 0.42 * shoeScale, isSuper ? '#facc15' : '#334155', {
      rx: ang * 0.5,
      ry: bodyTwistY,
      alpha,
    });
  }

  // Torso (hoodie)
  const torso = place(0, 1.08, 0);
  r.draw('box', torso[0], torso[1], torso[2], 0.62, 0.66, 0.38, skin.jacket, {
    rx: bodyLeanX,
    ry: bodyTwistY,
    rz: bodyRollZ,
    alpha,
  });
  // Hoodie collar trim
  const collar = place(0, 1.38, 0.04);
  r.draw('box', collar[0], collar[1], collar[2], 0.52, 0.14, 0.4, skin.hood, {
    rx: bodyLeanX,
    ry: bodyTwistY,
    rz: bodyRollZ,
    alpha,
  });

  // Backpack or Jetpack
  if (isJet) {
    const packOff = place(0, 1.12, 0.32);
    // Twin metal fuel tanks
    for (const tx of [-0.18, 0.18]) {
      const tp = place(tx, 1.14, 0.3);
      r.draw('cyl', tp[0], tp[1], tp[2], 0.22, 0.62, 0.22, '#e2e8f0', { rx: bodyLeanX, alpha });
      r.draw('cyl', tp[0], tp[1] + 0.15, tp[2] - 0.08, 0.24, 0.12, 0.24, '#ef4444', { rx: bodyLeanX, alpha });
      // Animated jet exhaust flame!
      const flick = 0.8 + Math.sin(t * 50 + tx * 10) * 0.25;
      r.draw('cone', tp[0], tp[1] - 0.38 * flick, tp[2] + 0.35 * flick, 0.22, 0.72 * flick, 0.22, '#f97316', {
        rx: bodyLeanX + Math.PI,
        unlit: true,
        alpha: 0.9,
      });
      r.draw('cone', tp[0], tp[1] - 0.3 * flick, tp[2] + 0.28 * flick, 0.13, 0.48 * flick, 0.13, '#fef08a', {
        rx: bodyLeanX + Math.PI,
        unlit: true,
        alpha: 0.95,
      });
    }
    r.draw('box', packOff[0], packOff[1], packOff[2] - 0.06, 0.44, 0.28, 0.16, '#334155', { rx: bodyLeanX, alpha });
  } else {
    const bp = place(0, 1.1, 0.26);
    r.draw('box', bp[0], bp[1], bp[2], 0.44, 0.5, 0.2, skin.pack, {
      rx: bodyLeanX,
      ry: bodyTwistY,
      rz: bodyRollZ,
      alpha,
    });
    r.draw('box', bp[0], bp[1] - 0.1, bp[2] + 0.09, 0.32, 0.2, 0.06, skin.hood, {
      rx: bodyLeanX,
      ry: bodyTwistY,
      rz: bodyRollZ,
      alpha,
    });
  }

  // Arms
  const lArmAng = isJet ? 0.8 : isHover ? -0.3 : isAir ? -0.9 : opp * 0.85;
  const rArmAng = isJet ? 0.8 : isHover ? 0.5 : isAir ? -0.7 : stride * 0.85;
  for (const [side, ang] of [[-0.4, lArmAng], [0.4, rArmAng]]) {
    const sh = place(side, 1.26, 0);
    r.draw('box', sh[0], sh[1] - Math.cos(ang) * 0.2, sh[2] + Math.sin(ang) * 0.2, 0.19, 0.46, 0.19, skin.jacket, {
      rx: ang + bodyLeanX * 0.5,
      ry: bodyTwistY,
      rz: side < 0 ? 0.14 : -0.14,
      alpha,
    });
    // Hand
    r.draw('box', sh[0], sh[1] - Math.cos(ang) * 0.44, sh[2] + Math.sin(ang) * 0.44, 0.16, 0.16, 0.16, skin.skin, {
      alpha,
    });
  }

  // Head + backwards skater cap!
  const head = place(0, 1.68, -0.05);
  r.draw('box', head[0], head[1], head[2], 0.46, 0.46, 0.46, skin.skin, {
    rx: bodyLeanX * 0.45,
    ry: bodyTwistY,
    rz: bodyRollZ,
    alpha,
  });
  // Cap crown
  r.draw('box', head[0], head[1] + 0.16, head[2] + 0.01, 0.49, 0.22, 0.49, skin.cap, {
    rx: bodyLeanX * 0.45,
    ry: bodyTwistY,
    rz: bodyRollZ,
    alpha,
  });
  // Iconic backwards brim facing camera (+Z)
  r.draw('box', head[0], head[1] + 0.08, head[2] + 0.34, 0.44, 0.06, 0.26, skin.cap, {
    rx: bodyLeanX * 0.45,
    ry: bodyTwistY,
    rz: bodyRollZ,
    alpha,
  });
}

// Chasing Security Inspector & Dog right behind the player!
export function drawInspectorAndDog(r, chaseX, chaseY, chaseZ, t, closeAmount) {
  if (chaseZ > 11.5) return; // Off behind camera when safely far away
  const run = Math.sin(t * 17);
  const opp = -run;
  const bob = Math.abs(Math.cos(t * 17)) * 0.12;
  const y = chaseY + bob;

  // Shadow
  drawShadow(r, chaseX, chaseY, chaseZ, 1.45, 1.25, 0.52);

  // Legs (navy trousers)
  r.draw('box', chaseX - 0.18, y + 0.42, chaseZ + run * 0.25, 0.26, 0.68, 0.26, '#1e293b', { rx: run * 0.7 });
  r.draw('box', chaseX + 0.18, y + 0.42, chaseZ + opp * 0.25, 0.26, 0.68, 0.26, '#1e293b', { rx: opp * 0.7 });
  // Chunky uniform torso
  r.draw('box', chaseX, y + 1.08, chaseZ, 0.78, 0.74, 0.48, '#2563eb', { rx: -0.22 });
  // Belt + gold buckle
  r.draw('box', chaseX, y + 0.76, chaseZ, 0.8, 0.11, 0.5, '#0f172a', { rx: -0.22 });
  // Arms (right hand pumping forward!)
  r.draw('box', chaseX - 0.5, y + 1.1, chaseZ + opp * 0.22, 0.22, 0.52, 0.22, '#2563eb', { rx: opp * 0.75 });
  r.draw('box', chaseX + 0.5, y + 1.12, chaseZ - 0.2, 0.22, 0.52, 0.22, '#2563eb', { rx: -1.1 });
  // Head
  r.draw('box', chaseX, y + 1.66, chaseZ - 0.08, 0.48, 0.46, 0.48, '#f0b892');
  // Police peaked cap
  r.draw('box', chaseX, y + 1.92, chaseZ - 0.05, 0.54, 0.2, 0.54, '#1e3a8a');
  r.draw('box', chaseX, y + 1.85, chaseZ - 0.34, 0.48, 0.06, 0.24, '#0f172a');

  // Guard Dog bounding beside him!
  const dx = chaseX + 0.95;
  const dz = chaseZ + 0.25 + Math.sin(t * 9) * 0.18;
  const dbob = Math.abs(Math.sin(t * 21)) * 0.16;
  drawShadow(r, dx, chaseY, dz, 0.72, 1.05, 0.45);
  r.draw('box', dx, chaseY + 0.4 + dbob, dz, 0.36, 0.34, 0.72, '#92400e', { rx: Math.sin(t * 21) * 0.15 });
  r.draw('box', dx, chaseY + 0.62 + dbob, dz - 0.35, 0.3, 0.28, 0.34, '#b45309');
  // Floppy ears
  r.draw('box', dx - 0.18, chaseY + 0.7 + dbob, dz - 0.3, 0.09, 0.2, 0.14, '#78350f');
  r.draw('box', dx + 0.18, chaseY + 0.7 + dbob, dz - 0.3, 0.09, 0.2, 0.14, '#78350f');
  // Red collar
  r.draw('box', dx, chaseY + 0.54 + dbob, dz - 0.22, 0.34, 0.09, 0.14, '#ef4444');
  // Wagging tail
  r.draw('box', dx + Math.sin(t * 32) * 0.1, chaseY + 0.58 + dbob, dz + 0.38, 0.09, 0.24, 0.09, '#78350f', { rx: 0.6 });
  // Paws
  const dr = Math.sin(t * 21) * 0.22;
  r.draw('box', dx - 0.13, chaseY + 0.16 + dbob * 0.5, dz - 0.22 + dr, 0.11, 0.26, 0.11, '#78350f');
  r.draw('box', dx + 0.13, chaseY + 0.16 + dbob * 0.5, dz - 0.22 - dr, 0.11, 0.26, 0.11, '#78350f');
  r.draw('box', dx - 0.13, chaseY + 0.16 + dbob * 0.5, dz + 0.22 - dr, 0.11, 0.26, 0.11, '#78350f');
  r.draw('box', dx + 0.13, chaseY + 0.16 + dbob * 0.5, dz + 0.22 + dr, 0.11, 0.26, 0.11, '#78350f');

  // Subtle warning red flash under feet when super close
  if (closeAmount > 0.6 && Math.floor(t * 10) % 2 === 0) {
    r.draw('plane', chaseX, chaseY + 0.04, chaseZ, 1.9, 1, 1.9, '#ef4444', {
      tex: 'glow', unlit: true, alpha: 0.25, depthWrite: false,
    });
  }
}

export const TRAIN_W = 2.38;
export const TRAIN_H = 3.2;
export const RAMP_LEN = 6.2;

export function drawTrain(r, tr, t) {
  const { x, z, len, variant, hasRamp, moving } = tr;
  const sideTex = `trainSide_${variant}`;
  const frontTex = moving ? 'trainFront_express' : `trainFront_${variant}`;
  const roofColors = ['#64748b', '#94a3b8', '#78716c', '#475569'];
  const roofCol = roofColors[variant % roofColors.length];

  // Ground contact shadow
  r.draw('plane', x, 0.02, z, TRAIN_W + 0.7, 1, len + 1.0, '#0f172a', {
    unlit: true, alpha: 0.36, depthWrite: false,
  });

  // Undercarriage dark chassis & wheels
  r.draw('box', x, 0.3, z, TRAIN_W * 0.88, 0.5, len * 0.94, '#1e293b');

  // Main side body
  const bodyH = TRAIN_H - 0.52;
  const bodyY = 0.42 + bodyH * 0.5;
  r.draw('box', x, bodyY, z, TRAIN_W, bodyH, len, '#ffffff', {
    tex: sideTex,
    uvX: Math.max(1, Math.round(len / 9)),
    uvY: 1,
  });

  // Crisp textured front face facing player (+Z)
  r.draw('quad', x, bodyY, z + len * 0.5 + 0.02, TRAIN_W, bodyH, 1, '#ffffff', {
    tex: frontTex,
    emissive: moving ? 0.12 : 0.03,
  });

  // Curved-feel roof cap + raised center walkway
  r.draw('box', x, TRAIN_H - 0.08, z, TRAIN_W + 0.04, 0.18, len + 0.06, roofCol);
  r.draw('box', x, TRAIN_H + 0.02, z, TRAIN_W * 0.62, 0.06, len * 0.96, '#cbd5e1');

  // AC units along roof for visual richness
  const numAc = Math.max(1, Math.floor(len / 7.5));
  for (let i = 0; i < numAc; i++) {
    const az = z - len * 0.35 + (numAc === 1 ? len * 0.35 : (i / (numAc - 1)) * len * 0.7);
    r.draw('box', x, TRAIN_H + 0.11, az, 1.15, 0.18, 1.4, '#475569');
  }

  // Headlight glow cones on moving express trains!
  if (moving) {
    const pulse = 0.55 + Math.sin(t * 16) * 0.12;
    r.draw('plane', x, 0.9, z + len * 0.5 + 3.2, 3.0, 1, 6.2, '#fef08a', {
      tex: 'glow', unlit: true, alpha: pulse * 0.5, depthWrite: false,
    });
    for (const hx of [-0.76, 0.76]) {
      r.draw('quad', x + hx, 1.05, z + len * 0.5 + 0.12, 0.75, 0.75, 1, '#fef08a', {
        tex: 'glow', unlit: true, alpha: 0.9, depthWrite: false,
      });
    }
  }

  // Climbable wooden/yellow-striped front ramp!
  if (hasRamp) {
    const rampZ = z + len * 0.5 + RAMP_LEN * 0.5;
    r.draw('ramp', x, 0, rampZ, TRAIN_W - 0.04, TRAIN_H, RAMP_LEN, '#ffffff', {
      tex: 'ramp',
    });
  }
}

export function drawBarrier(r, b) {
  const { x, z, kind } = b;
  if (kind === 'low') {
    // Low jump-over red/white hazard sawhorse
    drawShadow(r, x, 0, z, 2.5, 0.9, 0.42);
    // Steel legs
    for (const lx of [-0.95, 0.95]) {
      r.draw('box', x + lx, 0.65, z, 0.15, 1.3, 0.24, '#334155');
      r.draw('box', x + lx, 0.08, z, 0.28, 0.16, 0.68, '#1e293b');
      // Amber beacon cap
      r.draw('box', x + lx, 1.34, z, 0.2, 0.14, 0.22, '#facc15', { emissive: 0.35 });
    }
    // Striped board
    r.draw('box', x, 1.05, z, 2.38, 0.58, 0.22, '#ffffff', { tex: 'hazardRed' });
  } else if (kind === 'high') {
    // High roll-under signboard (big clear space underneath!)
    drawShadow(r, x, 0, z, 2.5, 0.85, 0.38);
    for (const lx of [-1.05, 1.05]) {
      r.draw('box', x + lx, 1.55, z, 0.17, 3.1, 0.22, '#334155');
      r.draw('box', x + lx, 0.09, z, 0.3, 0.18, 0.64, '#1e293b');
    }
    // Overhead yellow/black barrier board hanging from y=1.35 to y=2.95
    r.draw('box', x, 2.18, z, 2.42, 1.26, 0.24, '#ffffff', { tex: 'hazardYellow' });
    r.draw('box', x, 2.86, z, 2.5, 0.14, 0.3, '#0f172a');
    r.draw('box', x, 1.48, z, 2.48, 0.14, 0.28, '#0f172a');
  } else {
    // Dual bar (can either jump cleanly over OR roll cleanly under!)
    drawShadow(r, x, 0, z, 2.5, 0.85, 0.38);
    for (const lx of [-1.04, 1.04]) {
      r.draw('box', x + lx, 1.02, z, 0.17, 2.04, 0.22, '#334155');
    }
    r.draw('box', x, 1.55, z, 2.4, 0.56, 0.24, '#ffffff', { tex: 'hazardRed' });
    r.draw('box', x, 1.9, z, 2.44, 0.12, 0.26, '#facc15', { emissive: 0.25 });
  }
}

export function drawCoin(r, c, t) {
  const spin = t * 4.2 + c.phase;
  const bob = Math.sin(t * 4.8 + c.phase) * 0.12;
  const y = c.y + bob;
  // Coin standing upright rotated around Y
  r.draw('cyl', c.x, y, c.z, 0.68, 0.16, 0.68, '#facc15', {
    rx: Math.PI * 0.5,
    ry: spin,
    emissive: 0.28,
  });
  // Inner bright star gleam disc
  r.draw('cyl', c.x, y, c.z, 0.42, 0.19, 0.42, '#fef08a', {
    rx: Math.PI * 0.5,
    ry: spin,
    emissive: 0.4,
  });
  // Tiny ground shadow if near surface
  if (c.y < 1.8) {
    r.draw('plane', c.x, 0.03, c.z, 0.65, 1, 0.65, '#0f172a', {
      tex: 'shadow', unlit: true, alpha: 0.25, depthWrite: false,
    });
  }
}

export function drawPowerup(r, pu, t) {
  const spin = t * 2.8;
  const bob = Math.sin(t * 4.2) * 0.22;
  const y = pu.y + bob;

  // Halo glow ring
  r.draw('plane', pu.x, pu.y - 0.58, pu.z, 1.85, 1, 1.85, pu.glow, {
    tex: 'glow', unlit: true, alpha: 0.65, depthWrite: false,
  });

  if (pu.kind === 'jetpack') {
    r.draw('cyl', pu.x - 0.2, y, pu.z, 0.34, 0.92, 0.34, '#38bdf8', { ry: spin, emissive: 0.28 });
    r.draw('cyl', pu.x + 0.2, y, pu.z, 0.34, 0.92, 0.34, '#f97316', { ry: spin, emissive: 0.28 });
    r.draw('box', pu.x, y + 0.1, pu.z, 0.72, 0.26, 0.22, '#facc15', { ry: spin, emissive: 0.22 });
  } else if (pu.kind === 'magnet') {
    // Bold red/silver horseshoe magnet
    r.draw('box', pu.x - 0.26, y + 0.06, pu.z, 0.24, 0.7, 0.24, '#ef4444', { ry: spin, emissive: 0.3 });
    r.draw('box', pu.x + 0.26, y + 0.06, pu.z, 0.24, 0.7, 0.24, '#ef4444', { ry: spin, emissive: 0.3 });
    r.draw('box', pu.x, y - 0.24, pu.z, 0.76, 0.24, 0.24, '#ef4444', { ry: spin, emissive: 0.3 });
    r.draw('box', pu.x - 0.26, y + 0.42, pu.z, 0.25, 0.2, 0.25, '#e2e8f0', { ry: spin, emissive: 0.35 });
    r.draw('box', pu.x + 0.26, y + 0.42, pu.z, 0.25, 0.2, 0.25, '#e2e8f0', { ry: spin, emissive: 0.35 });
  } else if (pu.kind === 'sneakers') {
    // Oversized springy super sneakers
    r.draw('box', pu.x, y - 0.1, pu.z, 0.48, 0.38, 0.92, '#22c55e', { ry: spin, emissive: 0.32 });
    r.draw('box', pu.x, y + 0.2, pu.z + 0.18, 0.44, 0.34, 0.46, '#22c55e', { ry: spin, emissive: 0.32 });
    r.draw('box', pu.x, y - 0.3, pu.z, 0.52, 0.14, 0.96, '#facc15', { ry: spin, emissive: 0.4 });
  } else if (pu.kind === 'multiplier') {
    // Floating glowing 2x golden star gem
    r.draw('box', pu.x, y, pu.z, 0.72, 0.72, 0.72, '#a855f7', { rx: spin * 0.7, ry: spin, emissive: 0.38 });
    r.draw('box', pu.x, y, pu.z, 0.94, 0.32, 0.32, '#facc15', { ry: spin, emissive: 0.5 });
    r.draw('box', pu.x, y, pu.z, 0.32, 0.94, 0.32, '#facc15', { ry: spin, emissive: 0.5 });
  } else if (pu.kind === 'hoverboard') {
    r.draw('box', pu.x, y, pu.z, 0.65, 0.12, 1.35, '#0ea5e9', { rx: 0.35, ry: spin, emissive: 0.35 });
    r.draw('box', pu.x, y + 0.08, pu.z, 0.42, 0.06, 0.98, '#facc15', { rx: 0.35, ry: spin, emissive: 0.45 });
  }
}

export function drawGantry(r, z) {
  // Overhead steel railway signal bridge spanning all 3 lanes!
  const span = 12.2;
  r.draw('box', -span * 0.5, 3.6, z, 0.55, 7.2, 0.55, '#475569');
  r.draw('box', span * 0.5, 3.6, z, 0.55, 7.2, 0.55, '#475569');
  r.draw('box', 0, 6.75, z, span + 0.6, 0.85, 0.65, '#334155');
  r.draw('box', 0, 6.75, z + 0.36, span - 0.8, 0.32, 0.08, '#facc15', { emissive: 0.12 });
  // Three signal lamps above tracks
  for (const lx of [-2.7, 0, 2.7]) {
    r.draw('box', lx, 6.1, z + 0.36, 0.42, 0.85, 0.25, '#0f172a');
    r.draw('box', lx, 6.3, z + 0.5, 0.22, 0.22, 0.06, '#22c55e', { unlit: true });
    r.draw('box', lx, 5.95, z + 0.5, 0.22, 0.22, 0.06, '#ef4444', { unlit: true });
  }
}
