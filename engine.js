/* ==========================================================
   نجم الملاعب 3D — Core 3D Engine, Physics, Controls & AI
   ========================================================== */
window.GAME = window.GAME || {};

(function (G) {
  'use strict';

  const { PITCH_W, PITCH_L, GOAL_W, GOAL_H, GOAL_D } = G.meshes;
  const HALF_W = PITCH_W / 2;
  const HALF_L = PITCH_L / 2;

  class FootballEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      const prCap = window.innerWidth <= 820 ? 1.5 : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, prCap));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;

      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.Fog(0x132c36, 78, 225);

      this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.25, 360);

      // Lighting: crisp stadium dusk + soft bounce
      this.hemiLight = new THREE.HemisphereLight(0xbde2ff, 0x1b5e35, 0.72);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
      this.sunLight.position.set(28, 48, 32);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 150;
      const d = 48;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.scene.add(this.sunLight);

      // Rim floodlight from opposite side for dramatic 3D silhouettes
      this.rimLight = new THREE.DirectionalLight(0x7fd4ff, 0.55);
      this.rimLight.position.set(-34, 28, -36);
      this.scene.add(this.rimLight);

      // Stadium
      this.stadium = G.meshes.buildStadium();
      this.scene.add(this.stadium.group);

      // Ball
      this.ballObj = G.meshes.buildBall();
      this.ballObj.group.position.set(0, this.ballObj.radius, 0);
      this.scene.add(this.ballObj.group);
      this.scene.add(this.ballObj.shadow);

      // Particle pool (cached materials to prevent GPU leaks)
      this.particles = [];
      this.particleGroup = new THREE.Group();
      this.scene.add(this.particleGroup);
      this.pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
      this.confettiGeo = new THREE.PlaneGeometry(0.28, 0.16);
      this._pMatCache = new Map();
      this._cMatCache = new Map();

      // Groups for players & showcase
      this.matchGroup = new THREE.Group();
      this.scene.add(this.matchGroup);
      this.showcaseGroup = new THREE.Group();
      this.scene.add(this.showcaseGroup);

      // Mode: 'showcase' | 'match'
      this.mode = 'showcase';
      this.showcasePreset = 'body'; // body | face | back
      this.showcaseYaw = 0.25;
      this.showcaseTargetYaw = 0.25;
      this.showcaseAutoSpin = true;
      this.showcaseHeroRig = null;
      this.showcaseTime = 0;

      // Match runtime state
      this.players = [];
      this.hero = null;
      this.ball = {
        pos: new THREE.Vector3(0, 0.36, 0),
        vel: new THREE.Vector3(),
        spin: 0,
        owner: null,
        lastTouch: null,
        lastAssistCandidate: null,
        kickLock: 0,
        trailTimer: 0
      };
      this.match = null;
      this.paused = false;
      this.camMode = 'player'; // player | attack | wide
      this.camYaw = 0;
      this.camDragOffset = 0;
      this.camShake = 0;
      this.hitStop = 0;
      this.crowdExcite = 0;
      this.time = 0;

      // Input state (keyboard + mobile multi-touch virtual controls)
      this.keys = {};
      this.virtualMove = { x: 0, z: 0 };
      this.virtualSprint = false;
      this.touchActive = false;
      this.chargingShot = false;
      this.shotCharge = 0;
      this.isDragging = false;
      this.lastPointerX = 0;

      // Callbacks wired by UI
      this.onHudUpdate = null;
      this.onBanner = null;
      this.onSkillCallout = null;
      this.onMatchEnd = null;
      this.onStatePill = null;
      this.onCameraChange = null;

      this._bindEvents();
      this._lastFrame = performance.now();
      this._rafId = requestAnimationFrame(t => this._loop(t));
    }

    _bindEvents() {
      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });

      window.addEventListener('keydown', e => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const code = e.code;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          e.preventDefault();
        }
        G.audio.init();
        const wasDown = this.keys[code];
        this.keys[code] = true;

        if (this.mode !== 'match' || !this.match) return;
        if (code === 'Escape' && !wasDown) {
          this.togglePause();
          return;
        }
        if (this.paused || this.match.phase !== 'playing') return;

        if (!wasDown) {
          if (code === 'KeyV') this.cycleCamera();
          if (code === 'Space') this._onShootStart();
          if (code === 'KeyF') this._onPassOrCall();
          if (code === 'KeyG') this._onTackle();
          if (code === 'KeyQ' || code === 'Digit1') this.triggerSkill('stepover');
          if (code === 'KeyE' || code === 'Digit2') this.triggerSkill('roulette');
          if (code === 'KeyR' || code === 'Digit3') this.triggerSkill('elastico');
          if (code === 'KeyC' || code === 'Digit4') this.triggerSkill('rainbow');
        }
      });

      window.addEventListener('keyup', e => {
        const code = e.code;
        this.keys[code] = false;
        if (code === 'Space' && this.chargingShot) {
          this._onShootRelease();
        }
      });

      // Mouse drag for showcase rotation / match camera tweak / click shoot & pass
      this.canvas.addEventListener('pointerdown', e => {
        if (e.target !== this.canvas) return;
        G.audio.init();
        this.isDragging = true;
        this.lastPointerX = e.clientX;
        if (this.mode === 'showcase') {
          this.showcaseAutoSpin = false;
        } else if (this.mode === 'match' && !this.touchActive && e.pointerType === 'mouse' && !this.paused && this.match && this.match.phase === 'playing') {
          if (e.button === 0) this._onShootStart();
          if (e.button === 2) this._onPassOrCall();
        }
      });

      window.addEventListener('pointermove', e => {
        if (!this.isDragging) return;
        const dx = e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        if (this.mode === 'showcase') {
          this.showcaseTargetYaw += dx * 0.011;
        } else if (this.mode === 'match' && !this.paused) {
          this.camDragOffset = Math.max(-1.1, Math.min(1.1, this.camDragOffset - dx * 0.005));
        }
      });

      window.addEventListener('pointerup', e => {
        this.isDragging = false;
        if (this.mode === 'match' && !this.touchActive && e.pointerType === 'mouse' && e.button === 0 && this.chargingShot) {
          this._onShootRelease();
        }
      });

      this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    /* ---------------- SHOWCASE MODE ---------------- */
    setShowcase(playerAppearance, team, preset = 'body', showHeroOffset = true, preserveAngle = false) {
      this.mode = 'showcase';
      this.paused = false;
      this.showcasePreset = preset;
      this.showHeroOffset = showHeroOffset;
      this.matchGroup.visible = false;
      this.showcaseGroup.visible = true;
      this.stadium.showcaseRing.visible = true;
      this.ballObj.group.position.set(0.65, this.ballObj.radius, -0.55);
      this.ballObj.shadow.position.set(0.65, 0.025, -0.55);
      this.ballObj.shadow.scale.setScalar(1);
      this.crowdExcite = 0;
      G.audio.setCrowdEnergy(0.15);

      // Clear previous showcase rig
      while (this.showcaseGroup.children.length > 0) {
        this.showcaseGroup.remove(this.showcaseGroup.children[0]);
      }

      const rig = G.meshes.buildPlayerRig({
        team,
        isGK: false,
        isHero: true,
        appearance: playerAppearance,
        number: playerAppearance.number || 10,
        playerName: playerAppearance.name || ''
      });
      rig.ring.visible = false;
      this.showcaseHeroRig = rig;
      this.showcaseGroup.add(rig.root);

      if (!preserveAngle) {
        if (preset === 'back') {
          this.showcaseTargetYaw = Math.PI;
          this.showcaseAutoSpin = false;
        } else if (preset === 'face') {
          this.showcaseTargetYaw = 0.08;
          this.showcaseAutoSpin = false;
        } else {
          this.showcaseAutoSpin = true;
        }
      }
    }

    setShowcasePreset(preset) {
      this.showcasePreset = preset;
      if (preset === 'back') {
        this.showcaseTargetYaw = Math.PI;
        this.showcaseAutoSpin = false;
      } else if (preset === 'face') {
        this.showcaseTargetYaw = 0.1;
        this.showcaseAutoSpin = false;
      } else {
        this.showcaseTargetYaw = 0.3;
        this.showcaseAutoSpin = true;
      }
    }

    /* ---------------- MATCH SETUP ---------------- */
    startMatch(config) {
      // config: { save, homeTeam, awayTeam, roundLabel, aiDifficulty, duration, onCompleteMeta }
      this.mode = 'match';
      this.paused = false;
      this.keys = {};
      this.virtualMove.x = 0;
      this.virtualMove.z = 0;
      this.virtualSprint = false;
      this.chargingShot = false;
      this.shotCharge = 0;
      this.camDragOffset = 0;
      this.camYaw = 0;
      this.hitStop = 0;
      this.crowdExcite = 0.4;

      this.showcaseGroup.visible = false;
      this.stadium.showcaseRing.visible = false;
      this.matchGroup.visible = true;

      while (this.matchGroup.children.length > 0) {
        this.matchGroup.remove(this.matchGroup.children[0]);
      }

      const { save, homeTeam, awayTeam, roundLabel, aiDifficulty, duration } = config;
      const attrs = save.attrs;
      const posBonus = (G.data.CREATOR_OPTIONS.positions.find(p => p.id === save.player.position) || { bonus: {} }).bonus;
      const effAttr = k => Math.min(12, (attrs[k] || 1) + (posBonus[k] || 0));

      this.match = {
        save,
        homeTeam,
        awayTeam,
        roundLabel: roundLabel || 'مباراة ودية',
        aiDifficulty: aiDifficulty || 0.9,
        duration: duration || 120,
        elapsed: 0,
        goldenGoal: false,
        homeScore: 0,
        awayScore: 0,
        phase: 'kickoff', // kickoff | playing | goal | out | ended
        phaseTimer: 1.55,
        kickoffSide: 'home',
        restartInfo: null,
        scorerTeam: null,
        stats: {
          goals: 0,
          assists: 0,
          shots: 0,
          dribbles: 0,
          passes: 0,
          tacklesWon: 0
        },
        heroSkills: save.skills,
        skillCooldowns: { stepover: 0, roulette: 0, elastico: 0, rainbow: 0 },
        heroMaxSpeed: 10.6 + effAttr('pace') * 0.46,
        heroSprintMult: 1.32 + effAttr('pace') * 0.022,
        heroDribbleRating: effAttr('dribbling'),
        heroShootRating: effAttr('shooting'),
        heroStaminaMax: 100 + effAttr('stamina') * 12,
        heroStaminaRegen: 15 + effAttr('stamina') * 2.2,
        heroTackleReach: 2.3 + effAttr('tackling') * 0.14,
        onCompleteMeta: config.onCompleteMeta || null
      };

      // Build 5v5 squads (Home attacks -Z, Away attacks +Z)
      this.players = [];
      const makePlayer = (teamSide, teamObj, role, isHero, name, number, basePos, appearance) => {
        const isGK = role === 'GK';
        const rig = G.meshes.buildPlayerRig({
          team: teamObj,
          isGK,
          isHero,
          appearance: appearance || this._randomAppearance(),
          number,
          playerName: name
        });
        this.matchGroup.add(rig.root);

        const aiBase = teamObj.aiBase || 0.85;
        const speedBase = isHero
          ? this.match.heroMaxSpeed
          : (teamSide === 'away' ? 8.3 + aiBase * 1.45 * aiDifficulty : 8.8 + aiBase * 1.25);

        const p = {
          id: `${teamSide}_${role}_${number}`,
          teamSide,
          teamObj,
          role, // GK | DEF | MID | W | ST | CAM
          isHero,
          isGK,
          name,
          number,
          rig,
          pos: new THREE.Vector3(basePos.x, 0, basePos.z),
          homePos: new THREE.Vector3(basePos.x, 0, basePos.z),
          vel: new THREE.Vector3(),
          yaw: teamSide === 'home' ? 0 : Math.PI,
          turnRate: 0,
          speed: 0,
          maxSpeed: isHero ? speedBase * this.match.heroSprintMult : speedBase,
          baseSpeed: speedBase,
          stamina: isHero ? this.match.heroStaminaMax : 100,
          stunTimer: 0,
          tackleCooldown: 0,
          skillType: null,
          skillTimer: 0,
          skillDuration: 0,
          skillDir: 1,
          skillHitSet: new Set(),
          immunityTimer: 0,
          aiDecisionTimer: Math.random() * 0.35,
          celebrating: false,
          celebration: isHero ? save.player.celebration : 'jump',
          hasBall: false,
          isPassTarget: false,
          dribbleTouchTimer: 0
        };
        rig.root.position.copy(p.pos);
        rig.root.rotation.y = p.yaw;
        this.players.push(p);
        if (isHero) this.hero = p;
        return p;
      };

      const isEn = G.i18n.getLang() === 'en';
      const homeRoster = isEn ? homeTeam.rosterEn : homeTeam.roster;
      const awayRoster = isEn ? awayTeam.rosterEn : awayTeam.roster;
      // Home 5 players (YOU + 3 teammates + GK)
      const heroRole = save.player.position || 'ST';
      const heroStart = heroRole === 'ST' ? { x: 0, z: 3.5 } : heroRole === 'W' ? { x: 7.5, z: 4.5 } : { x: 0, z: 7.5 };
      makePlayer('home', homeTeam, heroRole, true, save.player.name, save.player.number || 10, heroStart, save.player);
      makePlayer('home', homeTeam, 'GK', false, homeRoster[4] || 'GK', 1, { x: 0, z: HALF_L - 2.6 });
      makePlayer('home', homeTeam, 'DEF', false, homeRoster[1] || 'DEF', 4, { x: -7.5, z: 21 });
      makePlayer('home', homeTeam, 'MID', false, homeRoster[2] || 'MID', 8, { x: 8.5, z: 16 });
      makePlayer(
        'home',
        homeTeam,
        heroRole === 'ST' ? 'W' : 'ST',
        false,
        homeRoster[3] || 'FWD',
        heroRole === 'ST' ? 7 : 9,
        { x: heroRole === 'ST' ? -9.5 : 0, z: heroRole === 'ST' ? 7.5 : 4.2 }
      );

      // Away 5 players
      makePlayer('away', awayTeam, 'GK', false, awayRoster[4] || 'GK', 1, { x: 0, z: -(HALF_L - 2.6) });
      makePlayer('away', awayTeam, 'DEF', false, awayRoster[1] || 'DEF', 5, { x: -7.0, z: -20 });
      makePlayer('away', awayTeam, 'DEF', false, awayRoster[2] || 'DEF', 4, { x: 7.5, z: -20 });
      makePlayer('away', awayTeam, 'MID', false, awayRoster[3] || 'MID', 6, { x: -8.5, z: -10 });
      makePlayer('away', awayTeam, 'ST', false, awayRoster[0] || 'FWD', 9, { x: 0, z: -5.5 });

      this._resetPositions('home');
      G.audio.setCrowdEnergy(0.75);
      G.audio.playWhistle('single');
      this._showBanner(
        this.match.roundLabel,
        `${G.i18n.pick(homeTeam, 'short', 'shortEn')}  ×  ${G.i18n.pick(awayTeam, 'short', 'shortEn')}`,
        G.i18n.t('kickoffSub')
      );
    }

    _randomAppearance() {
      const opts = G.data.CREATOR_OPTIONS;
      const pick = a => a[Math.floor(Math.random() * a.length)];
      return {
        skin: pick(opts.skinTones).hex,
        hairStyle: pick(opts.hairStyles).id,
        hairColor: pick(opts.hairColors.slice(0, 5)).hex,
        eyeColor: pick(opts.eyeColors).hex,
        beard: pick(opts.beards).id,
        boots: pick(opts.bootColors).hex,
        build: 'balanced',
        accessory: 'none'
      };
    }

    _resetPositions(kickoffSide) {
      this.ball.pos.set(0, this.ballObj.radius, 0);
      this.ball.vel.set(0, 0, 0);
      this.ball.spin = 0;
      this.ball.owner = null;
      this.ball.kickLock = 0;
      this.chargingShot = false;
      this.shotCharge = 0;

      this.players.forEach(p => {
        p.pos.copy(p.homePos);
        if (p.isHero && kickoffSide === 'home') {
          p.pos.set(0, 0, 1.35);
        } else if (p.teamSide === 'away' && p.role === 'ST' && kickoffSide === 'away') {
          p.pos.set(0, 0, -1.35);
        } else if (p.isHero && kickoffSide === 'away') {
          p.pos.set(0, 0, 8.2);
        }
        p.vel.set(0, 0, 0);
        p.yaw = p.teamSide === 'home' ? 0 : Math.PI;
        p.stunTimer = 0;
        p.skillType = null;
        p.skillTimer = 0;
        p.celebrating = false;
        p.hasBall = false;
        p.rig.tackleAnim = 0;
        p.rig.diveAnim = 0;
        p.rig.kickAnim = 0;
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
      });
    }

    togglePause() {
      if (this.mode !== 'match' || !this.match || this.match.phase === 'ended') return false;
      this.paused = !this.paused;
      this.keys = {};
      this.virtualMove.x = 0;
      this.virtualMove.z = 0;
      this.virtualSprint = false;
      this.chargingShot = false;
      this.shotCharge = 0;
      return this.paused;
    }

    /* ---------------- MOBILE VIRTUAL TOUCH API ---------------- */
    setVirtualMove(x, z) {
      this.virtualMove.x = Math.max(-1, Math.min(1, x));
      this.virtualMove.z = Math.max(-1, Math.min(1, z));
    }

    setVirtualSprint(active) {
      this.virtualSprint = !!active;
    }

    virtualShootStart() {
      if (this.mode !== 'match' || this.paused || !this.match || this.match.phase !== 'playing') return;
      G.audio.init();
      this._onShootStart();
    }

    virtualShootEnd() {
      if (this.chargingShot) this._onShootRelease();
    }

    virtualPass() {
      if (this.mode !== 'match' || this.paused || !this.match || this.match.phase !== 'playing') return;
      G.audio.init();
      this._onPassOrCall();
    }

    virtualTackle() {
      if (this.mode !== 'match' || this.paused || !this.match || this.match.phase !== 'playing') return;
      G.audio.init();
      this._onTackle();
    }

    cycleCamera() {
      const order = ['player', 'attack', 'wide'];
      const idx = (order.indexOf(this.camMode) + 1) % order.length;
      this.camMode = order[idx];
      const labels = {
        player: G.i18n.t('camPlayerName'),
        attack: G.i18n.t('camAttackName'),
        wide: G.i18n.t('camWideName')
      };
      if (this.onSkillCallout) this.onSkillCallout(`🎥 ${labels[this.camMode]}`);
      if (this.onCameraChange) this.onCameraChange(this.camMode);
      return this.camMode;
    }

    /* ---------------- PLAYER ACTIONS ---------------- */
    _onShootStart() {
      if (!this.hero || this.hero.stunTimer > 0) return;
      if (this.ball.owner === this.hero || this.ball.pos.distanceTo(this.hero.pos) < 2.2) {
        this.chargingShot = true;
        this.shotCharge = 0.08;
      } else {
        this._onTackle();
      }
    }

    _onShootRelease() {
      if (!this.chargingShot || !this.hero) return;
      this.chargingShot = false;
      const charge = Math.min(1, this.shotCharge);
      this.shotCharge = 0;

      const dist = this.ball.pos.distanceTo(this.hero.pos);
      if (this.ball.owner !== this.hero && dist > 2.65) return;

      this._executeShot(this.hero, charge);
    }

    _executeShot(p, charge = 0.65) {
      const goalZ = p.teamSide === 'home' ? -HALF_L : HALF_L;
      // Forward direction from player yaw
      const fwd = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      const toGoalCenter = new THREE.Vector3(0 - p.pos.x, 0, goalZ - p.pos.z).normalize();

      // Subtle assisted aiming toward open corner biased by player facing/input
      let targetX = 0;
      if (p.isHero) {
        const moveInput = this._getMoveInput();
        const aimBias = moveInput.x !== 0 ? moveInput.x : -Math.sin(p.yaw) * 0.6;
        targetX = Math.max(-GOAL_W * 0.44, Math.min(GOAL_W * 0.44, aimBias * GOAL_W * 0.48));
        // Over-charge slight scatter
        if (charge > 0.94) targetX += (Math.random() - 0.5) * 3.0;
      } else {
        targetX = (Math.random() - 0.5) * (GOAL_W * 0.72);
      }

      const aimDir = new THREE.Vector3(targetX - this.ball.pos.x, 0, goalZ - this.ball.pos.z).normalize();
      // Blend player facing with goal assist if facing roughly toward opponent half
      const dot = fwd.dot(toGoalCenter);
      const dir = dot > 0.15 ? aimDir.clone().lerp(fwd, 0.22).normalize() : fwd;

      const shootBonus = p.isHero ? (this.match.heroShootRating * 1.15) : 0;
      const power = (19 + charge * 18) + shootBonus * (0.55 + charge * 0.45);
      const lift = (2.1 + charge * 5.8) + (charge > 0.7 ? 1.2 : 0);

      this.ball.owner = null;
      p.hasBall = false;
      this.ball.lastAssistCandidate = (this.ball.lastTouch && this.ball.lastTouch !== p && this.ball.lastTouch.teamSide === p.teamSide)
        ? this.ball.lastTouch
        : null;
      this.ball.lastTouch = p;
      this.ball.kickLock = 0.24;
      this.ball.vel.set(dir.x * power, lift, dir.z * power);
      this.ball.spin = p.isHero ? (-Math.sin(p.yaw) * 7.5 * (0.5 + charge)) : 0;
      this.ball.trailTimer = charge > 0.55 ? 0.55 : 0.2;

      p.rig.kickAnim = 1.0;
      p.rig.kickSide = Math.random() < 0.5 ? 1 : -1;

      if (p.isHero) {
        this.match.stats.shots++;
        this.camShake = Math.max(this.camShake, 0.16 + charge * 0.24);
      }
      G.audio.playKick(0.55 + charge * 0.65);
      this._spawnBurst(this.ball.pos, 0xd8f3dc, 10, 6);
    }

    _onPassOrCall() {
      if (!this.hero || !this.match || this.hero.stunTimer > 0) return;

      // Case 1: Hero has the ball -> Smart pass to best teammate!
      if (this.ball.owner === this.hero || this.ball.pos.distanceTo(this.hero.pos) < 2.2) {
        const mates = this.players.filter(p => p.teamSide === 'home' && p !== this.hero && !p.isGK);
        const fwd = new THREE.Vector3(-Math.sin(this.hero.yaw), 0, -Math.cos(this.hero.yaw));
        let best = null;
        let bestScore = -999;
        mates.forEach(m => {
          const dVec = new THREE.Vector3().subVectors(m.pos, this.hero.pos);
          const dist = dVec.length();
          if (dist < 2.5) return;
          dVec.normalize();
          const align = fwd.dot(dVec);
          const score = align * 14 - dist * 0.22;
          if (score > bestScore) {
            bestScore = score;
            best = m;
          }
        });
        if (!best) best = mates[0];
        if (best) {
          this._executePass(this.hero, best);
          this.match.stats.passes++;
          if (this.onSkillCallout) this.onSkillCallout(G.i18n.t('calloutPass', { name: best.name }));
        }
        return;
      }

      // Case 2: Teammate has the ball -> Call for immediate pass to YOU!
      if (this.ball.owner && this.ball.owner.teamSide === 'home' && this.ball.owner !== this.hero) {
        this._executePass(this.ball.owner, this.hero);
        if (this.onSkillCallout) this.onSkillCallout(G.i18n.t('calloutCallPass'));
      }
    }

    _executePass(from, to) {
      const lead = to.vel.clone().multiplyScalar(0.32);
      const target = to.pos.clone().add(lead);
      const dir = new THREE.Vector3(target.x - this.ball.pos.x, 0, target.z - this.ball.pos.z);
      const dist = dir.length();
      dir.normalize();
      const speed = Math.max(15, Math.min(27, dist * 1.18 + 9));

      this.ball.owner = null;
      from.hasBall = false;
      this.ball.lastAssistCandidate = from;
      this.ball.lastTouch = from;
      this.ball.kickLock = 0.22;
      this.ball.vel.set(dir.x * speed, 1.1 + Math.min(2.2, dist * 0.05), dir.z * speed);
      this.ball.spin = 0;

      from.rig.kickAnim = 0.85;
      G.audio.playKick(0.45);
      this._spawnBurst(this.ball.pos, 0x99f6e4, 5, 3.5);
    }

    _onTackle() {
      const p = this.hero;
      if (!p || p.tackleCooldown > 0 || p.stunTimer > 0) return;

      p.tackleCooldown = 0.85;
      p.rig.tackleAnim = 1.0;
      const fwd = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      p.vel.addScaledVector(fwd, 9.5);
      G.audio.playTackle();
      this._spawnBurst(p.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0x40916c, 9, 4.5);

      const reach = this.match.heroTackleReach;
      if (this.ball.pos.distanceTo(p.pos) <= reach + 0.6) {
        if (this.ball.owner && this.ball.owner.teamSide === 'away') {
          if (this.ball.owner.immunityTimer <= 0) {
            const victim = this.ball.owner;
            victim.hasBall = false;
            victim.stunTimer = 0.7;
            this.ball.owner = p;
            p.hasBall = true;
            this.ball.lastTouch = p;
            this.match.stats.tacklesWon++;
            this.camShake = Math.max(this.camShake, 0.14);
            if (this.onSkillCallout) this.onSkillCallout(G.i18n.t('calloutTackleWin'));
            this._spawnBurst(this.ball.pos, 0xf5b942, 12, 6);
          }
        } else if (!this.ball.owner) {
          this.ball.owner = p;
          p.hasBall = true;
          this.ball.lastTouch = p;
        }
      }
    }

    triggerSkill(skillId) {
      if (!this.hero || !this.match || this.paused || this.match.phase !== 'playing') return;
      const def = G.data.SKILL_MOVES.find(s => s.id === skillId);
      if (!def) return;
      const lvl = this.match.heroSkills[skillId] || 0;
      if (lvl <= 0) {
        if (this.onSkillCallout) this.onSkillCallout(G.i18n.t('calloutSkillLocked', { name: G.i18n.pick(def, 'name', 'nameEn') }));
        return;
      }
      if (this.match.skillCooldowns[skillId] > 0) return;

      const p = this.hero;
      const distToBall = this.ball.pos.distanceTo(p.pos);
      if (this.ball.owner !== p && distToBall > 2.8) {
        if (this.onSkillCallout) this.onSkillCallout(G.i18n.t('calloutGetCloser'));
        return;
      }

      // Auto-secure possession cleanly for skill execution
      this.ball.owner = p;
      p.hasBall = true;
      this.ball.lastTouch = p;

      const dribReduction = 1 - Math.min(0.35, this.match.heroDribbleRating * 0.032);
      const lvlCd = 1 - (lvl - 1) * 0.14;
      this.match.skillCooldowns[skillId] = def.baseCooldown * dribReduction * lvlCd;

      const dur = skillId === 'rainbow' ? 0.62 : skillId === 'roulette' ? 0.54 : 0.46;
      p.skillType = skillId;
      p.skillTimer = dur;
      p.skillDuration = dur;
      p.skillDir = Math.random() < 0.5 ? 1 : -1;
      p.skillHitSet = new Set();
      p.immunityTimer = dur + 0.28 + lvl * 0.08;

      const fwd = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      const right = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
      const burst = def.burstSpeed + lvl * 1.1;

      if (skillId === 'stepover') {
        p.vel.copy(fwd).multiplyScalar(burst).addScaledVector(right, p.skillDir * 3.8);
      } else if (skillId === 'roulette') {
        p.vel.copy(fwd).multiplyScalar(burst);
      } else if (skillId === 'elastico') {
        p.vel.copy(fwd).multiplyScalar(burst).addScaledVector(right, -p.skillDir * 4.2);
      } else if (skillId === 'rainbow') {
        // Real 3D parabolic flick HIGH OVER defender's head!
        this.ball.owner = null;
        p.hasBall = false;
        this.ball.kickLock = 0.42;
        this.ball.vel.set(fwd.x * (10.4 + lvl * 0.7), 10.6 + lvl * 0.45, fwd.z * (10.4 + lvl * 0.7));
        this.ball.trailTimer = 0.75;
        p.vel.copy(fwd).multiplyScalar(burst * 0.94);
      }

      // Check immediate stun cone against opponents
      const radius = def.stunRadius + (lvl - 1) * 0.9;
      const stunDur = def.stunDuration + (lvl - 1) * 0.28;
      let beatenCount = 0;
      this.players.forEach(opp => {
        if (opp.teamSide !== 'away' || opp.isGK) return;
        const dist = opp.pos.distanceTo(p.pos);
        if (dist <= radius && !p.skillHitSet.has(opp.id)) {
          p.skillHitSet.add(opp.id);
          opp.stunTimer = stunDur;
          opp.vel.multiplyScalar(0.15);
          beatenCount++;
          this._spawnBurst(opp.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xffd978, 12, 5.5);
        }
      });

      this._spawnBurst(p.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xf5b942, 16, 7);
      const skillName = G.i18n.pick(def, 'name', 'nameEn');
      if (beatenCount > 0) {
        this.match.stats.dribbles += beatenCount;
        this.hitStop = 0.045;
        this.camShake = Math.max(this.camShake, 0.2);
        G.audio.playSkill(true);
        const msg = beatenCount > 1
          ? G.i18n.t('calloutDribbleMulti', { n: beatenCount })
          : G.i18n.t('calloutDribbleSingle', { name: skillName });
        if (this.onSkillCallout) this.onSkillCallout(msg);
      } else {
        G.audio.playSkill(false);
        if (this.onSkillCallout) this.onSkillCallout(`${def.icon} ${skillName}`);
      }
    }

    _spawnBurst(origin, colorHex, count = 10, speed = 5) {
      let mat = this._pMatCache.get(colorHex);
      if (!mat) {
        mat = new THREE.MeshBasicMaterial({ color: colorHex });
        this._pMatCache.set(colorHex, mat);
      }
      for (let i = 0; i < count; i++) {
        if (this.particles.length > 160) break;
        const m = new THREE.Mesh(this.pGeo, mat);
        m.position.copy(origin);
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.4 + Math.random() * 0.75);
        const vel = new THREE.Vector3(Math.cos(ang) * spd, 2.2 + Math.random() * 4.2, Math.sin(ang) * spd);
        const sc = 0.6 + Math.random() * 0.85;
        m.scale.setScalar(sc);
        this.particleGroup.add(m);
        this.particles.push({ mesh: m, vel, life: 0.45 + Math.random() * 0.45, maxLife: 0.9, gravity: 11.5 });
      }
    }

    _spawnConfetti(origin, colors, count = 58) {
      for (let i = 0; i < count; i++) {
        const col = colors[i % colors.length];
        let mat = this._cMatCache.get(col);
        if (!mat) {
          mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
          this._cMatCache.set(col, mat);
        }
        const m = new THREE.Mesh(this.confettiGeo, mat);
        m.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 2, (Math.random() - 0.5) * 4));
        const vel = new THREE.Vector3((Math.random() - 0.5) * 12, 6 + Math.random() * 9, (Math.random() - 0.5) * 12);
        this.particleGroup.add(m);
        this.particles.push({ mesh: m, vel, life: 2.2 + Math.random() * 1.4, maxLife: 3.6, gravity: 5.5, spin: true });
      }
    }

    /* ---------------- HELPERS ---------------- */
    _getMoveInput() {
      let x = this.virtualMove.x;
      let z = this.virtualMove.z;
      if (this.keys.KeyW || this.keys.ArrowUp) z += 1;
      if (this.keys.KeyS || this.keys.ArrowDown) z -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) x += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) x -= 1;
      const len = Math.hypot(x, z);
      if (len > 1) { x /= len; z /= len; }
      return { x, z };
    }

    _lerpAngle(cur, target, t) {
      let diff = target - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return cur + diff * t;
    }

    _showBanner(kicker, title, sub) {
      if (this.onBanner) this.onBanner(kicker, title, sub);
    }

    /* ---------------- MAIN LOOP ---------------- */
    _loop(now) {
      this._rafId = requestAnimationFrame(t => this._loop(t));
      const rawDt = (now - this._lastFrame) / 1000;
      this._lastFrame = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.time += dt;

      if (this.mode === 'showcase') {
        this._updateShowcase(dt);
      } else if (this.mode === 'match') {
        if (!this.paused) {
          if (this.hitStop > 0) {
            this.hitStop -= dt;
          } else {
            this._updateMatch(dt);
          }
        }
        this._updateMatchCamera(dt);
        if (this.onHudUpdate && this.match) this.onHudUpdate(this);
      }

      this._updateParticles(dt);
      this.crowdExcite = Math.max(0, this.crowdExcite - dt * 0.45);
      this.stadium.update(this.time, this.crowdExcite);
      this.renderer.render(this.scene, this.camera);
    }

    _updateShowcase(dt) {
      this.showcaseTime += dt;
      if (this.showcaseAutoSpin) {
        this.showcaseTargetYaw += dt * 0.34;
      }
      this.showcaseYaw += (this.showcaseTargetYaw - this.showcaseYaw) * Math.min(1, dt * 8);

      if (this.showcaseHeroRig) {
        this.showcaseHeroRig.root.rotation.y = this.showcaseYaw;
        G.meshes.animatePlayerRig(this.showcaseHeroRig, {
          speed: 0,
          time: this.showcaseTime,
          isHero: false
        }, dt);
      }

      // Gently bounce showcase ball beside feet
      const by = this.ballObj.radius + Math.abs(Math.sin(this.showcaseTime * 2.2)) * 0.16;
      this.ballObj.group.position.y = by;
      this.ballObj.mesh.rotation.y += dt * 0.8;

      // Camera target offset cleanly to the open side in BOTH RTL (-X) & LTR (+X)!
      // On narrow mobile portrait screens, center the player above the bottom panel.
      let camPos, lookAt;
      const isNarrow = window.innerWidth <= 820;
      const sideSign = G.i18n.getLang() === 'en' ? 1 : -1;
      const xShift = (!isNarrow && this.showHeroOffset) ? sideSign * 1.45 : 0;
      const yShift = isNarrow && this.showHeroOffset ? -0.35 : 0;
      if (this.showcasePreset === 'face') {
        camPos = new THREE.Vector3(xShift + 0.12, 1.84 + yShift, -2.15);
        lookAt = new THREE.Vector3(xShift, 1.66 + yShift, 0);
      } else if (this.showcasePreset === 'back') {
        camPos = new THREE.Vector3(xShift, 1.82 + yShift, -3.75);
        lookAt = new THREE.Vector3(xShift, 1.38 + yShift, 0);
      } else {
        camPos = new THREE.Vector3(xShift + 0.55, 1.98 + yShift, isNarrow ? -5.15 : -4.75);
        lookAt = new THREE.Vector3(xShift, 1.2 + yShift, 0);
      }
      this.camera.position.lerp(camPos, Math.min(1, dt * 6));
      this.camera.lookAt(lookAt);
    }

    _updateMatch(dt) {
      const m = this.match;
      if (!m) return;

      // Decay skill cooldowns
      Object.keys(m.skillCooldowns).forEach(k => {
        if (m.skillCooldowns[k] > 0) m.skillCooldowns[k] = Math.max(0, m.skillCooldowns[k] - dt);
      });

      // Match phases
      if (m.phase === 'kickoff') {
        m.phaseTimer -= dt;
        if (m.phaseTimer <= 0) {
          m.phase = 'playing';
          this._showBanner('', '', '');
        }
        this._animateAll(dt);
        return;
      }

      if (m.phase === 'goal') {
        m.phaseTimer -= dt;
        this._updateBallPhysics(dt);
        this._animateAll(dt);
        if (m.phaseTimer <= 0) {
          if (m.goldenGoal) {
            this._finishMatch();
          } else {
            this._resetPositions(m.scorerTeam === 'home' ? 'away' : 'home');
            m.phase = 'kickoff';
            m.phaseTimer = 1.2;
            G.audio.playWhistle('single');
          }
        }
        return;
      }

      if (m.phase === 'out') {
        m.phaseTimer -= dt;
        this._animateAll(dt);
        if (m.phaseTimer <= 0) {
          this._executeRestart();
          m.phase = 'playing';
        }
        return;
      }

      if (m.phase === 'ended') {
        this._animateAll(dt);
        return;
      }

      // Playing phase clock
      m.elapsed += dt;
      if (!m.goldenGoal && m.elapsed >= m.duration) {
        if (m.homeScore === m.awayScore) {
          m.goldenGoal = true;
          this._showBanner(G.i18n.t('bannerGoldenKicker'), G.i18n.t('bannerGoldenTitle'), G.i18n.t('bannerGoldenSub'));
          G.audio.playWhistle('double');
          setTimeout(() => { if (this.match && this.match.phase === 'playing') this._showBanner('', '', ''); }, 2100);
        } else {
          this._finishMatch();
          return;
        }
      }

      // Shot charge bar
      if (this.chargingShot) {
        this.shotCharge = Math.min(1, this.shotCharge + dt * 1.48);
      }

      // Update Hero + AI Players
      this.players.forEach(p => {
        if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
        if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
        if (p.immunityTimer > 0) p.immunityTimer = Math.max(0, p.immunityTimer - dt);
        if (p.skillTimer > 0) {
          p.skillTimer -= dt;
          if (p.skillTimer <= 0) p.skillType = null;
        }
        p.isPassTarget = false;

        if (p.isHero) this._updateHero(p, dt);
        else if (p.isGK) this._updateGoalkeeper(p, dt);
        else this._updateAIPlayer(p, dt);

        // Keep players inside outer pitch bounds
        p.pos.x = Math.max(-HALF_W - 1.2, Math.min(HALF_W + 1.2, p.pos.x));
        p.pos.z = Math.max(-HALF_L - 1.2, Math.min(HALF_L + 1.2, p.pos.z));
      });

      // Soft player-to-player collision separation
      for (let i = 0; i < this.players.length; i++) {
        for (let j = i + 1; j < this.players.length; j++) {
          const a = this.players[i];
          const b = this.players[j];
          const dx = b.pos.x - a.pos.x;
          const dz = b.pos.z - a.pos.z;
          const d = Math.hypot(dx, dz);
          const minD = 1.02;
          if (d > 0.001 && d < minD) {
            const push = (minD - d) * 0.5;
            const nx = dx / d;
            const nz = dz / d;
            a.pos.x -= nx * push;
            a.pos.z -= nz * push;
            b.pos.x += nx * push;
            b.pos.z += nz * push;
          }
        }
      }

      // Highlight nearest open teammate for F pass
      if (this.ball.owner === this.hero) {
        const mates = this.players.filter(p => p.teamSide === 'home' && p !== this.hero && !p.isGK);
        const fwd = new THREE.Vector3(-Math.sin(this.hero.yaw), 0, -Math.cos(this.hero.yaw));
        let best = null, bs = -999;
        mates.forEach(mt => {
          const dv = new THREE.Vector3().subVectors(mt.pos, this.hero.pos);
          const dist = dv.length();
          dv.normalize();
          const sc = fwd.dot(dv) * 14 - dist * 0.22;
          if (sc > bs) { bs = sc; best = mt; }
        });
        if (best) best.isPassTarget = true;
      }

      // Ball physics & possession
      this._updateBallPhysics(dt);

      // Dynamic state pill hint
      if (this.onStatePill) {
        if (this.ball.owner === this.hero) this.onStatePill(G.i18n.t('stateHasBall'));
        else if (this.ball.owner && this.ball.owner.teamSide === 'home') this.onStatePill(G.i18n.t('stateMateBall', { name: this.ball.owner.name }));
        else if (this.ball.owner && this.ball.owner.teamSide === 'away') this.onStatePill(G.i18n.t('stateOppBall'));
        else this.onStatePill(G.i18n.t('stateLooseBall'));
      }

      this._animateAll(dt);
    }

    _updateHero(p, dt) {
      if (p.stunTimer > 0) {
        p.vel.multiplyScalar(Math.max(0, 1 - dt * 5));
        p.pos.addScaledVector(p.vel, dt);
        p.speed = p.vel.length();
        return;
      }

      const inp = this._getMoveInput();
      const inpMag = Math.hypot(inp.x, inp.z);
      const sprinting = !!(this.keys.ShiftLeft || this.keys.ShiftRight || this.virtualSprint) && inpMag > 0.08 && p.stamina > 6;

      if (sprinting && p.skillTimer <= 0) {
        p.stamina = Math.max(0, p.stamina - dt * 24);
      } else {
        p.stamina = Math.min(this.match.heroStaminaMax, p.stamina + dt * this.match.heroStaminaRegen);
      }

      // During skill move burst, let velocity carry smoothly while allowing slight steering
      if (p.skillTimer > 0) {
        p.pos.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(Math.max(0, 1 - dt * 1.4));
        p.speed = p.vel.length();
        // Continuous stun sweep during spin/cut!
        const def = G.data.SKILL_MOVES.find(s => s.id === p.skillType);
        if (def) {
          const lvl = this.match.heroSkills[p.skillType] || 1;
          const radius = def.stunRadius * 0.92 + (lvl - 1) * 0.7;
          this.players.forEach(opp => {
            if (opp.teamSide !== 'away' || opp.isGK || p.skillHitSet.has(opp.id)) return;
            if (opp.pos.distanceTo(p.pos) <= radius) {
              p.skillHitSet.add(opp.id);
              opp.stunTimer = def.stunDuration + (lvl - 1) * 0.25;
              this.match.stats.dribbles++;
              this._spawnBurst(opp.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xffd978, 10, 5);
              G.audio.playSkill(true);
              if (this.onSkillCallout) this.onSkillCallout(G.i18n.t('calloutBrokeDef', { name: G.i18n.pick(def, 'short', 'shortEn') }));
            }
          });
        }
        return;
      }

      // Camera-relative movement direction
      const camFwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const camRight = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      const wishDir = new THREE.Vector3()
        .addScaledVector(camFwd, inp.z)
        .addScaledVector(camRight, inp.x);
      // Preserve analog stick magnitude (0..1) while clamping diagonal keyboard to 1
      const wishMag = Math.min(1, wishDir.length());
      if (wishMag > 0.001) wishDir.normalize();

      const hasBallFactor = p.hasBall ? (0.89 + this.match.heroDribbleRating * 0.009) : 1.0;
      const targetMax = this.match.heroMaxSpeed * (sprinting ? this.match.heroSprintMult : 1.0) * hasBallFactor * wishMag;
      const targetVel = wishDir.multiplyScalar(targetMax);

      // Silky-smooth acceleration & deceleration tuned by Dribbling agility
      const accel = wishDir.lengthSq() > 0.001 ? (10.5 + this.match.heroDribbleRating * 0.65) : 9.2;
      p.vel.lerp(targetVel, Math.min(1, dt * accel));
      p.pos.addScaledVector(p.vel, dt);
      p.speed = Math.hypot(p.vel.x, p.vel.z);

      // Smooth facing & banking lean
      if (p.speed > 0.45) {
        const targetYaw = Math.atan2(-p.vel.x, -p.vel.z);
        const prevYaw = p.yaw;
        p.yaw = this._lerpAngle(p.yaw, targetYaw, Math.min(1, dt * (10 + this.match.heroDribbleRating * 0.7)));
        let dy = p.yaw - prevYaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        p.turnRate = dy / dt;
      } else {
        p.turnRate *= 0.85;
      }

      // Turf puffs when sprinting
      if (sprinting && Math.random() < dt * 9) {
        this._spawnBurst(new THREE.Vector3(p.pos.x, 0.08, p.pos.z), 0x3b8c58, 1, 2.1);
      }
    }

    _updateGoalkeeper(gk, dt) {
      const ownGoalZ = gk.teamSide === 'home' ? HALF_L - 2.3 : -(HALF_L - 2.3);
      const targetX = Math.max(-GOAL_W * 0.48, Math.min(GOAL_W * 0.48, this.ball.pos.x * 0.68));
      const ballDist = this.ball.pos.distanceTo(gk.pos);
      const targetZ = ownGoalZ + (gk.teamSide === 'home' ? -1 : 1) * (ballDist < 12 ? 2.1 : 0.4);

      const moveTo = new THREE.Vector3(targetX, 0, targetZ);
      const diff = moveTo.sub(gk.pos);
      diff.y = 0;
      const dist = diff.length();
      const speed = gk.teamSide === 'away' ? 6.4 + this.match.aiDifficulty * 1.4 : 7.0;
      if (dist > 0.15) {
        diff.normalize();
        gk.vel.lerp(diff.multiplyScalar(Math.min(speed, dist * 4)), Math.min(1, dt * 8));
      } else {
        gk.vel.multiplyScalar(0.8);
      }
      gk.pos.addScaledVector(gk.vel, dt);
      gk.speed = gk.vel.length();
      gk.yaw = Math.atan2(-(this.ball.pos.x - gk.pos.x), -(this.ball.pos.z - gk.pos.z));

      // Save / Dive check on incoming shot!
      const incoming = gk.teamSide === 'home' ? this.ball.vel.z > 6 : this.ball.vel.z < -6;
      const saveReach = gk.teamSide === 'away' ? 1.55 + this.match.aiDifficulty * 0.35 : 1.7;
      if (incoming && ballDist < saveReach + 1.5 && this.ball.pos.y < GOAL_H + 0.4 && gk.rig.diveAnim <= 0.1) {
        const dx = this.ball.pos.x - gk.pos.x;
        gk.rig.diveDir = dx >= 0 ? -1 : 1;
        gk.rig.diveAnim = 1.0;
        if (Math.abs(dx) < saveReach && Math.abs(this.ball.pos.z - gk.pos.z) < 2.2) {
          // Deflected or caught!
          const dirOut = gk.teamSide === 'home' ? -1 : 1;
          this.ball.vel.set((Math.random() - 0.5) * 14, 3.2, dirOut * (14 + Math.random() * 5));
          this.ball.owner = null;
          this.ball.lastTouch = gk;
          this.ball.kickLock = 0.35;
          G.audio.playKick(0.75);
          this._spawnBurst(this.ball.pos, 0xffffff, 8, 5);
          if (this.onSkillCallout && gk.teamSide === 'away') this.onSkillCallout(G.i18n.t('calloutGkSave'));
        }
      }

      // If GK holds ball -> distribute cleanly to teammate!
      if (this.ball.owner === gk) {
        gk.aiDecisionTimer -= dt;
        if (gk.aiDecisionTimer <= 0) {
          gk.aiDecisionTimer = 0.65;
          const mates = this.players.filter(m => m.teamSide === gk.teamSide && m !== gk);
          const pick = mates[Math.floor(Math.random() * mates.length)];
          if (pick) this._executePass(gk, pick);
        }
      }
    }

    _updateAIPlayer(p, dt) {
      if (p.stunTimer > 0) {
        p.vel.multiplyScalar(Math.max(0, 1 - dt * 5));
        p.pos.addScaledVector(p.vel, dt);
        p.speed = p.vel.length();
        return;
      }

      const isHome = p.teamSide === 'home';
      const atkSign = isHome ? -1 : 1; // Home attacks -Z, Away attacks +Z
      const oppGoalZ = atkSign * HALF_L;
      const distBall = this.ball.pos.distanceTo(p.pos);
      const teamHasBall = this.ball.owner && this.ball.owner.teamSide === p.teamSide;
      const diffScale = isHome ? 1.0 : this.match.aiDifficulty;

      let target = p.homePos.clone();
      let desiredSpeed = p.baseSpeed;

      if (this.ball.owner === p) {
        // Carrying the ball!
        p.aiDecisionTimer -= dt;
        const distGoal = Math.hypot(p.pos.x, oppGoalZ - p.pos.z);

        if (isHome) {
          // Teammate looks to pass to YOU or shoot if open near goal!
          if (distGoal < 19 && Math.random() < dt * 1.4) {
            this._executeShot(p, 0.58 + Math.random() * 0.25);
            return;
          }
          if (p.aiDecisionTimer <= 0) {
            p.aiDecisionTimer = 0.8 + Math.random() * 0.6;
            const dHero = p.pos.distanceTo(this.hero.pos);
            if (dHero < 28 && dHero > 4 && Math.random() < 0.72) {
              this._executePass(p, this.hero);
              return;
            }
          }
          target.set(p.pos.x * 0.6, 0, oppGoalZ + 8);
        } else {
          // Away attacker drives toward goal, passes or shoots!
          if (distGoal < 21 && Math.random() < dt * (0.9 + diffScale * 0.7)) {
            this._executeShot(p, 0.52 + Math.random() * 0.35);
            return;
          }
          if (p.aiDecisionTimer <= 0) {
            p.aiDecisionTimer = 0.9 + Math.random() * 0.7;
            // Check nearest home defender pressing
            const closestOpp = this.players.find(h => h.teamSide === 'home' && h.pos.distanceTo(p.pos) < 4.5);
            if (closestOpp && Math.random() < 0.45) {
              const mates = this.players.filter(m => m.teamSide === 'away' && m !== p && !m.isGK);
              const mate = mates[Math.floor(Math.random() * mates.length)];
              if (mate) {
                this._executePass(p, mate);
                return;
              }
            }
          }
          target.set(Math.sin(this.time * 1.1 + p.number) * 6, 0, oppGoalZ - 6);
        }
        desiredSpeed *= 0.9;
      } else {
        // Without ball: determine closest outfield chaser on this team
        const outfieldMates = this.players.filter(m => m.teamSide === p.teamSide && !m.isGK && !m.isHero);
        let closestChaser = null, minD = 999;
        outfieldMates.forEach(m => {
          const d = m.pos.distanceTo(this.ball.pos);
          if (d < minD) { minD = d; closestChaser = m; }
        });

        const shouldChase = !teamHasBall && p === closestChaser && (!isHome || this.hero.pos.distanceTo(this.ball.pos) > 5.5);

        if (shouldChase) {
          target.set(this.ball.pos.x, 0, this.ball.pos.z);
          desiredSpeed *= isHome ? 0.96 : (0.86 + diffScale * 0.14);

          // Attempt tackle on opponent carrier
          if (this.ball.owner && this.ball.owner.teamSide !== p.teamSide && distBall < 2.25 && p.tackleCooldown <= 0) {
            if (this.ball.owner.immunityTimer <= 0) {
              p.tackleCooldown = 1.65 / Math.max(0.7, diffScale);
              if (Math.random() < (isHome ? 0.48 : 0.34 * diffScale)) {
                const victim = this.ball.owner;
                victim.hasBall = false;
                victim.stunTimer = victim.isHero ? 0.45 : 0.6;
                this.ball.owner = p;
                p.hasBall = true;
                this.ball.lastTouch = p;
                p.rig.tackleAnim = 0.85;
                G.audio.playTackle();
                if (victim.isHero && this.onSkillCallout) this.onSkillCallout(G.i18n.t('calloutDispossessed'));
              }
            }
          }
        } else {
          // Tactical formation positioning shifting with ball Z
          const ballShiftZ = this.ball.pos.z * 0.48;
          const ballShiftX = this.ball.pos.x * 0.25;
          if (p.role === 'DEF') {
            target.set(p.homePos.x + ballShiftX, 0, Math.max(-HALF_L + 10, Math.min(HALF_L - 10, p.homePos.z * 0.72 + ballShiftZ)));
          } else {
            const forwardPush = teamHasBall ? atkSign * 9.5 : atkSign * -3.5;
            target.set(p.homePos.x + ballShiftX, 0, Math.max(-HALF_L + 11, Math.min(HALF_L - 11, ballShiftZ + forwardPush)));
          }
          desiredSpeed *= 0.85;
        }
      }

      const moveVec = new THREE.Vector3(target.x - p.pos.x, 0, target.z - p.pos.z);
      const dist = moveVec.length();
      if (dist > 0.35) {
        moveVec.normalize();
        p.vel.lerp(moveVec.multiplyScalar(Math.min(desiredSpeed, dist * 3.0)), Math.min(1, dt * 6.5));
      } else {
        p.vel.multiplyScalar(Math.max(0, 1 - dt * 6));
      }
      p.pos.addScaledVector(p.vel, dt);
      p.speed = Math.hypot(p.vel.x, p.vel.z);

      if (p.speed > 0.4) {
        p.yaw = this._lerpAngle(p.yaw, Math.atan2(-p.vel.x, -p.vel.z), Math.min(1, dt * 7.5));
      }
    }

    _updateBallPhysics(dt) {
      const b = this.ball;
      const r = this.ballObj.radius;

      if (b.kickLock > 0) b.kickLock = Math.max(0, b.kickLock - dt);
      if (b.trailTimer > 0) {
        b.trailTimer = Math.max(0, b.trailTimer - dt);
        if (Math.random() < dt * 28) {
          this._spawnBurst(b.pos, 0xffd978, 1, 1.2);
        }
      }

      if (b.owner) {
        const p = b.owner;
        // Authentic soft-tether dribble slightly in front of boots!
        const leadDist = p.isHero
          ? Math.max(0.86, 0.94 + p.speed * 0.042 - this.match.heroDribbleRating * 0.025)
          : 1.05;
        const targetPos = new THREE.Vector3(
          p.pos.x - Math.sin(p.yaw) * leadDist,
          r,
          p.pos.z - Math.cos(p.yaw) * leadDist
        );
        b.pos.lerp(targetPos, Math.min(1, dt * 18));
        b.vel.copy(p.vel);

        // Soft dribble touch audio & spin
        if (p.speed > 1.8) {
          p.dribbleTouchTimer -= dt;
          if (p.dribbleTouchTimer <= 0) {
            p.dribbleTouchTimer = 0.28 + Math.random() * 0.14;
            if (p.isHero) G.audio.playDribble();
          }
          this.ballObj.mesh.rotation.x -= p.speed * dt * 2.2;
        }

        // Check goal line while carrying into goal
        this._checkGoalsAndBounds();
        this._syncBallMesh();
        return;
      }

      // Free ball physics!
      // Gravity
      b.vel.y -= 20.5 * dt;

      // Magnus curve spin on XZ plane
      if (Math.abs(b.spin) > 0.05) {
        const perpX = -b.vel.z;
        const perpZ = b.vel.x;
        const pLen = Math.hypot(perpX, perpZ) || 1;
        b.vel.x += (perpX / pLen) * b.spin * dt * 1.1;
        b.vel.z += (perpZ / pLen) * b.spin * dt * 1.1;
        b.spin *= Math.max(0, 1 - dt * 1.2);
      }

      b.pos.addScaledVector(b.vel, dt);

      // Ground bounce & turf rolling friction
      if (b.pos.y <= r) {
        b.pos.y = r;
        if (b.vel.y < -2.4) {
          b.vel.y = -b.vel.y * 0.52;
        } else {
          b.vel.y = 0;
        }
        const drag = Math.max(0, 1 - dt * 1.85);
        b.vel.x *= drag;
        b.vel.z *= drag;
      } else {
        // Air drag
        b.vel.x *= Math.max(0, 1 - dt * 0.38);
        b.vel.z *= Math.max(0, 1 - dt * 0.38);
      }

      // Visual spin rotation
      const spdXZ = Math.hypot(b.vel.x, b.vel.z);
      if (spdXZ > 0.1) {
        const axis = new THREE.Vector3(b.vel.z, 0, -b.vel.x).normalize();
        this.ballObj.mesh.rotateOnWorldAxis(axis, (spdXZ / r) * dt * 0.6);
      }

      // Goalposts & Crossbar collisions (North & South)
      [-HALF_L, HALF_L].forEach(zLine => {
        if (Math.abs(b.pos.z - zLine) < r + 0.25 && b.pos.y < GOAL_H + r + 0.15) {
          [-GOAL_W / 2, GOAL_W / 2].forEach(px => {
            const dPost = Math.hypot(b.pos.x - px, b.pos.z - zLine);
            if (dPost < r + 0.18) {
              const nx = (b.pos.x - px) / (dPost || 1);
              const nz = (b.pos.z - zLine) / (dPost || 1);
              b.vel.x = nx * Math.max(8, Math.abs(b.vel.x) * 0.85);
              b.vel.z = nz * Math.max(8, Math.abs(b.vel.z) * 0.85);
              b.pos.x = px + nx * (r + 0.2);
              b.pos.z = zLine + nz * (r + 0.2);
              G.audio.playPost();
              this.camShake = Math.max(this.camShake, 0.28);
            }
          });
          // Crossbar
          if (Math.abs(b.pos.x) < GOAL_W / 2 && Math.abs(b.pos.y - GOAL_H) < r + 0.18) {
            b.vel.y = -Math.abs(b.vel.y) * 0.72;
            b.vel.z *= -0.78;
            b.pos.y = GOAL_H - r - 0.16;
            G.audio.playPost();
            this.camShake = Math.max(this.camShake, 0.28);
          }
        }
      });

      // Player pickup check when ball is low & unlocked
      if (b.kickLock <= 0 && b.pos.y < 1.55 && this.match.phase === 'playing') {
        let picker = null;
        let minDist = 1.38;
        this.players.forEach(p => {
          if (p.stunTimer > 0) return;
          const d = Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
          if (d < minDist) { minDist = d; picker = p; }
        });
        if (picker) {
          if (b.owner) b.owner.hasBall = false;
          b.owner = picker;
          picker.hasBall = true;
          b.lastTouch = picker;
          b.pos.y = r;
          b.vel.set(0, 0, 0);
        }
      }

      this._checkGoalsAndBounds();
      this._syncBallMesh();
    }

    _checkGoalsAndBounds() {
      const m = this.match;
      const b = this.ball;
      if (m.phase === 'goal') {
        // Keep ball bouncing inside net!
        if (Math.abs(b.pos.z) > HALF_L + GOAL_D - 0.4) {
          b.pos.z = Math.sign(b.pos.z) * (HALF_L + GOAL_D - 0.4);
          b.vel.z *= -0.25;
        }
        if (Math.abs(b.pos.x) > GOAL_W / 2 - 0.35) {
          b.pos.x = Math.sign(b.pos.x) * (GOAL_W / 2 - 0.35);
          b.vel.x *= -0.25;
        }
        return;
      }
      if (m.phase !== 'playing') return;

      // GOAL CHECK!
      if (Math.abs(b.pos.x) < GOAL_W / 2 - 0.12 && b.pos.y < GOAL_H) {
        if (b.pos.z < -HALF_L - 0.15) {
          this._scoreGoal('home');
          return;
        }
        if (b.pos.z > HALF_L + 0.15) {
          this._scoreGoal('away');
          return;
        }
      }

      // OUT OF BOUNDS (sidelines / endlines) -> quick snappy restart!
      if (Math.abs(b.pos.x) > HALF_W + 0.65 || Math.abs(b.pos.z) > HALF_L + 0.85) {
        m.phase = 'out';
        m.phaseTimer = 0.72;
        const sideOut = b.lastTouch && b.lastTouch.teamSide === 'home' ? 'away' : 'home';
        const rx = Math.max(-HALF_W + 1.5, Math.min(HALF_W - 1.5, b.pos.x));
        const rz = Math.max(-HALF_L + 2.5, Math.min(HALF_L - 2.5, b.pos.z));
        m.restartInfo = { side: sideOut, x: rx, z: rz };
        b.owner = null;
        b.vel.set(0, 0, 0);
        G.audio.playWhistle('single');
        const label = Math.abs(b.pos.z) > HALF_L + 0.5 ? G.i18n.t('calloutGoalKick') : G.i18n.t('calloutThrowIn');
        if (this.onSkillCallout) this.onSkillCallout(label);
      }
    }

    _executeRestart() {
      const info = this.match.restartInfo;
      if (!info) return;
      this.ball.pos.set(info.x, this.ballObj.radius, info.z);
      this.ball.vel.set(0, 0, 0);
      this.ball.kickLock = 0.2;

      // Hand ball directly to nearest player on restart side for instant action
      const candidates = this.players.filter(p => p.teamSide === info.side);
      let taker = candidates[0], minD = 999;
      candidates.forEach(c => {
        const d = Math.hypot(c.pos.x - info.x, c.pos.z - info.z);
        if (d < minD) { minD = d; taker = c; }
      });
      if (taker) {
        taker.pos.set(info.x, 0, info.z);
        taker.yaw = info.side === 'home' ? 0 : Math.PI;
        this.ball.owner = taker;
        taker.hasBall = true;
      }
    }

    _scoreGoal(scoringTeam) {
      const m = this.match;
      m.phase = 'goal';
      m.phaseTimer = 2.6;
      m.scorerTeam = scoringTeam;
      this.ball.owner = null;
      this.players.forEach(p => { p.hasBall = false; });

      const scorer = this.ball.lastTouch;
      if (scoringTeam === 'home') {
        m.homeScore++;
        this.stadium.netNorth.ripple = 1.0;
        this.crowdExcite = 1.0;
        if (scorer && scorer.isHero) m.stats.goals++;
        if (this.ball.lastAssistCandidate && this.ball.lastAssistCandidate.isHero && scorer !== this.ball.lastAssistCandidate) {
          m.stats.assists++;
        }
        this.hero.celebrating = true;
        this._spawnConfetti(
          new THREE.Vector3(0, 2, -HALF_L),
          [0xf5b942, 0x10b981, 0xffffff, new THREE.Color(m.homeTeam.primary).getHex()],
          72
        );
        G.audio.playGoalRoar(true);
        const name = scorer && scorer.teamSide === 'home' ? scorer.name : G.i18n.pick(m.homeTeam, 'short', 'shortEn');
        this._showBanner(
          m.goldenGoal ? G.i18n.t('bannerGoldenGoalKicker') : G.i18n.pick(m.homeTeam, 'name', 'nameEn'),
          G.i18n.t('bannerGoalTitle'),
          G.i18n.t('bannerScorer', { name })
        );
      } else {
        m.awayScore++;
        this.stadium.netSouth.ripple = 1.0;
        this.crowdExcite = 0.55;
        G.audio.playGoalRoar(false);
        const name = scorer && scorer.teamSide === 'away' ? scorer.name : G.i18n.pick(m.awayTeam, 'short', 'shortEn');
        this._showBanner(
          G.i18n.pick(m.awayTeam, 'name', 'nameEn'),
          G.i18n.t('bannerOppGoalTitle'),
          G.i18n.t('bannerScorer', { name })
        );
      }
      this.camShake = 0.45;
    }

    _finishMatch() {
      const m = this.match;
      m.phase = 'ended';
      this.paused = false;
      this.chargingShot = false;
      this.shotCharge = 0;
      G.audio.playWhistle('triple');
      this._showBanner('', '', '');
      if (this.onMatchEnd) {
        this.onMatchEnd({
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          won: m.homeScore > m.awayScore,
          stats: { ...m.stats },
          homeTeam: m.homeTeam,
          awayTeam: m.awayTeam,
          meta: m.onCompleteMeta
        });
      }
    }

    _syncBallMesh() {
      this.ballObj.group.position.copy(this.ball.pos);
      this.ballObj.shadow.position.set(this.ball.pos.x, 0.025, this.ball.pos.z);
      const hScale = Math.max(0.42, 1.0 - this.ball.pos.y * 0.09);
      this.ballObj.shadow.scale.setScalar(hScale);
    }

    _animateAll(dt) {
      this.players.forEach(p => {
        p.rig.root.position.copy(p.pos);
        p.rig.root.rotation.y = p.yaw;
        G.meshes.animatePlayerRig(p.rig, {
          speed: p.speed,
          maxSpeed: p.baseSpeed,
          turnRate: p.turnRate,
          time: this.time,
          isHero: p.isHero,
          hasBall: p.hasBall,
          isPassTarget: p.isPassTarget,
          skillType: p.skillType,
          skillTimer: p.skillTimer,
          skillDuration: p.skillDuration,
          skillDir: p.skillDir,
          stunTimer: p.stunTimer,
          celebrating: p.celebrating,
          celebration: p.celebration
        }, dt);
      });
    }

    _updateMatchCamera(dt) {
      if (!this.hero || !this.match) return;

      // Celebration orbit close-up!
      if (this.match.phase === 'goal' && this.match.scorerTeam === 'home') {
        const angle = this.time * 1.4;
        const targetPos = new THREE.Vector3(
          this.hero.pos.x + Math.sin(angle) * 5.8,
          2.6,
          this.hero.pos.z + Math.cos(angle) * 5.8
        );
        this.camera.position.lerp(targetPos, Math.min(1, dt * 4.5));
        this.camera.lookAt(this.hero.pos.x, 1.45, this.hero.pos.z);
        return;
      }

      // Compute smooth chase yaw oriented softly toward attacking goal / ball
      let desiredYaw = 0; // default looking toward North opponent goal (-Z)
      if (this.camMode === 'player') {
        const aimVec = new THREE.Vector3(this.ball.pos.x * 0.45 - this.hero.pos.x * 0.45, 0, -HALF_L - this.hero.pos.z);
        desiredYaw = Math.atan2(-aimVec.x, -aimVec.z) * 0.42 + this.camDragOffset;
      } else if (this.camMode === 'attack') {
        desiredYaw = this.camDragOffset * 0.6;
      } else {
        desiredYaw = 0;
      }
      this.camYaw = this._lerpAngle(this.camYaw, desiredYaw, Math.min(1, dt * 3.8));

      let dist = 10.6, height = 5.4, lookAhead = 6.2;
      if (this.camMode === 'attack') {
        dist = 13.5; height = 8.4; lookAhead = 8.5;
      } else if (this.camMode === 'wide') {
        dist = 20.5; height = 14.5; lookAhead = 5.5;
      }

      const focusX = this.hero.pos.x * 0.72 + this.ball.pos.x * 0.28;
      const focusZ = this.hero.pos.z * 0.72 + this.ball.pos.z * 0.28;

      const camTarget = new THREE.Vector3(
        focusX + Math.sin(this.camYaw) * dist,
        height,
        focusZ + Math.cos(this.camYaw) * dist
      );
      camTarget.x = Math.max(-HALF_W - 7, Math.min(HALF_W + 7, camTarget.x));
      camTarget.z = Math.max(-HALF_L - 8, Math.min(HALF_L + 16, camTarget.z));

      this.camera.position.lerp(camTarget, Math.min(1, dt * 6.8));

      // Micro screen shake
      if (this.camShake > 0.005) {
        this.camera.position.x += (Math.random() - 0.5) * this.camShake;
        this.camera.position.y += (Math.random() - 0.5) * this.camShake * 0.7;
        this.camShake *= Math.max(0, 1 - dt * 11);
      }

      const lookAt = new THREE.Vector3(
        focusX - Math.sin(this.camYaw) * lookAhead,
        1.15,
        focusZ - Math.cos(this.camYaw) * lookAhead
      );
      this.camera.lookAt(lookAt);
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particleGroup.remove(pt.mesh);
          this.particles.splice(i, 1);
          continue;
        }
        pt.vel.y -= pt.gravity * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        if (pt.mesh.position.y < 0.05) {
          pt.mesh.position.y = 0.05;
          pt.vel.y *= -0.3;
          pt.vel.x *= 0.7;
          pt.vel.z *= 0.7;
        }
        if (pt.spin) {
          pt.mesh.rotation.x += dt * 7;
          pt.mesh.rotation.y += dt * 5;
        }
        pt.mesh.scale.setScalar(Math.max(0.05, pt.life / pt.maxLife));
      }
    }
  }

  G.engine = new FootballEngine(document.getElementById('game-canvas'));
})(window.GAME);
