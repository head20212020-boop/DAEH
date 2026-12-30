/* ==========================================================
   نجم الملاعب 3D — Procedural High-Detail Canvas Textures
   Developer: Hamiti
   ========================================================== */
window.GAME = window.GAME || {};

(function (G) {
  'use strict';

  const jerseyCache = new Map();
  const faceCache = new Map();

  function hexToRgb(hex) {
    const c = (hex || '#ce9469').replace('#', '');
    return {
      r: parseInt(c.substr(0, 2), 16) || 180,
      g: parseInt(c.substr(2, 2), 16) || 130,
      b: parseInt(c.substr(4, 2), 16) || 95
    };
  }

  function shadeHex(hex, amount) {
    const { r, g, b } = hexToRgb(hex);
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    return `rgb(${clamp(r + amount)}, ${clamp(g + amount)}, ${clamp(b + amount)})`;
  }

  function isLightColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    return (r * 0.299 + g * 0.587 + b * 0.114) > 175;
  }

  /* -------- REALISTIC STADIUM PITCH -------- */
  function createPitchTexture(pitchW, pitchL) {
    const cw = 1024;
    const ch = 1536;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#155c32';
    ctx.fillRect(0, 0, cw, ch);

    const padX = Math.round(cw * 0.085);
    const padY = Math.round(ch * 0.075);
    const fw = cw - padX * 2;
    const fl = ch - padY * 2;

    const stripes = 14;
    const sh = fl / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d8348' : '#18723d';
      ctx.fillRect(padX, padY + i * sh, fw, sh + 1);
    }

    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)';
      ctx.fillRect(padX + (fw / 8) * i, padY, fw / 8, fl);
    }

    for (let i = 0; i < 11000; i++) {
      const gx = Math.random() * cw;
      const gy = Math.random() * ch;
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.038)' : 'rgba(0,25,10,0.05)';
      ctx.fillRect(gx, gy, 2, 4);
    }

    [padY + 26, padY + fl - 26].forEach(gy => {
      const grad = ctx.createRadialGradient(cw / 2, gy, 10, cw / 2, gy, 95);
      grad.addColorStop(0, 'rgba(130, 112, 68, 0.25)');
      grad.addColorStop(1, 'rgba(130, 112, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cw / 2, gy, 95, 0, Math.PI * 2);
      ctx.fill();
    });

    const pxPerMeterX = fw / pitchW;
    const pxPerMeterL = fl / pitchL;
    ctx.strokeStyle = 'rgba(248, 252, 249, 0.94)';
    ctx.fillStyle = 'rgba(248, 252, 249, 0.94)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeRect(padX, padY, fw, fl);
    ctx.beginPath(); ctx.moveTo(padX, ch / 2); ctx.lineTo(padX + fw, ch / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cw / 2, ch / 2, 6.5 * pxPerMeterX, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cw / 2, ch / 2, 8, 0, Math.PI * 2); ctx.fill();

    const penW = 24 * pxPerMeterX;
    const penL = 11.5 * pxPerMeterL;
    const sixW = 12.5 * pxPerMeterX;
    const sixL = 4.6 * pxPerMeterL;
    const penSpotDist = 8.4 * pxPerMeterL;
    const arcRad = 5.4 * pxPerMeterX;

    ctx.strokeRect(cw / 2 - penW / 2, padY, penW, penL);
    ctx.strokeRect(cw / 2 - sixW / 2, padY, sixW, sixL);
    ctx.beginPath(); ctx.arc(cw / 2, padY + penSpotDist, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cw / 2, padY + penSpotDist, arcRad, 0.56, Math.PI - 0.56); ctx.stroke();

    ctx.strokeRect(cw / 2 - penW / 2, padY + fl - penL, penW, penL);
    ctx.strokeRect(cw / 2 - sixW / 2, padY + fl - sixL, sixW, sixL);
    ctx.beginPath(); ctx.arc(cw / 2, padY + fl - penSpotDist, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cw / 2, padY + fl - penSpotDist, arcRad, Math.PI + 0.56, Math.PI * 2 - 0.56); ctx.stroke();

    const cr = 18;
    [
      [padX, padY, 0, Math.PI / 2],
      [padX + fw, padY, Math.PI / 2, Math.PI],
      [padX + fw, padY + fl, Math.PI, Math.PI * 1.5],
      [padX, padY + fl, Math.PI * 1.5, Math.PI * 2]
    ].forEach(([cx, cy, a0, a1]) => {
      ctx.beginPath(); ctx.arc(cx, cy, cr, a0, a1); ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    tex.encoding = THREE.sRGBEncoding;
    return { tex, padRatioX: padX / cw, padRatioY: padY / ch };
  }

  /* -------- LIFELIKE ATHLETE FACE TEXTURE -------- */
  // Mapped onto SphereGeometry rotated so u=0.5 faces -Z (front of head!)
  function createFaceTexture(skinHex, eyeColorHex, hairColorHex, beardStyle) {
    const key = `${skinHex}|${eyeColorHex}|${hairColorHex}|${beardStyle}`;
    if (faceCache.has(key)) return faceCache.get(key);

    const w = 512;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Base skin tone
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle facial pore grain + natural tone warmth
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,235,215,0.035)' : 'rgba(60,30,15,0.035)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }

    // Center of face is at x = 256, y = 128
    // Forehead & cheekbone highlights
    const foreheadGrad = ctx.createRadialGradient(256, 88, 6, 256, 88, 65);
    foreheadGrad.addColorStop(0, 'rgba(255, 240, 225, 0.22)');
    foreheadGrad.addColorStop(1, 'rgba(255, 240, 225, 0)');
    ctx.fillStyle = foreheadGrad;
    ctx.fillRect(180, 30, 152, 100);

    // Subtle warm cheek blush
    [212, 300].forEach(cx => {
      const cg = ctx.createRadialGradient(cx, 146, 4, cx, 146, 30);
      cg.addColorStop(0, 'rgba(195, 75, 65, 0.16)');
      cg.addColorStop(1, 'rgba(195, 75, 65, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, 146, 30, 0, Math.PI * 2);
      ctx.fill();
    });

    // Subtle temple / jawline ambient occlusion shading
    const jawShade = ctx.createLinearGradient(0, 165, 0, 256);
    jawShade.addColorStop(0, 'rgba(40,18,8,0)');
    jawShade.addColorStop(1, 'rgba(40,18,8,0.22)');
    ctx.fillStyle = jawShade;
    ctx.fillRect(0, 165, w, 91);

    // Stubble / hair fade shading along jaw and sides
    if (beardStyle === 'stubble' || beardStyle === 'full') {
      const bRgb = hexToRgb(hairColorHex || '#141416');
      const alpha = beardStyle === 'stubble' ? 0.34 : 0.78;
      ctx.fillStyle = `rgba(${bRgb.r},${bRgb.g},${bRgb.b},${alpha})`;
      ctx.beginPath();
      ctx.moveTo(188, 150);
      ctx.quadraticCurveTo(202, 220, 256, 228);
      ctx.quadraticCurveTo(310, 220, 324, 150);
      ctx.lineTo(312, 152);
      ctx.quadraticCurveTo(300, 188, 256, 188);
      ctx.quadraticCurveTo(212, 188, 200, 152);
      ctx.closePath();
      ctx.fill();

      // Beard texture stippling for realism
      ctx.fillStyle = `rgba(${bRgb.r},${bRgb.g},${bRgb.b},${alpha * 0.6})`;
      for (let i = 0; i < 650; i++) {
        const bx = 196 + Math.random() * 120;
        const by = 160 + Math.random() * 64;
        const dx = (bx - 256) / 62;
        if (dx * dx + Math.pow((by - 178) / 48, 2) < 1.0) {
          ctx.fillRect(bx, by, 1.5, 2.5);
        }
      }
      // Goatee mustache blend
      ctx.fillStyle = `rgba(${bRgb.r},${bRgb.g},${bRgb.b},${alpha * 0.85})`;
      ctx.beginPath();
      ctx.ellipse(256, 165, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Back-of-head hairline fade gradient (x near 0 and 512)
    const hairRgb = hexToRgb(hairColorHex || '#141416');
    const fadeGrad = ctx.createLinearGradient(0, 0, 0, 150);
    fadeGrad.addColorStop(0, `rgba(${hairRgb.r},${hairRgb.g},${hairRgb.b},0.65)`);
    fadeGrad.addColorStop(0.55, `rgba(${hairRgb.r},${hairRgb.g},${hairRgb.b},0.18)`);
    fadeGrad.addColorStop(1, `rgba(${hairRgb.r},${hairRgb.g},${hairRgb.b},0)`);
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(0, 0, 168, 150);
    ctx.fillRect(344, 0, 168, 150);

    // Subtle eye socket shadow
    [226, 286].forEach(ex => {
      const sock = ctx.createRadialGradient(ex, 118, 4, ex, 118, 24);
      sock.addColorStop(0, 'rgba(65,30,15,0.28)');
      sock.addColorStop(1, 'rgba(65,30,15,0)');
      ctx.fillStyle = sock;
      ctx.beginPath();
      ctx.arc(ex, 118, 24, 0, Math.PI * 2);
      ctx.fill();
    });

    // Expressive realistic eyes (sclera + iris ring + pupil + glint + lash line)
    [226, 286].forEach(ex => {
      const ey = 120;
      // Almond sclera
      ctx.fillStyle = '#f6f7f9';
      ctx.beginPath();
      ctx.moveTo(ex - 15, ey);
      ctx.quadraticCurveTo(ex, ey - 9.5, ex + 15, ey);
      ctx.quadraticCurveTo(ex, ey + 7.5, ex - 15, ey);
      ctx.closePath();
      ctx.fill();

      // Iris
      ctx.fillStyle = eyeColorHex || '#2c1e16';
      ctx.beginPath();
      ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
      ctx.fill();

      // Dark limbal ring
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Pupil
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.0, 0, Math.PI * 2);
      ctx.fill();

      // Specular catchlight glint
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(ex + 2.2, ey - 2.2, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Upper eyelid lash crease
      ctx.strokeStyle = '#1b1410';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - 15.5, ey + 0.5);
      ctx.quadraticCurveTo(ex, ey - 9.8, ex + 15.5, ey + 0.5);
      ctx.stroke();
    });

    // Sculpted Eyebrows
    ctx.strokeStyle = hairColorHex || '#1b1410';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(208, 106);
    ctx.quadraticCurveTo(226, 98, 244, 103);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(268, 103);
    ctx.quadraticCurveTo(286, 98, 304, 106);
    ctx.stroke();

    // Nose bridge contour shadow & nostrils shading
    ctx.fillStyle = 'rgba(75, 38, 20, 0.16)';
    ctx.beginPath();
    ctx.moveTo(251, 118);
    ctx.lineTo(246, 148);
    ctx.lineTo(256, 152);
    ctx.lineTo(266, 148);
    ctx.lineTo(261, 118);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(55, 22, 12, 0.45)';
    ctx.beginPath();
    ctx.ellipse(250, 149, 3.2, 2, -0.2, 0, Math.PI * 2);
    ctx.ellipse(262, 149, 3.2, 2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Lips (confident athletic neutral slight smile)
    ctx.strokeStyle = shadeHex(skinHex, -52);
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(237, 174);
    ctx.quadraticCurveTo(256, 181, 275, 174);
    ctx.stroke();

    ctx.fillStyle = shadeHex(skinHex, -26);
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(256, 172, 16, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(256, 178, 14, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    faceCache.set(key, tex);
    return tex;
  }

  /* -------- PRO ATHLETIC JERSEY TEXTURE -------- */
  function createJerseyTexture(primary, secondary, pattern, number, icon) {
    const key = `${primary}|${secondary}|${pattern}|${number}|${icon || ''}`;
    if (jerseyCache.has(key)) return jerseyCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 512, 512);

    if (pattern === 'stripes') {
      ctx.fillStyle = secondary;
      for (let x = 28; x < 512; x += 96) {
        ctx.fillRect(x, 0, 42, 512);
      }
    } else if (pattern === 'band') {
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 145, 512, 92);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 138, 512, 5);
      ctx.fillRect(0, 239, 512, 5);
    } else if (pattern === 'sash') {
      ctx.save();
      ctx.fillStyle = secondary;
      ctx.translate(256, 256);
      ctx.rotate(-0.6);
      ctx.fillRect(-400, -48, 800, 96);
      ctx.restore();
    } else if (pattern === 'halves') {
      ctx.fillStyle = secondary;
      ctx.fillRect(256, 0, 256, 512);
    } else {
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 0, 512, 34);
      ctx.fillRect(0, 466, 512, 46);
    }

    // Breathable diagonal sport mesh weave
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < 512; y += 8) {
      ctx.fillRect(0, y, 512, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.045)';
    for (let x = 0; x < 512; x += 12) {
      ctx.fillRect(x, 0, 2, 512);
    }

    // Subtle muscle / drape contour shading
    const shade = ctx.createLinearGradient(0, 0, 512, 0);
    shade.addColorStop(0.0, 'rgba(0,0,0,0.22)');
    shade.addColorStop(0.25, 'rgba(255,255,255,0.06)');
    shade.addColorStop(0.5, 'rgba(0,0,0,0.06)');
    shade.addColorStop(0.75, 'rgba(255,255,255,0.06)');
    shade.addColorStop(1.0, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 512, 512);

    // Side seam ventilation panels
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(118, 120, 20, 392);
    ctx.fillRect(374, 120, 20, 392);

    // Bottom seam trim
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 492, 512, 20);

    // Club crest shield on chest
    ctx.save();
    ctx.translate(216, 148);
    ctx.fillStyle = '#0d1b18';
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(22, -16);
    ctx.lineTo(18, 12);
    ctx.quadraticCurveTo(0, 28, -18, 12);
    ctx.lineTo(-22, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    jerseyCache.set(key, tex);
    return tex;
  }

  /* -------- BACK NAME + NUMBER DECAL -------- */
  function createBackNumberTexture(number, primary, secondary, playerName) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    const isLight = isLightColor(primary);
    const fill = isLight ? '#0f172a' : '#f8fafc';
    const stroke = isLight ? secondary : 'rgba(0,0,0,0.72)';

    if (playerName) {
      const cleanName = String(playerName).toUpperCase().slice(0, 12);
      ctx.font = '800 32px "Cairo", "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = stroke;
      ctx.strokeText(cleanName, 128, 42);
      ctx.fillStyle = fill;
      ctx.fillText(cleanName, 128, 42);
    }

    ctx.font = '900 132px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = stroke;
    ctx.strokeText(String(number), 128, 146);
    ctx.fillStyle = fill;
    ctx.fillText(String(number), 128, 146);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /* -------- PRO MATCH BALL TEXTURE -------- */
  function createBallTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);

    const patches = [
      [64, 64], [192, 64], [320, 64], [448, 64],
      [0, 128], [128, 128], [256, 128], [384, 128], [512, 128],
      [64, 192], [192, 192], [320, 192], [448, 192]
    ];

    patches.forEach(([x, y], i) => {
      ctx.fillStyle = i % 3 === 0 ? '#111827' : i % 3 === 1 ? '#047857' : '#f5b942';
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2 - Math.PI / 2;
        const px = x + Math.cos(ang) * 26;
        const py = y + Math.sin(ang) * 26;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(512, 128);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createNetTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(248, 252, 250, 0.78)';
    ctx.lineWidth = 3.2;
    const step = 16;
    for (let i = 0; i <= 128; i += step) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    return tex;
  }

  /* -------- STADIUM AD BOARDS (WITH HAMITI CREDIT) -------- */
  function createAdBoardTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 1024, 0);
    grad.addColorStop(0, '#043828');
    grad.addColorStop(0.5, '#07523a');
    grad.addColorStop(1, '#0c2330');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 128);

    ctx.fillStyle = '#f5b942';
    ctx.fillRect(0, 0, 1024, 6);
    ctx.fillRect(0, 122, 1024, 6);

    const slogans = ['نجم الملاعب 3D', 'BY HAMITI', 'NAJM CUP 3D', 'تطوير: HAMITI'];
    ctx.font = '900 34px "Cairo", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    slogans.forEach((txt, i) => {
      const cx = (i + 0.5) * 256;
      ctx.fillStyle = i % 2 === 0 ? '#ffd978' : '#ffffff';
      ctx.fillText(txt, cx, 66);
      if (i > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(i * 256 - 2, 24, 4, 80);
      }
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createShadowBlobTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  function createSkyDomeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#071426');
    g.addColorStop(0.32, '#0f2c47');
    g.addColorStop(0.5, '#2b4f6e');
    g.addColorStop(0.62, '#c8804a');
    g.addColorStop(0.68, '#1a4235');
    g.addColorStop(1.0, '#0a2219');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 160; i++) {
      const sx = Math.random() * 512;
      const sy = Math.random() * 185;
      const alpha = 0.2 + Math.random() * 0.65;
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fillRect(sx, sy, 2, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createRingTexture(color) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(64, 64, 50, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(64, 2);
    ctx.lineTo(50, 22);
    ctx.lineTo(78, 22);
    ctx.closePath();
    ctx.fill();

    return new THREE.CanvasTexture(canvas);
  }

  G.textures = {
    createPitchTexture,
    createFaceTexture,
    createJerseyTexture,
    createBackNumberTexture,
    createBallTexture,
    createNetTexture,
    createAdBoardTexture,
    createShadowBlobTexture,
    createSkyDomeTexture,
    createRingTexture
  };
})(window.GAME);
