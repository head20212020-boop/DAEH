/* ==========================================================
   نجم الملاعب 3D — 3D Stadium & Realistic Athlete Models
   Developer: Hamiti
   ========================================================== */
window.GAME = window.GAME || {};

(function (G) {
  'use strict';

  const PITCH_W = 46;
  const PITCH_L = 72;
  const GOAL_W = 9.2;
  const GOAL_H = 3.2;
  const GOAL_D = 2.6;

  // Cached textures & sculpted anatomical LatheGeometries
  let _shadowTex = null;
  let _netTex = null;
  let _goldRingTex = null;
  let _cyanRingTex = null;
  let _torsoGeo = null;
  let _thighGeo = null;
  let _calfGeo = null;
  let _upperArmGeo = null;
  let _forearmGeo = null;
  let _headGeo = null;

  function getShadowTex() {
    if (!_shadowTex) _shadowTex = G.textures.createShadowBlobTexture();
    return _shadowTex;
  }
  function getNetTex() {
    if (!_netTex) _netTex = G.textures.createNetTexture();
    return _netTex;
  }

  function getTorsoGeo() {
    if (_torsoGeo) return _torsoGeo;
    const pts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.215, 0.02),
      new THREE.Vector2(0.205, 0.14), // defined athletic waist
      new THREE.Vector2(0.23, 0.28),  // obliques
      new THREE.Vector2(0.275, 0.44), // lower chest/lats
      new THREE.Vector2(0.305, 0.57), // broad chest
      new THREE.Vector2(0.295, 0.67), // shoulder shelf
      new THREE.Vector2(0.14, 0.72),  // collar opening
      new THREE.Vector2(0.01, 0.725)
    ];
    _torsoGeo = new THREE.LatheGeometry(pts, 20);
    return _torsoGeo;
  }

  function getThighGeo() {
    if (_thighGeo) return _thighGeo;
    const pts = [
      new THREE.Vector2(0.01, -0.37),
      new THREE.Vector2(0.088, -0.35), // knee taper
      new THREE.Vector2(0.112, -0.22), // lower quad
      new THREE.Vector2(0.128, -0.10), // athletic quad muscle
      new THREE.Vector2(0.126, 0.0),
      new THREE.Vector2(0.01, 0.01)
    ];
    _thighGeo = new THREE.LatheGeometry(pts, 14);
    return _thighGeo;
  }

  function getCalfGeo() {
    if (_calfGeo) return _calfGeo;
    const pts = [
      new THREE.Vector2(0.01, -0.46),
      new THREE.Vector2(0.056, -0.45), // slim ankle
      new THREE.Vector2(0.068, -0.34), // achilles
      new THREE.Vector2(0.095, -0.20), // muscular calf bulge
      new THREE.Vector2(0.092, -0.09), // upper calf
      new THREE.Vector2(0.078, 0.0),   // below knee
      new THREE.Vector2(0.01, 0.01)
    ];
    _calfGeo = new THREE.LatheGeometry(pts, 14);
    return _calfGeo;
  }

  function getUpperArmGeo() {
    if (_upperArmGeo) return _upperArmGeo;
    const pts = [
      new THREE.Vector2(0.01, -0.30),
      new THREE.Vector2(0.068, -0.29),
      new THREE.Vector2(0.086, -0.16), // bicep curve
      new THREE.Vector2(0.094, -0.04), // deltoid transition
      new THREE.Vector2(0.01, 0.0)
    ];
    _upperArmGeo = new THREE.LatheGeometry(pts, 12);
    return _upperArmGeo;
  }

  function getForearmGeo() {
    if (_forearmGeo) return _forearmGeo;
    const pts = [
      new THREE.Vector2(0.01, -0.29),
      new THREE.Vector2(0.048, -0.28), // wrist
      new THREE.Vector2(0.062, -0.15),
      new THREE.Vector2(0.071, -0.03), // forearm muscle
      new THREE.Vector2(0.01, 0.0)
    ];
    _forearmGeo = new THREE.LatheGeometry(pts, 12);
    return _forearmGeo;
  }

  function getHeadGeo() {
    if (_headGeo) return _headGeo;
    // Scaled before +PI/2 Y rotation so front-back (X->Z) is deeper than ear-to-ear (Z->X)
    _headGeo = new THREE.SphereGeometry(0.215, 24, 20);
    _headGeo.scale(0.98, 1.07, 0.88);
    return _headGeo;
  }

  /* ---------------- STADIUM ---------------- */
  function buildStadium() {
    const group = new THREE.Group();

    const skyGeo = new THREE.SphereGeometry(210, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: G.textures.createSkyDomeTexture(),
      side: THREE.BackSide,
      depthWrite: false
    });
    group.add(new THREE.Mesh(skyGeo, skyMat));

    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshStandardMaterial({ color: 0x0e3b23, roughness: 0.96 })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.05;
    group.add(outerGround);

    const { tex: pitchTex, padRatioX, padRatioY } = G.textures.createPitchTexture(PITCH_W, PITCH_L);
    const planeW = PITCH_W / (1 - padRatioX * 2);
    const planeL = PITCH_L / (1 - padRatioY * 2);
    const pitchMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(planeW, planeL),
      new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.86, metalness: 0.02 })
    );
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.receiveShadow = true;
    group.add(pitchMesh);

    const adTex = G.textures.createAdBoardTexture();
    const adMat = new THREE.MeshStandardMaterial({
      map: adTex,
      emissive: 0x0c3024,
      emissiveMap: adTex,
      emissiveIntensity: 0.52,
      roughness: 0.45
    });
    const bx = PITCH_W / 2 + 3.2;
    const bz = PITCH_L / 2 + 3.6;

    const sideBoardGeo = new THREE.BoxGeometry(0.35, 1.15, bz * 2);
    const endBoardGeo = new THREE.BoxGeometry(bx * 2, 1.15, 0.35);

    const bLeft = new THREE.Mesh(sideBoardGeo, adMat); bLeft.position.set(-bx, 0.57, 0); group.add(bLeft);
    const bRight = new THREE.Mesh(sideBoardGeo, adMat); bRight.position.set(bx, 0.57, 0); group.add(bRight);
    const bNorth = new THREE.Mesh(endBoardGeo, adMat); bNorth.position.set(0, 0.57, -bz); group.add(bNorth);
    const bSouth = new THREE.Mesh(endBoardGeo, adMat); bSouth.position.set(0, 0.57, bz); group.add(bSouth);

    const netNorth = buildGoal(group, -PITCH_L / 2, -1);
    const netSouth = buildGoal(group, PITCH_L / 2, 1);

    const flags = [];
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xf5b942, roughness: 0.5, side: THREE.DoubleSide });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.65, 8), poleMat);
      pole.position.set(sx * PITCH_W / 2, 0.825, sz * PITCH_L / 2);
      group.add(pole);

      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), flagMat);
      flag.position.set(sx * PITCH_W / 2 + 0.35, 1.42, sz * PITCH_L / 2);
      group.add(flag);
      flags.push(flag);
    });

    const standMat = new THREE.MeshStandardMaterial({ color: 0x16242b, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1f313a, roughness: 0.55, metalness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.5 });

    const crowdData = [];
    const buildStand = (length, dist, axis, sign) => {
      const sGroup = new THREE.Group();
      const tiers = 5;
      for (let t = 0; t < tiers; t++) {
        const w = length + t * 2.2;
        const h = 1.6 + t * 1.45;
        const d = 2.6;
        const tierMesh = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? d : w, h, axis === 'x' ? w : d),
          standMat
        );
        const offset = dist + t * 2.35;
        if (axis === 'x') tierMesh.position.set(sign * offset, h / 2, 0);
        else tierMesh.position.set(0, h / 2, sign * offset);
        sGroup.add(tierMesh);

        const step = 1.65;
        const count = Math.floor(w / step);
        for (let i = 0; i < count; i++) {
          if (Math.random() < 0.14) continue;
          const along = -w / 2 + 1 + i * step + (Math.random() - 0.5) * 0.4;
          const cy = h + 0.52;
          crowdData.push({
            x: axis === 'x' ? sign * offset : along,
            y: cy,
            z: axis === 'x' ? along : sign * offset
          });
        }
      }

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? 12 : length + 14, 0.7, axis === 'x' ? length + 14 : 12),
        roofMat
      );
      const rOff = dist + tiers * 2.35 - 1.5;
      if (axis === 'x') roof.position.set(sign * rOff, 11.4, 0);
      else roof.position.set(0, 11.4, sign * rOff);
      sGroup.add(roof);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? 0.35 : length + 12, 0.35, axis === 'x' ? length + 12 : 0.35),
        trimMat
      );
      const tOff = dist + 4.4;
      if (axis === 'x') trim.position.set(sign * tOff, 11.0, 0);
      else trim.position.set(0, 11.0, sign * tOff);
      sGroup.add(trim);

      group.add(sGroup);
    };

    buildStand(PITCH_L + 10, PITCH_W / 2 + 6.4, 'x', -1);
    buildStand(PITCH_L + 10, PITCH_W / 2 + 6.4, 'x', 1);
    buildStand(PITCH_W + 10, PITCH_L / 2 + 6.8, 'z', -1);
    buildStand(PITCH_W + 10, PITCH_L / 2 + 6.8, 'z', 1);

    const specGeo = new THREE.CapsuleGeometry(0.26, 0.55, 4, 8);
    const specMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
    const crowdMesh = new THREE.InstancedMesh(specGeo, specMat, crowdData.length);
    const dummy = new THREE.Object3D();
    const palette = [0x10b981, 0xf5b942, 0xef4444, 0x3b82f6, 0xf8fafc, 0x8b5cf6, 0xf97316, 0x06b6d4];
    const tmpColor = new THREE.Color();
    crowdData.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.set(1, 0.85 + Math.random() * 0.3, 1);
      dummy.updateMatrix();
      crowdMesh.setMatrixAt(idx, dummy.matrix);
      tmpColor.setHex(palette[Math.floor(Math.random() * palette.length)]);
      crowdMesh.setColorAt(idx, tmpColor);
    });
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
    group.add(crowdMesh);

    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const px = sx * (PITCH_W / 2 + 12);
      const pz = sz * (PITCH_L / 2 + 13);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 29, 8), pylonMat);
      pole.position.set(px, 14.5, pz);
      group.add(pole);

      const bank = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 0.8), lampMat);
      bank.position.set(px, 28.5, pz);
      bank.lookAt(0, 0, 0);
      group.add(bank);
    });

    const showcaseRing = new THREE.Mesh(
      new THREE.RingGeometry(1.72, 2.04, 56),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    showcaseRing.rotation.x = -Math.PI / 2;
    showcaseRing.position.y = 0.035;
    showcaseRing.visible = false;
    group.add(showcaseRing);

    return {
      group, flags, netNorth, netSouth, crowdMesh, crowdData, showcaseRing,
      update(time, excite = 0) {
        flags.forEach((f, i) => { f.rotation.y = Math.sin(time * 3.8 + i) * 0.25; });
        [netNorth, netSouth].forEach(n => {
          if (n.ripple > 0.01) {
            n.ripple = Math.max(0, n.ripple - 0.025);
            n.group.position.z = Math.sin(time * 38) * 0.22 * n.ripple;
            n.group.scale.z = 1 + Math.sin(time * 24) * 0.06 * n.ripple;
          } else {
            n.group.position.z = 0;
            n.group.scale.z = 1;
          }
        });
        crowdMesh.position.y = excite > 0.05
          ? Math.abs(Math.sin(time * 9.5)) * 0.52 * Math.min(1, excite)
          : Math.sin(time * 1.4) * 0.04;
      }
    };
  }

  function buildGoal(parent, zLine, outwardDir) {
    const g = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.25, roughness: 0.28 });
    const postR = 0.14;

    [-GOAL_W / 2, GOAL_W / 2].forEach(px => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, GOAL_H, 12), postMat);
      post.position.set(px, GOAL_H / 2, zLine);
      post.castShadow = true;
      g.add(post);
    });

    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, GOAL_W + postR * 2, 12), postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, GOAL_H, zLine);
    crossbar.castShadow = true;
    g.add(crossbar);

    const backZ = zLine + outwardDir * GOAL_D;
    [-GOAL_W / 2, GOAL_W / 2].forEach(x => {
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, GOAL_D, 8), postMat);
      topBar.rotation.x = Math.PI / 2;
      topBar.position.set(x, GOAL_H, zLine + outwardDir * GOAL_D / 2);
      g.add(topBar);

      const backPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, GOAL_H, 8), postMat);
      backPole.position.set(x, GOAL_H / 2, backZ);
      g.add(backPole);
    });

    const netMat = new THREE.MeshBasicMaterial({ map: getNetTex(), transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const netGroup = new THREE.Group();
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, GOAL_H), netMat);
    backNet.position.set(0, GOAL_H / 2, backZ);
    netGroup.add(backNet);

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, GOAL_D), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(0, GOAL_H, zLine + outwardDir * GOAL_D / 2);
    netGroup.add(topNet);

    [-GOAL_W / 2, GOAL_W / 2].forEach(x => {
      const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_D, GOAL_H), netMat);
      sideNet.rotation.y = Math.PI / 2;
      sideNet.position.set(x, GOAL_H / 2, zLine + outwardDir * GOAL_D / 2);
      netGroup.add(sideNet);
    });

    g.add(netGroup);
    parent.add(g);
    return { group: netGroup, ripple: 0, baseZ: 0 };
  }

  function buildBall() {
    const group = new THREE.Group();
    const radius = 0.36;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 28, 28),
      new THREE.MeshStandardMaterial({ map: G.textures.createBallTexture(), roughness: 0.35, metalness: 0.05 })
    );
    mesh.castShadow = true;
    group.add(mesh);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, opacity: 0.75, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;

    return { group, mesh, shadow, radius };
  }

  /* ---------------- LAYERED REALISTIC HAIR ---------------- */
  function createHairMesh(style, colorHex) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.68, metalness: 0.06 });
    if (style === 'bald') return g;

    if (style === 'short') {
      // Modern athletic fade top + swept front quiff
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), mat);
      crown.scale.set(0.95, 1.0, 1.06);
      crown.position.set(0, 0.075, 0.015);
      g.add(crown);

      // Swept textured quiff bangs on forehead
      const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), mat);
      quiff.scale.set(1.1, 0.48, 0.85);
      quiff.position.set(0, 0.205, -0.105);
      quiff.rotation.x = -0.3;
      g.add(quiff);

      // Layered side hair taper
      [-0.165, 0.165].forEach(sx => {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.2), mat);
        side.position.set(sx, 0.095, 0.04);
        side.rotation.z = sx > 0 ? 0.22 : -0.22;
        g.add(side);
      });
    } else if (style === 'spiky') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), mat);
      cap.scale.set(0.95, 1.02, 1.02);
      cap.position.set(0, 0.068, 0.02);
      g.add(cap);

      for (let i = 0; i < 11; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.16 + (i % 2) * 0.04, 7), mat);
        const row = i < 6 ? 0 : 1;
        const idx = row === 0 ? i : i - 6;
        const count = row === 0 ? 6 : 5;
        const angle = (idx / (count - 1)) * 1.15 - 0.575;
        spike.position.set(Math.sin(angle) * 0.11, 0.225 - row * 0.025, -0.075 + row * 0.12);
        spike.rotation.x = row === 0 ? -0.45 : -0.1;
        spike.rotation.z = -angle * 0.4;
        g.add(spike);
      }
    } else if (style === 'curly') {
      const base = new THREE.Mesh(new THREE.SphereGeometry(0.198, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), mat);
      base.position.set(0, 0.065, 0.02);
      g.add(base);
      for (let i = 0; i < 24; i++) {
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.062 + (i % 3) * 0.012, 8, 8), mat);
        const phi = (i / 24) * Math.PI * 2;
        const ring = i % 3 === 0 ? 0.155 : i % 3 === 1 ? 0.095 : 0.04;
        curl.position.set(Math.cos(phi) * ring, 0.165 + (i % 3) * 0.042, Math.sin(phi) * ring * 1.05 - 0.01);
        g.add(curl);
      }
    } else if (style === 'afro') {
      const afro = new THREE.Mesh(new THREE.SphereGeometry(0.285, 22, 18), mat);
      afro.scale.set(1.02, 0.96, 1.05);
      afro.position.set(0, 0.105, 0.02);
      g.add(afro);
      for (let i = 0; i < 16; i++) {
        const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat);
        const a = (i / 16) * Math.PI * 2;
        tuft.position.set(Math.cos(a) * 0.21, 0.12 + Math.sin(i * 2.4) * 0.09, Math.sin(a) * 0.21 + 0.02);
        g.add(tuft);
      }
    } else if (style === 'ponytail') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), mat);
      cap.scale.set(0.95, 1.0, 1.05);
      cap.position.set(0, 0.065, 0.015);
      g.add(cap);
      // Hair tie band
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(0.055, 0.016, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 })
      );
      tie.position.set(0, 0.07, 0.21);
      tie.rotation.x = 0.55;
      g.add(tie);
      // Flowing tapered ponytail
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.065, 0.34, 10), mat);
      tail.position.set(0, -0.04, 0.27);
      tail.rotation.x = 0.42;
      g.add(tail);
    }
    return g;
  }

  function createBeardMesh(beard, colorHex) {
    const g = new THREE.Group();
    if (!beard || beard === 'none' || beard === 'stubble') return g; // stubble is finely drawn onto face texture!
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 });

    if (beard === 'full') {
      // Sculpted jaw-hugging beard
      const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), mat);
      jaw.scale.set(1.06, 0.92, 1.04);
      jaw.position.set(0, -0.085, -0.042);
      g.add(jaw);
    } else if (beard === 'mustache') {
      [-0.038, 0.038].forEach(ox => {
        const half = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.052, 4, 8), mat);
        half.position.set(ox, -0.062, -0.195);
        half.rotation.z = ox < 0 ? 1.32 : -1.32;
        g.add(half);
      });
    }
    return g;
  }

  /* ---------------- SCULPTED PRO CLEAT / BOOT ---------------- */
  function buildProBoot(bootMat, accentMat) {
    const g = new THREE.Group();

    // Soleplate
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.025, 0.29),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5, metalness: 0.2 })
    );
    sole.position.set(0, -0.05, -0.055);
    g.add(sole);

    // Sculpted upper toe box + vamp
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.165, 6, 12), bootMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.04, 1.0, 0.82);
    upper.position.set(0, -0.01, -0.062);
    upper.castShadow = true;
    g.add(upper);

    // Raised heel counter
    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.095, 10), bootMat);
    heel.position.set(0, 0.01, 0.04);
    g.add(heel);

    // Laces strip / white tongue stripe
    const laces = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.02, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
    );
    laces.position.set(0, 0.036, -0.062);
    laces.rotation.x = 0.22;
    g.add(laces);

    // Lateral swoosh accents
    [-0.066, 0.066].forEach(sx => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.12), accentMat);
      sw.position.set(sx, -0.005, -0.05);
      sw.rotation.x = -0.18;
      g.add(sw);
    });

    // 6 metal studs underneath
    const studMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.25 });
    [[-0.04, -0.15], [0.04, -0.15], [-0.042, -0.05], [0.042, -0.05], [-0.04, 0.05], [0.04, 0.05]].forEach(([sx, sz]) => {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.007, 0.025, 6), studMat);
      stud.position.set(sx, -0.072, sz);
      g.add(stud);
    });

    return g;
  }

  /* ---------------- REALISTIC ATHLETE RIG ---------------- */
  function buildPlayerRig(opts) {
    const team = opts.team;
    const isGK = !!opts.isGK;
    const isHero = !!opts.isHero;
    const app = opts.appearance || {};
    const number = opts.number != null ? opts.number : 9;
    const playerName = opts.playerName || '';

    const skinHex = app.skin || '#ce9469';
    const hairStyle = app.hairStyle || 'short';
    const hairColor = app.hairColor || '#141416';
    const eyeColor = app.eyeColor || '#2c1e16';
    const beard = app.beard || 'none';
    const bootColor = app.boots || '#f5b942';
    const accessory = app.accessory || 'none';
    const buildId = app.build || 'balanced';
    const buildDef = G.data.CREATOR_OPTIONS.builds.find(b => b.id === buildId) || G.data.CREATOR_OPTIONS.builds[1];

    const jerseyPrimary = isGK ? team.gkPrimary : team.primary;
    const jerseySecondary = isGK ? '#111827' : team.secondary;
    const jerseyPattern = isGK ? 'classic' : team.pattern;

    // Lifelike PBR materials
    const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.56, metalness: 0.03 });
    const faceTex = G.textures.createFaceTexture(skinHex, eyeColor, hairColor, beard);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.54, metalness: 0.02 });
    const jerseyTex = G.textures.createJerseyTexture(jerseyPrimary, jerseySecondary, jerseyPattern, number, team.icon);
    const jerseyMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.72, metalness: 0.02 });
    const trimMat = new THREE.MeshStandardMaterial({ color: jerseySecondary, roughness: 0.55 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: isGK ? '#1f2937' : team.shorts, roughness: 0.76 });
    const sockMat = new THREE.MeshStandardMaterial({ color: isGK ? team.gkPrimary : team.socks, roughness: 0.78 });
    const bootMat = new THREE.MeshStandardMaterial({ color: bootColor, roughness: 0.28, metalness: 0.18 });
    const bootAccentMat = new THREE.MeshStandardMaterial({ color: bootColor === '#f8fafc' ? '#111827' : '#ffffff', roughness: 0.35 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.65 });

    const root = new THREE.Group();

    // Soft grounded shadow
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, opacity: 0.68, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    // Hero / pass target ring on grass
    if (!_goldRingTex) _goldRingTex = G.textures.createRingTexture('#ffd978');
    if (!_cyanRingTex) _cyanRingTex = G.textures.createRingTexture('#38bdf8');
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.15),
      new THREE.MeshBasicMaterial({
        map: isHero ? _goldRingTex : _cyanRingTex,
        transparent: true,
        opacity: isHero ? 0.92 : 0.0,
        depthWrite: false
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);

    const body = new THREE.Group();
    body.scale.set(buildDef.scaleX, buildDef.scaleY, buildDef.scaleZ);
    root.add(body);

    const hips = new THREE.Group();
    hips.position.y = 1.04;
    body.add(hips);

    // Sculpted shorts pelvis + waistband
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.30, 18), shortsMat);
    pelvis.scale.set(1.06, 1, 0.78);
    pelvis.castShadow = true;
    hips.add(pelvis);

    const waistband = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.022, 8, 24), trimMat);
    waistband.rotation.x = Math.PI / 2;
    waistband.scale.set(1.06, 0.78, 1);
    waistband.position.y = 0.14;
    hips.add(waistband);

    // Torso pivot
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.13;
    hips.add(torsoGroup);

    // Anatomical V-taper athletic torso
    const torso = new THREE.Mesh(getTorsoGeo(), jerseyMat);
    torso.scale.set(1.12, 1.0, 0.77);
    torso.castShadow = true;
    torsoGroup.add(torso);

    // Sculpted V-neck / athletic collar rim
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 8, 20), trimMat);
    collar.rotation.x = Math.PI / 2 + 0.08;
    collar.scale.set(1.05, 0.9, 1);
    collar.position.set(0, 0.70, -0.01);
    torsoGroup.add(collar);

    // Back Player Name + Jersey Number decal
    const numTex = G.textures.createBackNumberTexture(number, jerseyPrimary, jerseySecondary, playerName);
    const numPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.52),
      new THREE.MeshBasicMaterial({ map: numTex, transparent: true, depthWrite: false })
    );
    numPlane.position.set(0, 0.43, 0.242);
    torsoGroup.add(numPlane);

    // Head Group
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.875;
    torsoGroup.add(headGroup);

    // Athletic neck + adam's apple contour
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.102, 0.17, 14), skinMat);
    neck.position.y = -0.08;
    headGroup.add(neck);

    // Head sphere rotated +PI/2 so face texture u=0.5 faces EXACTLY -Z (front)!
    const head = new THREE.Mesh(getHeadGeo(), faceMat);
    head.position.y = 0.125;
    head.rotation.y = Math.PI / 2;
    head.castShadow = true;
    headGroup.add(head);

    // 3D Sculpted Nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.082, 8), skinMat);
    nose.position.set(0, 0.105, -0.205);
    nose.rotation.x = -Math.PI * 0.42;
    nose.scale.set(0.85, 1.0, 0.72);
    headGroup.add(nose);

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), skinMat);
    noseTip.position.set(0, 0.084, -0.222);
    headGroup.add(noseTip);

    // 3D Sculpted Ears
    [-0.192, 0.192].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
      ear.scale.set(0.45, 1.15, 0.78);
      ear.position.set(ex, 0.115, 0.005);
      headGroup.add(ear);
    });

    // Hair & sculpted beard
    const hair = createHairMesh(hairStyle, hairColor);
    hair.position.y = 0.125;
    headGroup.add(hair);

    const beardMesh = createBeardMesh(beard, hairColor);
    beardMesh.position.y = 0.125;
    headGroup.add(beardMesh);

    // Headband accessory
    if (accessory === 'headband') {
      const hb = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.024, 8, 28), trimMat);
      hb.rotation.x = Math.PI / 2 - 0.08;
      hb.scale.set(0.95, 1.06, 1);
      hb.position.set(0, 0.215, 0.005);
      headGroup.add(hb);
    }

    // Sculpted Arms (Shoulder deltoid + bicep + elbow joint + forearm + hand/glove)
    const buildArm = (side) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.365, 0.615, 0);

      // Rounded jersey shoulder cap
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), jerseyMat);
      deltoid.castShadow = true;
      shoulderPivot.add(deltoid);

      // Sleeve
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.086, 0.23, 12), jerseyMat);
      sleeve.position.y = -0.105;
      sleeve.castShadow = true;
      shoulderPivot.add(sleeve);

      // Sleeve cuff trim ring
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.014, 6, 16), trimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.215;
      shoulderPivot.add(cuff);

      // Bare sculpted bicep
      const bicep = new THREE.Mesh(getUpperArmGeo(), skinMat);
      bicep.position.y = -0.02;
      bicep.castShadow = true;
      shoulderPivot.add(bicep);

      // Captain armband
      if (side === -1 && accessory === 'captain') {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.096, 0.093, 0.085, 14),
          new THREE.MeshStandardMaterial({ color: 0xf5b942, emissive: 0x7a4f06, emissiveIntensity: 0.28 })
        );
        band.position.y = -0.165;
        shoulderPivot.add(band);
      }

      // Elbow Pivot
      const elbowPivot = new THREE.Group();
      elbowPivot.position.y = -0.31;
      shoulderPivot.add(elbowPivot);

      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), skinMat);
      elbowPivot.add(elbowCap);

      const forearm = new THREE.Mesh(getForearmGeo(), skinMat);
      forearm.castShadow = true;
      elbowPivot.add(forearm);

      if (accessory === 'wristbands') {
        const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.075, 12), trimMat);
        wb.position.y = -0.24;
        elbowPivot.add(wb);
      }

      // Sculpted Hand with thumb (or padded GK glove!)
      const handGroup = new THREE.Group();
      handGroup.position.y = -0.32;
      if (isGK) {
        const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.062, 0.055, 10), new THREE.MeshStandardMaterial({ color: 0x111827 }));
        strap.position.y = 0.025;
        handGroup.add(strap);
        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), gloveMat);
        palm.scale.set(0.92, 1.25, 0.72);
        handGroup.add(palm);
      } else {
        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 10), skinMat);
        palm.scale.set(0.75, 1.18, 1.0);
        handGroup.add(palm);
        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.036, 4, 6), skinMat);
        thumb.position.set(-side * 0.035, 0.01, -0.035);
        thumb.rotation.x = 0.6;
        handGroup.add(thumb);
      }
      elbowPivot.add(handGroup);

      torsoGroup.add(shoulderPivot);
      return { shoulder: shoulderPivot, elbow: elbowPivot };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Sculpted Legs (Shorts cuff + Muscular Thigh + Knee + Calf + Folded Sock + Ankle Tape + Pro Cleat!)
    const buildLeg = (side) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.148, -0.06, 0);

      // Shorts leg cuff
      const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.125, 0.24, 14), shortsMat);
      shortLeg.position.y = -0.10;
      shortLeg.castShadow = true;
      hipPivot.add(shortLeg);

      const shortTrim = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.012, 6, 16), trimMat);
      shortTrim.rotation.x = Math.PI / 2;
      shortTrim.position.y = -0.215;
      hipPivot.add(shortTrim);

      // Bare athletic thigh
      const thigh = new THREE.Mesh(getThighGeo(), skinMat);
      thigh.castShadow = true;
      hipPivot.add(thigh);

      // Knee Pivot
      const kneePivot = new THREE.Group();
      kneePivot.position.y = -0.37;
      hipPivot.add(kneePivot);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), skinMat);
      kneePivot.add(kneeCap);

      // Sculpted calf muscle inside pro sock
      const calf = new THREE.Mesh(getCalfGeo(), sockMat);
      calf.castShadow = true;
      kneePivot.add(calf);

      // Sock turnover cuff with club trim
      const sockBand = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 8, 16), trimMat);
      sockBand.rotation.x = Math.PI / 2;
      sockBand.position.y = -0.055;
      kneePivot.add(sockBand);

      // White athletic ankle tape wrap above cleat
      const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.055, 12), tapeMat);
      tape.position.y = -0.43;
      kneePivot.add(tape);

      // Pro sculpted cleat!
      const boot = buildProBoot(bootMat, bootAccentMat);
      boot.position.set(0, -0.48, 0.0);
      kneePivot.add(boot);

      hips.add(hipPivot);
      return { hip: hipPivot, knee: kneePivot };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    // Skill-aura ring
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.05, 32),
      new THREE.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.08;
    root.add(aura);

    // Stun dizzy stars
    const stunStars = new THREE.Group();
    stunStars.position.y = 2.48;
    stunStars.visible = false;
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffd978 });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), starMat);
      const a = (i / 3) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      stunStars.add(s);
    }
    root.add(stunStars);

    return {
      root, body, hips, torsoGroup, headGroup, leftArm, rightArm, leftLeg, rightLeg,
      ring, aura, stunStars, shadow,
      animTime: Math.random() * 6,
      kickAnim: 0, kickSide: 1, tackleAnim: 0, diveDir: 0, diveAnim: 0
    };
  }

  /* ---------------- NATURAL ATHLETIC ANIMATION ---------------- */
  function animatePlayerRig(rig, state, dt) {
    const speed = state.speed || 0;
    const maxSpeed = state.maxSpeed || 10.5;
    const norm = Math.min(1.25, speed / maxSpeed);
    const now = state.time || 0;

    rig.animTime += dt * (2.6 + norm * 10.5);

    rig.body.position.y = 0;
    rig.body.rotation.set(0, 0, 0);
    rig.torsoGroup.rotation.set(0, 0, 0);
    rig.hips.position.y = 1.04;
    rig.headGroup.rotation.set(0, 0, 0);
    rig.leftArm.elbow.rotation.set(0, 0, 0);
    rig.rightArm.elbow.rotation.set(0, 0, 0);

    if (state.isHero) {
      rig.ring.material.opacity = 0.72 + Math.sin(now * 5) * 0.16;
      const sc = state.hasBall ? 1.06 + Math.sin(now * 8) * 0.05 : 1.0;
      rig.ring.scale.set(sc, sc, 1);
    } else {
      rig.ring.material.opacity = state.isPassTarget ? 0.75 : (state.hasBall ? 0.42 : 0.0);
    }

    if (state.skillType && state.skillTimer > 0) {
      const p = 1 - state.skillTimer / state.skillDuration;
      rig.aura.material.opacity = Math.sin(p * Math.PI) * 0.88;
      rig.aura.scale.setScalar(1 + p * 1.15);
    } else {
      rig.aura.material.opacity = Math.max(0, rig.aura.material.opacity - dt * 5);
    }

    rig.stunStars.visible = state.stunTimer > 0;
    if (state.stunTimer > 0) {
      rig.stunStars.rotation.y = now * 6.5;
      rig.body.rotation.z = Math.sin(now * 16) * 0.24;
      rig.body.rotation.x = 0.14;
      rig.leftArm.shoulder.rotation.set(0, 0, -0.85);
      rig.rightArm.shoulder.rotation.set(0, 0, 0.85);
      rig.leftArm.elbow.rotation.x = 0.65;
      rig.rightArm.elbow.rotation.x = 0.65;
      rig.leftLeg.hip.rotation.x = 0.2;
      rig.rightLeg.hip.rotation.x = -0.2;
      return;
    }

    if (rig.diveAnim > 0) {
      rig.diveAnim = Math.max(0, rig.diveAnim - dt * 2.1);
      const t = Math.sin(Math.min(1, rig.diveAnim * 1.4) * Math.PI * 0.5);
      rig.body.rotation.z = rig.diveDir * t * 1.32;
      rig.body.position.y = t * 0.28;
      rig.leftArm.shoulder.rotation.set(2.4, 0, 0);
      rig.rightArm.shoulder.rotation.set(2.4, 0, 0);
      return;
    }

    if (rig.tackleAnim > 0) {
      rig.tackleAnim = Math.max(0, rig.tackleAnim - dt * 2.4);
      const t = Math.sin(Math.min(1, rig.tackleAnim * 1.5) * Math.PI);
      rig.hips.position.y = 1.04 - t * 0.56;
      rig.body.rotation.x = t * 0.85;
      rig.rightLeg.hip.rotation.x = 0.95 * t;
      rig.rightLeg.knee.rotation.x = 0;
      rig.leftLeg.hip.rotation.x = -0.2 * t;
      rig.leftLeg.knee.rotation.x = -0.8 * t;
      rig.leftArm.shoulder.rotation.set(0, 0, -0.9);
      rig.rightArm.shoulder.rotation.set(0, 0, 0.9);
      return;
    }

    if (state.celebrating) {
      const cel = state.celebration || 'jump';
      if (cel === 'slide') {
        rig.hips.position.y = 0.6;
        rig.body.rotation.x = 0.25;
        rig.leftLeg.knee.rotation.x = -1.35;
        rig.rightLeg.knee.rotation.x = -1.35;
        rig.leftArm.shoulder.rotation.set(0.6, 0, -1.25);
        rig.rightArm.shoulder.rotation.set(0.6, 0, 1.25);
      } else if (cel === 'spin') {
        rig.body.rotation.y = now * 7;
        rig.body.position.y = Math.abs(Math.sin(now * 6)) * 0.4;
        rig.leftArm.shoulder.rotation.set(0, 0, -1.45);
        rig.rightArm.shoulder.rotation.set(0, 0, 1.45);
      } else if (cel === 'wave') {
        rig.body.position.y = Math.abs(Math.sin(now * 5)) * 0.14;
        rig.rightArm.shoulder.rotation.set(2.5, 0, Math.sin(now * 10) * 0.4);
        rig.leftArm.shoulder.rotation.set(0, 0, -0.45);
      } else {
        rig.body.position.y = Math.abs(Math.sin(now * 6.5)) * 0.58;
        rig.leftArm.shoulder.rotation.set(2.45, 0, -0.2);
        rig.rightArm.shoulder.rotation.set(2.45, 0, 0.2);
        rig.leftLeg.knee.rotation.x = -0.45;
        rig.rightLeg.knee.rotation.x = -0.45;
      }
      return;
    }

    if (state.skillType && state.skillTimer > 0) {
      const p = 1 - state.skillTimer / state.skillDuration;
      if (state.skillType === 'roulette') {
        rig.body.rotation.y = p * Math.PI * 2 * (state.skillDir || 1);
        rig.torsoGroup.rotation.x = -0.18;
        rig.leftLeg.hip.rotation.x = Math.sin(p * Math.PI * 2) * 0.65;
        rig.rightLeg.hip.rotation.x = -Math.sin(p * Math.PI * 2) * 0.65;
        rig.leftArm.shoulder.rotation.set(0.3, 0, -0.82);
        rig.rightArm.shoulder.rotation.set(0.3, 0, 0.82);
        rig.leftArm.elbow.rotation.x = 0.7;
        rig.rightArm.elbow.rotation.x = 0.7;
      } else if (state.skillType === 'stepover') {
        const w = Math.sin(p * Math.PI * 3.2);
        rig.torsoGroup.rotation.z = w * 0.34;
        rig.torsoGroup.rotation.x = -0.22;
        rig.leftLeg.hip.rotation.z = w * 0.48;
        rig.rightLeg.hip.rotation.z = -w * 0.48;
        rig.leftArm.shoulder.rotation.set(0.25, 0, -0.75 + w * 0.28);
        rig.rightArm.shoulder.rotation.set(0.25, 0, 0.75 + w * 0.28);
        rig.leftArm.elbow.rotation.x = 0.85;
        rig.rightArm.elbow.rotation.x = 0.85;
        rig.body.position.y = Math.abs(Math.sin(p * Math.PI * 2)) * 0.14;
      } else if (state.skillType === 'elastico') {
        const whip = Math.sin(p * Math.PI * 2);
        rig.body.rotation.y = whip * 0.45;
        rig.torsoGroup.rotation.z = -whip * 0.42;
        rig.torsoGroup.rotation.x = -0.25;
        rig.rightLeg.hip.rotation.z = whip * 0.65;
        rig.rightLeg.hip.rotation.x = 0.45;
        rig.leftArm.shoulder.rotation.set(0.3, 0, -0.95);
        rig.rightArm.shoulder.rotation.set(0.3, 0, 0.95);
        rig.leftArm.elbow.rotation.x = 0.9;
        rig.rightArm.elbow.rotation.x = 0.9;
      } else if (state.skillType === 'rainbow') {
        const hop = Math.sin(p * Math.PI);
        rig.body.position.y = hop * 0.52;
        rig.torsoGroup.rotation.x = 0.32 * hop;
        rig.rightLeg.hip.rotation.x = -0.85 * hop;
        rig.rightLeg.knee.rotation.x = -1.25 * hop;
        rig.leftLeg.hip.rotation.x = 0.5 * hop;
        rig.leftArm.shoulder.rotation.set(0.2, 0, -0.9);
        rig.rightArm.shoulder.rotation.set(0.2, 0, 0.9);
      }
      return;
    }

    if (norm < 0.08) {
      // Natural athletic breathing stance
      const breathe = Math.sin(now * 2.5);
      rig.hips.position.y = 1.04 + breathe * 0.015;
      rig.headGroup.rotation.y = Math.sin(now * 0.9) * 0.06;
      rig.leftArm.shoulder.rotation.set(0.04, 0, -0.14 + breathe * 0.025);
      rig.rightArm.shoulder.rotation.set(-0.04, 0, 0.14 - breathe * 0.025);
      rig.leftArm.elbow.rotation.x = 0.24;
      rig.rightArm.elbow.rotation.x = 0.24;
      rig.leftLeg.hip.rotation.set(0.03, 0, -0.025);
      rig.rightLeg.hip.rotation.set(-0.03, 0, 0.025);
      rig.leftLeg.knee.rotation.x = -0.05;
      rig.rightLeg.knee.rotation.x = -0.05;
    } else {
      // Smooth athletic sprint with natural bent elbows & knee lift
      const phase = rig.animTime;
      const swing = Math.sin(phase) * (0.35 + norm * 0.64);
      const bob = Math.abs(Math.cos(phase)) * 0.095 * norm;
      rig.hips.position.y = 1.02 + bob;
      rig.torsoGroup.rotation.x = -0.11 - norm * 0.19;
      rig.torsoGroup.rotation.z = Math.max(-0.28, Math.min(0.28, -(state.turnRate || 0) * 0.09));
      rig.torsoGroup.rotation.y = Math.sin(phase) * 0.14 * norm;

      rig.leftLeg.hip.rotation.set(swing, 0, 0);
      rig.rightLeg.hip.rotation.set(-swing, 0, 0);
      rig.leftLeg.knee.rotation.x = Math.min(0, -Math.cos(phase) * 0.72 * norm - 0.16 * norm);
      rig.rightLeg.knee.rotation.x = Math.min(0, Math.cos(phase) * 0.72 * norm - 0.16 * norm);

      // Bent sprinter elbows curling forward toward -Z (+X rotation!)
      rig.leftArm.shoulder.rotation.set(-swing * 0.85, 0, -0.14 - norm * 0.08);
      rig.rightArm.shoulder.rotation.set(swing * 0.85, 0, 0.14 + norm * 0.08);
      rig.leftArm.elbow.rotation.x = 0.68 + norm * 0.55;
      rig.rightArm.elbow.rotation.x = 0.68 + norm * 0.55;

      // Subtle look-down bias when dribbling
      if (state.hasBall) rig.headGroup.rotation.x = -0.12;
    }

    if (rig.kickAnim > 0) {
      rig.kickAnim = Math.max(0, rig.kickAnim - dt * 4.5);
      const k = Math.sin(rig.kickAnim * Math.PI);
      const leg = rig.kickSide >= 0 ? rig.rightLeg : rig.leftLeg;
      leg.hip.rotation.x = 1.2 * k;
      leg.knee.rotation.x = -0.35 * (1 - k);
      rig.torsoGroup.rotation.x = -0.22 * k;
    }
  }

  G.meshes = {
    PITCH_W, PITCH_L, GOAL_W, GOAL_H, GOAL_D,
    buildStadium,
    buildBall,
    buildPlayerRig,
    animatePlayerRig
  };
})(window.GAME);
