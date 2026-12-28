// Procedural canvas texture generators for Subway Surfers crisp stylized look

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createTrackTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Warm sunlit gravel ballast base
  ctx.fillStyle = '#9a8e80';
  ctx.fillRect(0, 0, 512, 512);

  // Textured pebbles
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 1 + Math.random() * 3.5;
    const shade = 115 + Math.floor(Math.random() * 75);
    ctx.fillStyle = `rgb(${shade + 6}, ${shade}, ${shade - 8})`;
    ctx.fillRect(x, y, s, s * 0.8);
  }

  // Soft concrete walkways between tracks
  const drawStrip = (x, w, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, 0, w, 512);
  };
  drawStrip(0, 32, '#817972');
  drawStrip(480, 32, '#817972');

  // Three track lanes evenly spaced in UV [0..1]
  // Track width in world = 10.6 => centers at approx 25%, 50%, 75%
  // Actually let's map each lane individually for razor-sharp rails!
  return c;
}

// Single lane track texture (repeats seamlessly in Z)
export function createSingleTrackTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  // Gravel ballast bed
  ctx.fillStyle = '#8b8075';
  ctx.fillRect(0, 0, 256, 256);

  // Slight raised dark center shading
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#726a62');
  g.addColorStop(0.18, '#a49686');
  g.addColorStop(0.5, '#968879');
  g.addColorStop(0.82, '#a49686');
  g.addColorStop(1, '#726a62');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Pebble grain
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const s = 1 + Math.random() * 3;
    const v = 105 + Math.floor(Math.random() * 80);
    ctx.fillStyle = `rgb(${v + 8},${v},${v - 10})`;
    ctx.fillRect(x, y, s, s);
  }

  // Wooden sleepers / ties (4 per tile)
  for (let i = 0; i < 4; i++) {
    const y = i * 64 + 14;
    // Shadow
    ctx.fillStyle = 'rgba(40,30,22,0.45)';
    ctx.fillRect(28, y + 26, 200, 8);
    // Plank
    ctx.fillStyle = '#6f5038';
    ctx.fillRect(26, y, 204, 26);
    ctx.fillStyle = '#846144';
    ctx.fillRect(26, y, 204, 6);
    ctx.fillStyle = '#5a3f2b';
    ctx.fillRect(26, y + 20, 204, 6);
    // Metal bolts
    ctx.fillStyle = '#3b3c40';
    ctx.fillRect(60, y + 9, 8, 8);
    ctx.fillRect(188, y + 9, 8, 8);
  }

  // Dual steel rails
  const drawRail = (x) => {
    ctx.fillStyle = '#3b3632';
    ctx.fillRect(x - 6, 0, 12, 256);
    ctx.fillStyle = '#737982';
    ctx.fillRect(x - 4, 0, 8, 256);
    ctx.fillStyle = '#dce6f2';
    ctx.fillRect(x - 2, 0, 4, 256);
  };
  drawRail(64);
  drawRail(192);

  // Subtle shoulder curb edges
  ctx.fillStyle = '#c4bab0';
  ctx.fillRect(0, 0, 8, 256);
  ctx.fillRect(248, 0, 8, 256);

  return c;
}

export function createGraffitiWallTexture(variant = 0) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');

  // Warm brick / concrete wall base
  const palettes = [
    { base: '#c97b63', mortar: '#d9b59e', shade: '#aa624e' },
    { base: '#b59d8a', mortar: '#cfc0b3', shade: '#998270' },
    { base: '#798da3', mortar: '#9cadbe', shade: '#607387' },
  ];
  const pal = palettes[variant % palettes.length];
  ctx.fillStyle = pal.mortar;
  ctx.fillRect(0, 0, 512, 256);

  // Bricks
  const bh = 22, bw = 48;
  for (let row = 0; row < 12; row++) {
    const off = (row % 2) * (bw / 2);
    for (let col = -1; col < 12; col++) {
      const tint = Math.random() > 0.5 ? pal.base : pal.shade;
      ctx.fillStyle = tint;
      ctx.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }

  // Sun-washed graffiti art strip
  if (variant === 0) {
    // Bold teal/yellow/pink street mural shapes
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath(); ctx.ellipse(150, 150, 95, 58, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 6; ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.roundRect(110, 108, 220, 72, 22); ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 6; ctx.stroke();

    ctx.fillStyle = '#f43f5e';
    ctx.font = '900 44px Impact, Arial Black, sans-serif';
    ctx.fillText('RUSH!', 145, 160);

    // Paint drips
    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.arc(410, 145, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(390, 165, 10, 48);
    ctx.fillRect(415, 165, 8, 62);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(410, 145, 42, 0, Math.PI * 2); ctx.stroke();
  } else if (variant === 1) {
    // Arch window / poster panel
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.roundRect(40, 42, 160, 145, 18); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.roundRect(52, 54, 136, 120, 12); ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.moveTo(52, 174); ctx.lineTo(130, 54); ctx.lineTo(188, 54); ctx.lineTo(110, 174); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1;

    ctx.fillStyle = '#fb923c';
    ctx.beginPath(); ctx.roundRect(260, 90, 200, 110, 20); ctx.fill();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 38px Impact, Arial Black, sans-serif';
    ctx.fillText('METRO', 298, 158);
  } else {
    // Star spray mural
    ctx.fillStyle = '#a855f7';
    ctx.beginPath(); ctx.roundRect(60, 96, 380, 90, 28); ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 42px Impact, Arial Black, sans-serif';
    ctx.fillText('SURF ★ CITY', 110, 156);
    // Yellow spray bubbles
    ctx.fillStyle = '#fde047';
    for (const [x, y, r] of [[70, 90, 16], [440, 86, 20], [460, 195, 14], [48, 200, 12]]) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3; ctx.stroke();
    }
  }

  // Lower concrete base & top trim cap
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 224, 512, 32);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 18, 512, 10);

  return c;
}

export function createTrainSideTexture(bodyHex, stripeHex, accentHex) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');

  // Metal body
  ctx.fillStyle = bodyHex;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical metal ribbing & lighting gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Crisp racing stripe
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 138, 512, 30);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 168, 512, 10);

  // Lower skirt dark band
  ctx.fillStyle = '#252f3d';
  ctx.fillRect(0, 218, 512, 38);

  // Side windows (4 bays + doors)
  const drawWindow = (x, y, w, h) => {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath(); ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 5); ctx.fill();
    // Gloss reflection streak
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(x + 12, y + h - 5);
    ctx.lineTo(x + 28, y + 5);
    ctx.lineTo(x + 40, y + 5);
    ctx.lineTo(x + 24, y + h - 5);
    ctx.closePath();
    ctx.fill();
  };

  drawWindow(20, 44, 86, 74);
  drawWindow(198, 44, 114, 74);
  drawWindow(404, 44, 86, 74);

  // Sliding doors
  const drawDoor = (x) => {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 34, 72, 184);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 2, 36, 68, 180);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 35, 34, 2, 184);
    drawWindow(x + 8, 50, 22, 62);
    drawWindow(x + 42, 50, 22, 62);
  };
  drawDoor(116);
  drawDoor(324);

  // Small graffiti/number tag
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('07', 22, 204);
  ctx.fillText('EXPRESS', 216, 160);

  return c;
}

export function createTrainFrontTexture(bodyHex, stripeHex, isExpress = false) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  ctx.fillStyle = bodyHex;
  ctx.fillRect(0, 0, 256, 256);

  // Metallic highlight gradient
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.55, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Top LED destination board
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.roundRect(42, 16, 172, 30, 6); ctx.fill();
  ctx.fillStyle = isExpress ? '#facc15' : '#38bdf8';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(isExpress ? 'EXPRESS!' : 'LINE 04', 128, 37);

  // Large front windshield
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.roundRect(22, 58, 212, 82, 14); ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.roundRect(30, 66, 196, 66, 10); ctx.fill();
  // Diagonal sheen
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(48, 132); ctx.lineTo(100, 66); ctx.lineTo(138, 66); ctx.lineTo(86, 132);
  ctx.closePath(); ctx.fill();
  // Center divider
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(124, 62, 8, 74);

  // Front stripe
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 152, 256, 24);

  // Glowing twin headlights
  for (const hx of [46, 210]) {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(hx, 192, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isExpress ? '#fef08a' : '#fffbeb';
    ctx.beginPath(); ctx.arc(hx, 192, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(hx - 3, 189, 7, 0, Math.PI * 2); ctx.fill();
  }

  // Front grille & coupler bumper
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(88, 182, 80, 32);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(92, 186 + i * 7, 72, 3);
  }
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 226, 256, 30);
  // Caution chevrons on bumper
  ctx.fillStyle = '#1e293b';
  for (let x = -20; x < 280; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 256); ctx.lineTo(x + 18, 256); ctx.lineTo(x + 34, 226); ctx.lineTo(x + 16, 226);
    ctx.closePath(); ctx.fill();
  }

  return c;
}

export function createHazardTexture(primary = '#ef4444', secondary = '#ffffff') {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = primary;
  for (let x = -128; x < 384; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 128); ctx.lineTo(x + 24, 128); ctx.lineTo(x + 88, 0); ctx.lineTo(x + 64, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  return c;
}

export function createRampTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 256);
  // Plank lines & bright upward arrows guiding the player!
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#f59e0b' : '#d97706';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, y + 30, 256, 2);
  }
  // White/yellow directional chevrons
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [80, 176]) {
    ctx.beginPath();
    ctx.moveTo(48, cy + 28); ctx.lineTo(128, cy - 22); ctx.lineTo(208, cy + 28);
    ctx.stroke();
  }
  // Dark side rails
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 18, 256);
  ctx.fillRect(238, 0, 18, 256);
  return c;
}

export function createShadowTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

export function createGlowTexture(color = '255, 244, 160') {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, `rgba(255,255,255,0.95)`);
  g.addColorStop(0.3, `rgba(${color},0.55)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}
