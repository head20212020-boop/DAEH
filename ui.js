/* ==========================================================
   نجم الملاعب 3D — UI Controller, Bilingual i18n & Progression
   Developer: Hamiti
   ========================================================== */
window.GAME = window.GAME || {};

(function (G) {
  'use strict';

  const {
    CREATOR_OPTIONS, TEAMS, TOURNAMENTS,
    ATTRIBUTES, SKILL_MOVES, DEFAULT_NAMES, DEFAULT_NAMES_EN,
    loadSave, writeSave, getTeam, getTournament, getRoundLabel,
    getAttrCost, getSkillCost, calcOVR,
    generateBracket, advanceBracket, getNextOpponentId
  } = G.data;
  const { t, pick } = G.i18n;

  const engine = G.engine;
  let save = loadSave();
  G.audio.setMuted(save.muted);
  G.i18n.setLang(save.lang || 'ar');

  const $ = id => document.getElementById(id);
  const screens = ['title', 'creator', 'team', 'hub', 'hud'];
  let activeScreen = 'title';
  let creatorFromHub = false;
  let teamFromHub = false;
  let currentHubTab = 'tournaments';
  let calloutTimeout = null;
  let hudTickCounter = 0;
  let rotateHintDismissed = false;
  const isTouchDevice = (
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    ('ontouchstart' in window && navigator.maxTouchPoints > 0)
  );
  let touchControlsEnabled = isTouchDevice;

  function applyTouchMode() {
    document.body.classList.toggle('touch-mode', touchControlsEnabled);
    engine.touchActive = touchControlsEnabled;
    const tc = $('touch-controls');
    if (tc) tc.classList.toggle('hidden', !touchControlsEnabled);
    updateRotateHint();
  }

  function updateRotateHint() {
    const rh = $('rotate-hint');
    if (!rh) return;
    const isPortraitPhone = touchControlsEnabled && activeScreen === 'hud' && window.innerHeight > window.innerWidth && window.innerWidth < 700;
    rh.classList.toggle('hidden', rotateHintDismissed || !isPortraitPhone);
  }

  function showScreen(name) {
    activeScreen = name;
    screens.forEach(s => {
      const el = $(`screen-${s}`);
      if (el) el.classList.toggle('active', s === name);
    });
    updateMuteIcons();
    syncCamButtonLabel(engine.camMode);
    updateRotateHint();
  }

  function toast(msg, warn = false) {
    const c = $('toast-container');
    const el = document.createElement('div');
    el.className = 'toast' + (warn ? ' warn' : '');
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-8px)';
      setTimeout(() => el.remove(), 220);
    }, 2600);
  }

  function updateMuteIcons() {
    const icon = save.muted ? '🔇' : '🔊';
    ['btn-title-mute', 'btn-hub-mute', 'btn-hud-mute'].forEach(id => {
      const el = $(id);
      if (el) el.textContent = icon;
    });
  }

  function syncCamButtonLabel(mode) {
    const el = $('btn-hud-cam');
    if (!el) return;
    const map = { player: t('camPlayer'), attack: t('camAttack'), wide: t('camWide') };
    el.textContent = map[mode] || t('camPlayer');
  }

  function toggleMute() {
    G.audio.init();
    save.muted = !save.muted;
    G.audio.setMuted(save.muted);
    persist();
    updateMuteIcons();
    toast(t(save.muted ? 'toastMuted' : 'toastUnmuted'));
  }

  function switchLanguage(lang) {
    G.audio.init();
    save.lang = lang === 'en' ? 'en' : 'ar';
    persist();
    G.i18n.setLang(save.lang);
    G.audio.playClick();

    // Refresh active dynamic views cleanly without losing state!
    syncCamButtonLabel(engine.camMode);
    if (activeScreen === 'creator') {
      $('btn-creator-next').textContent = creatorFromHub ? t('creatorSaveHubBtn') : t('creatorNextBtn');
      renderCreatorPickers();
    } else if (activeScreen === 'team') {
      renderTeamGrid();
    } else if (activeScreen === 'hub') {
      refreshHub();
      switchHubTab(currentHubTab);
    } else if (activeScreen === 'hud' && engine.match) {
      const m = engine.match;
      const meta = m.onCompleteMeta;
      const label = meta && meta.type === 'tournament'
        ? `${pick(getTournament(meta.tourId), 'name', 'nameEn')} · ${getRoundLabel(meta.round)}`
        : t('friendlyMatchFull');
      setupHudStatic(m.homeTeam, m.awayTeam, label);
    }
  }

  function persist() {
    writeSave(save);
  }

  function renderCrest(el, team) {
    el.style.background = `linear-gradient(135deg, ${team.primary}, ${team.secondary})`;
    el.textContent = team.icon;
  }

  /* ===================== TITLE SCREEN ===================== */
  function openTitle() {
    showScreen('title');
    $('modal-pause').classList.add('hidden');
    $('modal-result').classList.add('hidden');
    $('btn-continue').classList.toggle('hidden', !save.created);
    engine.setShowcase(save.player, getTeam(save.teamId), 'body', true);
  }

  /* ===================== CHARACTER CREATOR ===================== */
  function openCreator(fromHub = false) {
    creatorFromHub = fromHub;
    showScreen('creator');
    $('input-player-name').value = save.player.name;
    $('input-player-number').value = save.player.number;
    $('creator-ovr').textContent = `${calcOVR(save)} OVR`;
    $('btn-creator-next').textContent = fromHub ? t('creatorSaveHubBtn') : t('creatorNextBtn');
    renderCreatorPickers();
    engine.setShowcase(save.player, getTeam(save.teamId), 'body', true);
  }

  function renderCreatorPickers() {
    const p = save.player;
    const refresh3D = () => {
      $('creator-ovr').textContent = `${calcOVR(save)} OVR`;
      persist();
      engine.setShowcase(save.player, getTeam(save.teamId), engine.showcasePreset || 'body', true, true);
      G.audio.playClick();
    };

    const posBox = $('picker-position');
    posBox.innerHTML = '';
    CREATOR_OPTIONS.positions.forEach(opt => {
      const b = document.createElement('button');
      b.className = 'seg-btn' + (p.position === opt.id ? ' active' : '');
      b.textContent = pick(opt, 'label', 'labelEn');
      b.onclick = () => { p.position = opt.id; renderCreatorPickers(); refresh3D(); };
      posBox.appendChild(b);
    });

    const buildBox = $('picker-build');
    buildBox.innerHTML = '';
    CREATOR_OPTIONS.builds.forEach(opt => {
      const b = document.createElement('button');
      b.className = 'seg-btn' + (p.build === opt.id ? ' active' : '');
      b.textContent = pick(opt, 'label', 'labelEn');
      b.onclick = () => { p.build = opt.id; renderCreatorPickers(); refresh3D(); };
      buildBox.appendChild(b);
    });

    const makeSwatches = (id, list, key) => {
      const box = $(id);
      box.innerHTML = '';
      list.forEach(opt => {
        const s = document.createElement('button');
        s.className = 'swatch' + (p[key] === opt.hex ? ' active' : '');
        s.style.background = opt.hex;
        s.title = pick(opt, 'label', 'labelEn');
        s.onclick = () => { p[key] = opt.hex; renderCreatorPickers(); refresh3D(); };
        box.appendChild(s);
      });
    };

    makeSwatches('picker-skin', CREATOR_OPTIONS.skinTones, 'skin');
    makeSwatches('picker-hair-color', CREATOR_OPTIONS.hairColors, 'hairColor');
    makeSwatches('picker-eye-color', CREATOR_OPTIONS.eyeColors, 'eyeColor');
    makeSwatches('picker-boots', CREATOR_OPTIONS.bootColors, 'boots');

    const makeChips = (id, list, key) => {
      const box = $(id);
      box.innerHTML = '';
      list.forEach(opt => {
        const c = document.createElement('button');
        c.className = 'opt-chip' + (p[key] === opt.id ? ' active' : '');
        c.textContent = pick(opt, 'label', 'labelEn');
        c.onclick = () => { p[key] = opt.id; renderCreatorPickers(); refresh3D(); };
        box.appendChild(c);
      });
    };

    makeChips('picker-hair-style', CREATOR_OPTIONS.hairStyles, 'hairStyle');
    makeChips('picker-beard', CREATOR_OPTIONS.beards, 'beard');
    makeChips('picker-accessory', CREATOR_OPTIONS.accessories, 'accessory');
    makeChips('picker-celebration', CREATOR_OPTIONS.celebrations, 'celebration');
  }

  function randomizePlayer() {
    const rand = arr => arr[Math.floor(Math.random() * arr.length)];
    const names = G.i18n.getLang() === 'en' ? DEFAULT_NAMES_EN : DEFAULT_NAMES;
    save.player.name = rand(names) + ' ' + Math.floor(1 + Math.random() * 9);
    save.player.number = Math.floor(7 + Math.random() * 14);
    save.player.position = rand(CREATOR_OPTIONS.positions).id;
    save.player.build = rand(CREATOR_OPTIONS.builds).id;
    save.player.skin = rand(CREATOR_OPTIONS.skinTones).hex;
    save.player.hairStyle = rand(CREATOR_OPTIONS.hairStyles).id;
    save.player.hairColor = rand(CREATOR_OPTIONS.hairColors).hex;
    save.player.eyeColor = rand(CREATOR_OPTIONS.eyeColors).hex;
    save.player.beard = rand(CREATOR_OPTIONS.beards).id;
    save.player.boots = rand(CREATOR_OPTIONS.bootColors).hex;
    save.player.accessory = rand(CREATOR_OPTIONS.accessories).id;
    save.player.celebration = rand(CREATOR_OPTIONS.celebrations).id;
    $('input-player-name').value = save.player.name;
    $('input-player-number').value = save.player.number;
    persist();
    renderCreatorPickers();
    engine.setShowcase(save.player, getTeam(save.teamId), engine.showcasePreset || 'body', true, true);
    G.audio.playUpgrade();
  }

  /* ===================== TEAM SELECTION ===================== */
  function openTeamSelect(fromHub = false) {
    teamFromHub = fromHub;
    showScreen('team');
    renderTeamGrid();
    engine.setShowcase(save.player, getTeam(save.teamId), 'body', true);
  }

  function renderTeamGrid() {
    const grid = $('team-grid');
    grid.innerHTML = '';
    TEAMS.forEach(team => {
      const card = document.createElement('button');
      card.className = 'team-card' + (save.teamId === team.id ? ' active' : '');
      card.innerHTML = `
        <div class="mini-crest" style="background:linear-gradient(135deg,${team.primary},${team.secondary})">${team.icon}</div>
        <div class="team-card-info">
          <strong>${pick(team, 'name', 'nameEn')}</strong>
          <div class="stars">${'★'.repeat(team.rating)}${'☆'.repeat(5 - team.rating)}</div>
        </div>
      `;
      card.onclick = () => {
        save.teamId = team.id;
        persist();
        renderTeamGrid();
        engine.setShowcase(save.player, team, 'body', true, true);
        G.audio.playClick();
      };
      grid.appendChild(card);
    });

    const cur = getTeam(save.teamId);
    $('team-detail').innerHTML = `
      <div>
        <strong>${cur.icon} ${pick(cur, 'name', 'nameEn')}</strong>
        <div class="muted">${pick(cur, 'style', 'styleEn')}</div>
      </div>
      <div class="kit-dots" title="${t('kitColorsTitle')}">
        <span class="kit-dot" style="background:${cur.primary}"></span>
        <span class="kit-dot" style="background:${cur.secondary}"></span>
        <span class="kit-dot" style="background:${cur.shorts}"></span>
      </div>
    `;
  }

  /* ===================== CAREER HUB ===================== */
  function openHub(defaultTab = 'tournaments') {
    showScreen('hub');
    engine.setShowcase(save.player, getTeam(save.teamId), 'body', false);
    refreshHub();
    switchHubTab(defaultTab);
  }

  function switchHubTab(tabName) {
    currentHubTab = tabName;
    document.querySelectorAll('.hub-nav .nav-tab[data-tab]').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    ['tournaments', 'upgrades', 'trophies'].forEach(tb => {
      $(`tab-${tb}`).classList.toggle('active', tb === tabName);
    });
    if (tabName === 'upgrades') renderUpgrades();
    if (tabName === 'trophies') renderTrophies();
    if (tabName === 'tournaments') renderTournaments();
  }

  function refreshHub() {
    const team = getTeam(save.teamId);
    const posDef = CREATOR_OPTIONS.positions.find(p => p.id === save.player.position) || CREATOR_OPTIONS.positions[0];
    renderCrest($('hub-crest'), team);
    $('hub-player-name').textContent = save.player.name;
    $('hub-player-pos').textContent = pick(posDef, 'label', 'labelEn');
    $('hub-ovr').textContent = `${calcOVR(save)} OVR`;
    $('hub-team-name').textContent = pick(team, 'name', 'nameEn');
    $('hub-points').textContent = save.points;
    $('upg-points-banner').textContent = t('pointsAvail', { n: save.points });
    $('hub-trophies').textContent = Object.values(save.trophies).reduce((a, b) => a + b, 0);
    $('hub-wins').textContent = save.stats.wins;
    $('hub-goals').textContent = save.stats.goals;
    $('select-duration').value = String(save.matchDuration || 120);
  }

  function ensureBracket(tourId) {
    let b = save.brackets[tourId];
    if (!b || b.playerTeamId !== save.teamId) {
      b = generateBracket(save.teamId, tourId);
      save.brackets[tourId] = b;
      persist();
    }
    return b;
  }

  function renderTournaments() {
    const list = $('tournament-list');
    list.innerHTML = '';
    TOURNAMENTS.forEach(tour => {
      const wonCount = save.trophies[tour.id] || 0;
      const card = document.createElement('div');
      card.className = 'tour-card' + (save.selectedTournamentId === tour.id ? ' active' : '');
      card.innerHTML = `
        ${wonCount > 0 ? `<div class="tour-won-badge">${t('wonTimes', { n: wonCount })}</div>` : ''}
        <div class="tour-icon">${tour.icon}</div>
        <div class="tour-name">${pick(tour, 'name', 'nameEn')}</div>
        <div class="muted">${t('difficulty')} <strong>${pick(tour, 'difficultyLabel', 'difficultyLabelEn')}</strong></div>
        <div class="tour-meta">
          <span>${t('finalPrize')} <strong style="color:#ffd978">+${tour.roundRewards.final}</strong></span>
          <span>${t('goalRewardLabel')} +${tour.goalBonus}</span>
        </div>
      `;
      card.onclick = () => {
        save.selectedTournamentId = tour.id;
        persist();
        renderTournaments();
        G.audio.playClick();
      };
      list.appendChild(card);
    });

    const tour = getTournament(save.selectedTournamentId);
    const bracket = ensureBracket(tour.id);
    $('bracket-title').textContent = `${tour.icon} ${pick(tour, 'name', 'nameEn')}`;

    const btnPlay = $('btn-play-match');
    if (bracket.round === 'champion') {
      $('bracket-subtitle').textContent = t('bracketChampSub');
      btnPlay.textContent = t('newCupBtn');
      btnPlay.onclick = () => {
        save.brackets[tour.id] = generateBracket(save.teamId, tour.id);
        persist();
        renderTournaments();
        G.audio.playClick();
      };
    } else if (bracket.round === 'eliminated') {
      $('bracket-subtitle').textContent = t('bracketElimSub');
      btnPlay.textContent = t('retryCupBtn');
      btnPlay.onclick = () => {
        save.brackets[tour.id] = generateBracket(save.teamId, tour.id);
        persist();
        renderTournaments();
        G.audio.playClick();
      };
    } else {
      const opp = getTeam(getNextOpponentId(bracket));
      $('bracket-subtitle').textContent = t('bracketNextSub', {
        round: getRoundLabel(bracket.round),
        opp: pick(opp, 'name', 'nameEn'),
        pts: tour.roundRewards[bracket.round]
      });
      btnPlay.textContent = t('playNowBtn');
      btnPlay.onclick = () => launchTournamentMatch(tour, bracket);
    }

    renderBracketView(bracket);
  }

  function renderBracketView(bracket) {
    const view = $('bracket-view');
    const makeMatchEl = (m, roundKey) => {
      const isCur = bracket.round === roundKey && (m.a === bracket.playerTeamId || m.b === bracket.playerTeamId);
      const teamRow = (tid, score) => {
        if (!tid) return `<div class="bracket-team muted"><span>${t('waitingTeam')}</span><span class="t-score">-</span></div>`;
        const team = getTeam(tid);
        const cls = ['bracket-team'];
        if (tid === bracket.playerTeamId) cls.push('is-player');
        if (m.winner === tid) cls.push('winner');
        return `<div class="${cls.join(' ')}"><span>${team.icon} ${pick(team, 'short', 'shortEn')}</span><span class="t-score">${score != null ? score : '-'}</span></div>`;
      };
      return `<div class="bracket-match${isCur ? ' current' : ''}">${teamRow(m.a, m.sa)}${teamRow(m.b, m.sb)}</div>`;
    };

    view.innerHTML = `
      <div class="bracket-col">
        <div class="bracket-col-title">${t('roundQF')}</div>
        ${bracket.qf.map(m => makeMatchEl(m, 'qf')).join('')}
      </div>
      <div class="bracket-col">
        <div class="bracket-col-title">${t('roundSF')}</div>
        ${bracket.sf.map(m => makeMatchEl(m, 'sf')).join('')}
      </div>
      <div class="bracket-col">
        <div class="bracket-col-title">${t('roundFinal')}</div>
        ${bracket.final.map(m => makeMatchEl(m, 'final')).join('')}
        ${bracket.championId ? `<div class="bracket-champ">${t('championLabel')} ${pick(getTeam(bracket.championId), 'name', 'nameEn')}</div>` : ''}
      </div>
    `;
  }

  function renderUpgrades() {
    $('upg-points-banner').textContent = t('pointsAvail', { n: save.points });
    $('hub-points').textContent = save.points;

    const attrList = $('attr-upgrade-list');
    attrList.innerHTML = '';
    ATTRIBUTES.forEach(a => {
      const cur = save.attrs[a.id] || 1;
      const cost = getAttrCost(a, cur);
      const aName = pick(a, 'name', 'nameEn');
      const pips = Array.from({ length: a.maxLevel }, (_, i) => `<div class="pip${i < cur ? ' filled' : ''}"></div>`).join('');
      const row = document.createElement('div');
      row.className = 'upg-row';
      row.innerHTML = `
        <div>
          <div class="upg-title">${a.icon} ${aName} <span class="muted sm">(${cur}/${a.maxLevel})</span></div>
          <div class="upg-desc">${pick(a, 'desc', 'descEn')}</div>
          <div class="level-pips">${pips}</div>
        </div>
        <button class="btn ${cost && save.points >= cost ? 'btn-primary' : 'btn-secondary'} upg-btn" ${(!cost || save.points < cost) ? 'disabled' : ''}>
          ${cost ? t('upgBtn', { n: cost }) : t('maxedBtn')}
        </button>
      `;
      const btn = row.querySelector('button');
      if (cost && save.points >= cost) {
        btn.onclick = () => {
          save.points -= cost;
          save.attrs[a.id] = cur + 1;
          persist();
          G.audio.playUpgrade();
          refreshHub();
          renderUpgrades();
          toast(t('toastAttrUp', { name: aName, lvl: cur + 1 }));
        };
      }
      attrList.appendChild(row);
    });

    const skillList = $('skill-upgrade-list');
    skillList.innerHTML = '';
    SKILL_MOVES.forEach(s => {
      const cur = save.skills[s.id] || 0;
      const cost = getSkillCost(s, cur);
      const sName = pick(s, 'name', 'nameEn');
      const pips = Array.from({ length: s.maxLevel }, (_, i) => `<div class="pip${i < cur ? ' filled' : ''}"></div>`).join('');
      const actionLabel = cost == null ? t('maxedBtn') : cur === 0 ? t('unlockBtn', { n: cost }) : t('upgradeSkillBtn', { n: cost });
      const row = document.createElement('div');
      row.className = 'upg-row';
      row.innerHTML = `
        <div>
          <div class="upg-title">${s.icon} ${sName} <span class="upg-key">${s.key}</span></div>
          <div class="upg-desc">${pick(s, 'desc', 'descEn')}</div>
          <div class="level-pips">${pips}</div>
        </div>
        <button class="btn ${cost && save.points >= cost ? 'btn-primary' : 'btn-secondary'} upg-btn" ${(!cost || save.points < cost) ? 'disabled' : ''}>
          ${actionLabel}
        </button>
      `;
      const btn = row.querySelector('button');
      if (cost && save.points >= cost) {
        btn.onclick = () => {
          save.points -= cost;
          save.skills[s.id] = cur + 1;
          persist();
          G.audio.playUpgrade();
          refreshHub();
          renderUpgrades();
          toast(cur === 0 ? t('toastSkillUnlock', { name: sName, key: s.key }) : t('toastSkillUp', { name: sName, lvl: cur + 1 }));
        };
      }
      skillList.appendChild(row);
    });
  }

  function renderTrophies() {
    $('trophy-shelf').innerHTML = TOURNAMENTS.map(tour => {
      const count = save.trophies[tour.id] || 0;
      return `
        <div class="trophy-item${count > 0 ? ' earned' : ''}">
          <div class="big-icon">${tour.icon}</div>
          <strong>${pick(tour, 'name', 'nameEn')}</strong>
          <div class="muted">${count > 0 ? t('trophyWonText', { n: count }) : t('trophyNotYet')}</div>
        </div>
      `;
    }).join('');

    const st = save.stats;
    $('career-stats-grid').innerHTML = `
      <div class="c-stat"><strong>${st.matches}</strong><span>${t('cStatMatches')}</span></div>
      <div class="c-stat"><strong>${st.wins}</strong><span>${t('cStatWins')}</span></div>
      <div class="c-stat"><strong>${st.goals}</strong><span>${t('cStatGoals')}</span></div>
      <div class="c-stat"><strong>${st.dribbles}</strong><span>${t('cStatDribbles')}</span></div>
    `;
  }

  /* ===================== MATCH LAUNCH & HUD ===================== */
  function launchTournamentMatch(tour, bracket) {
    const homeTeam = getTeam(save.teamId);
    const awayTeam = getTeam(getNextOpponentId(bracket));
    const roundMult = bracket.round === 'final' ? 1.12 : bracket.round === 'sf' ? 1.04 : 0.96;
    const label = `${pick(tour, 'name', 'nameEn')} · ${getRoundLabel(bracket.round)}`;

    showScreen('hud');
    $('modal-pause').classList.add('hidden');
    $('modal-result').classList.add('hidden');
    setupHudStatic(homeTeam, awayTeam, label);

    engine.startMatch({
      save,
      homeTeam,
      awayTeam,
      roundLabel: label,
      aiDifficulty: tour.aiScale * roundMult,
      duration: save.matchDuration || 120,
      onCompleteMeta: { type: 'tournament', tourId: tour.id, round: bracket.round }
    });
  }

  function launchQuickMatch() {
    G.audio.init();
    const homeTeam = getTeam(save.teamId);
    const others = TEAMS.filter(tm => tm.id !== homeTeam.id);
    const awayTeam = others[Math.floor(Math.random() * others.length)];

    showScreen('hud');
    $('modal-pause').classList.add('hidden');
    $('modal-result').classList.add('hidden');
    setupHudStatic(homeTeam, awayTeam, t('friendlyMatchFull'));

    engine.startMatch({
      save,
      homeTeam,
      awayTeam,
      roundLabel: t('friendlyMatch'),
      aiDifficulty: 0.92,
      duration: save.matchDuration || 120,
      onCompleteMeta: { type: 'quick' }
    });
  }

  function setupHudStatic(homeTeam, awayTeam, roundLabel) {
    $('hud-round').textContent = roundLabel;
    $('hud-home-code').textContent = pick(homeTeam, 'short', 'shortEn');
    $('hud-away-code').textContent = pick(awayTeam, 'short', 'shortEn');
    $('hud-home-color').style.background = homeTeam.primary;
    $('hud-away-color').style.background = awayTeam.primary;

    const dock = $('hud-skill-slots');
    dock.innerHTML = '';
    SKILL_MOVES.forEach(s => {
      const unlocked = (save.skills[s.id] || 0) > 0;
      const el = document.createElement('button');
      el.className = 'skill-slot ' + (unlocked ? 'ready' : 'locked');
      el.id = `slot-${s.id}`;
      el.innerHTML = `
        <span class="s-key">${s.key}</span>
        <span class="s-icon">${s.icon}</span>
        <span class="s-name">${pick(s, 'short', 'shortEn')}</span>
        <div class="cd-overlay hidden" id="cd-${s.id}"></div>
      `;
      el.onclick = () => engine.triggerSkill(s.id);
      dock.appendChild(el);
    });
  }

  function drawRadar(eng) {
    const canvas = $('radar-canvas');
    const ctx = canvas.getContext('2d');
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    ctx.fillStyle = 'rgba(13, 74, 42, 0.88)';
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(4, 4, cw - 8, ch - 8);
    ctx.beginPath(); ctx.moveTo(cw / 2, 4); ctx.lineTo(cw / 2, ch - 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(cw / 2, ch / 2, 13, 0, Math.PI * 2); ctx.stroke();

    const mapX = z => cw / 2 + (-z / (G.meshes.PITCH_L / 2)) * (cw / 2 - 8);
    const mapY = x => ch / 2 + (x / (G.meshes.PITCH_W / 2)) * (ch / 2 - 8);

    eng.players.forEach(pl => {
      const px = mapX(pl.pos.z);
      const py = mapY(pl.pos.x);
      ctx.beginPath();
      ctx.arc(px, py, pl.isHero ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = pl.isHero ? '#ffd978' : (pl.teamSide === 'home' ? '#34d399' : '#f87171');
      ctx.fill();
      if (pl.isHero) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    });

    ctx.beginPath();
    ctx.arc(mapX(eng.ball.pos.z), mapY(eng.ball.pos.x), 3.1, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  engine.onHudUpdate = eng => {
    const m = eng.match;
    if (!m) return;
    $('hud-home-score').textContent = m.homeScore;
    $('hud-away-score').textContent = m.awayScore;

    const min90 = Math.min(90, Math.floor((m.elapsed / m.duration) * 90));
    $('hud-clock').textContent = m.goldenGoal ? "90'+" : `${String(min90).padStart(2, '0')}'`;

    const stamPct = Math.max(0, Math.min(100, (eng.hero.stamina / m.heroStaminaMax) * 100));
    $('stamina-fill').style.width = `${stamPct}%`;
    if (eng.chargingShot) {
      $('shot-charge-wrap').classList.remove('hidden');
      $('shot-charge-fill').style.width = `${Math.round(eng.shotCharge * 100)}%`;
    } else {
      $('shot-charge-wrap').classList.add('hidden');
    }

    // Dynamic Pass vs Call label on mobile action pad
    const passLbl = $('tbtn-pass-lbl');
    if (passLbl) {
      const mateHasBall = eng.ball.owner && eng.ball.owner.teamSide === 'home' && !eng.ball.owner.isHero;
      passLbl.textContent = mateHasBall ? t('tCall') : t('tPass');
    }

    SKILL_MOVES.forEach(s => {
      const cd = m.skillCooldowns[s.id] || 0;
      const ov = $(`cd-${s.id}`);
      const slot = $(`slot-${s.id}`);
      if (!ov || !slot || (m.heroSkills[s.id] || 0) <= 0) return;
      if (cd > 0.05) {
        ov.classList.remove('hidden');
        ov.textContent = cd.toFixed(1);
        slot.classList.remove('ready');
      } else {
        ov.classList.add('hidden');
        slot.classList.add('ready');
      }
    });

    if ((hudTickCounter++ % 3) === 0) drawRadar(eng);
  };

  engine.onBanner = (kicker, title, sub) => {
    const b = $('match-banner');
    if (!title) { b.classList.add('hidden'); return; }
    $('banner-kicker').textContent = kicker || '';
    $('banner-title').textContent = title;
    $('banner-sub').textContent = sub || '';
    b.classList.remove('hidden');
  };

  engine.onSkillCallout = text => {
    const el = $('skill-callout');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(calloutTimeout);
    calloutTimeout = setTimeout(() => el.classList.add('hidden'), 1750);
  };

  engine.onStatePill = text => { $('hud-state-pill').textContent = text; };
  engine.onCameraChange = mode => syncCamButtonLabel(mode);

  engine.onMatchEnd = res => {
    const { homeScore, awayScore, won, stats, homeTeam, awayTeam, meta } = res;
    const rewardLines = [];
    let totalPts = 0;
    const isTour = meta && meta.type === 'tournament';
    const tour = isTour ? getTournament(meta.tourId) : TOURNAMENTS[0];

    if (isTour && won) {
      const winPts = tour.roundRewards[meta.round] || 50;
      rewardLines.push([t('rwRoundWin', { round: getRoundLabel(meta.round) }), winPts]);
      totalPts += winPts;
    } else if (!isTour && won) {
      rewardLines.push([t('rwFriendlyWin'), 30]);
      totalPts += 30;
    } else {
      rewardLines.push([t('rwParticipate'), 15]);
      totalPts += 15;
    }

    if (stats.goals > 0) {
      const gp = stats.goals * tour.goalBonus;
      rewardLines.push([t('rwGoals', { n: stats.goals }), gp]);
      totalPts += gp;
    }
    if (stats.dribbles > 0) {
      const dp = stats.dribbles * tour.dribbleBonus;
      rewardLines.push([t('rwDribbles', { n: stats.dribbles }), dp]);
      totalPts += dp;
    }
    if (stats.assists > 0) {
      const ap = stats.assists * tour.assistBonus;
      rewardLines.push([t('rwAssists', { n: stats.assists }), ap]);
      totalPts += ap;
    }
    if (won && awayScore === 0) {
      rewardLines.push([t('rwCleanSheet'), tour.cleanSheetBonus]);
      totalPts += tour.cleanSheetBonus;
    }

    save.points += totalPts;
    save.stats.matches++;
    if (won) save.stats.wins++;
    else save.stats.losses++;
    save.stats.goals += stats.goals;
    save.stats.assists += stats.assists;
    save.stats.dribbles += stats.dribbles;

    let becameChampion = false;
    if (isTour) {
      const bracket = ensureBracket(meta.tourId);
      advanceBracket(bracket, homeScore, awayScore);
      if (bracket.round === 'champion') {
        becameChampion = true;
        save.trophies[meta.tourId] = (save.trophies[meta.tourId] || 0) + 1;
        G.audio.playTrophy();
      }
    }
    persist();

    const badge = $('result-badge');
    badge.className = 'result-badge ' + (won ? 'win' : 'loss');
    badge.textContent = becameChampion ? t('resChampBadge') : (won ? t('resWinBadge') : t('resLossBadge'));
    $('result-title').textContent = becameChampion
      ? t('resChampTitle', { cup: pick(tour, 'name', 'nameEn') })
      : won ? t('resWinTitle') : t('resLossTitle');

    renderCrest($('res-home-crest'), homeTeam);
    renderCrest($('res-away-crest'), awayTeam);
    $('res-home-name').textContent = pick(homeTeam, 'short', 'shortEn');
    $('res-away-name').textContent = pick(awayTeam, 'short', 'shortEn');
    $('res-home-score').textContent = homeScore;
    $('res-away-score').textContent = awayScore;

    $('result-stats').innerHTML = `
      <div class="r-stat"><strong>${stats.goals}</strong><span>${t('rStatGoals')}</span></div>
      <div class="r-stat"><strong>${stats.dribbles}</strong><span>${t('rStatDribbles')}</span></div>
      <div class="r-stat"><strong>${stats.shots}</strong><span>${t('rStatShots')}</span></div>
      <div class="r-stat"><strong>${stats.tacklesWon}</strong><span>${t('rStatTackles')}</span></div>
    `;

    $('result-rewards-list').innerHTML = rewardLines.map(([label, pts]) =>
      `<div class="reward-line"><span>${label}</span><strong>${t('ptsUnit', { n: pts })}</strong></div>`
    ).join('');
    $('result-points-total').textContent = t('ptsUnit', { n: totalPts });

    const nextBtn = $('btn-result-next');
    if (isTour && won && !becameChampion) {
      nextBtn.textContent = t('resBtnNext');
      nextBtn.onclick = () => {
        $('modal-result').classList.add('hidden');
        launchTournamentMatch(tour, ensureBracket(tour.id));
      };
    } else if (isTour && !won) {
      nextBtn.textContent = t('resBtnCups');
      nextBtn.onclick = () => {
        $('modal-result').classList.add('hidden');
        openHub('tournaments');
      };
    } else {
      nextBtn.textContent = becameChampion ? t('resBtnTrophies') : t('resBtnAgain');
      nextBtn.onclick = () => {
        $('modal-result').classList.add('hidden');
        if (becameChampion) openHub('trophies');
        else launchQuickMatch();
      };
    }

    $('btn-result-hub').onclick = () => {
      $('modal-result').classList.add('hidden');
      openHub('upgrades');
    };

    $('modal-result').classList.remove('hidden');
  };

  /* ===================== WIRE BUTTONS ===================== */
  function bindUI() {
    // Language switcher buttons everywhere
    document.querySelectorAll('.lang-toggle .lang-opt').forEach(btn => {
      btn.onclick = () => switchLanguage(btn.dataset.lang);
    });

    $('btn-title-mute').onclick = toggleMute;
    $('btn-hub-mute').onclick = toggleMute;
    $('btn-hud-mute').onclick = toggleMute;

    $('btn-continue').onclick = () => { G.audio.init(); G.audio.playClick(); openHub('tournaments'); };
    $('btn-new-career').onclick = () => { G.audio.init(); G.audio.playClick(); openCreator(false); };
    $('btn-quick-match').onclick = launchQuickMatch;

    $('input-player-name').oninput = e => {
      save.player.name = e.target.value.trim() || t('shortDefaultName');
      persist();
      engine.setShowcase(save.player, getTeam(save.teamId), engine.showcasePreset || 'body', true, true);
    };
    $('input-player-number').oninput = e => {
      const v = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 10));
      save.player.number = v;
      persist();
      engine.setShowcase(save.player, getTeam(save.teamId), engine.showcasePreset || 'body', true, true);
    };
    $('btn-creator-random').onclick = randomizePlayer;
    $('btn-creator-back').onclick = () => {
      G.audio.playClick();
      if (creatorFromHub) openHub('tournaments');
      else openTitle();
    };
    $('btn-creator-next').onclick = () => {
      G.audio.playClick();
      save.player.name = $('input-player-name').value.trim() || t('defaultPlayerName');
      persist();
      if (creatorFromHub) openHub('tournaments');
      else openTeamSelect(false);
    };

    [['btn-cam-body', 'body'], ['btn-cam-face', 'face'], ['btn-cam-back', 'back']].forEach(([id, preset]) => {
      $(id).onclick = () => {
        document.querySelectorAll('.showcase-cam-btns .chip-btn').forEach(b => b.classList.remove('active'));
        $(id).classList.add('active');
        engine.setShowcasePreset(preset);
        G.audio.playClick();
      };
    });

    $('btn-team-back').onclick = () => {
      G.audio.playClick();
      if (teamFromHub) openHub('tournaments');
      else openCreator(false);
    };
    $('btn-team-confirm').onclick = () => {
      G.audio.init();
      save.created = true;
      ensureBracket(save.selectedTournamentId);
      persist();
      G.audio.playUpgrade();
      toast(t('toastWelcomeTeam', { team: pick(getTeam(save.teamId), 'name', 'nameEn') }));
      openHub('tournaments');
    };

    document.querySelectorAll('.hub-nav .nav-tab[data-tab]').forEach(btn => {
      btn.onclick = () => { G.audio.playClick(); switchHubTab(btn.dataset.tab); };
    });
    $('btn-hub-customize').onclick = () => { G.audio.playClick(); openCreator(true); };
    $('btn-hub-team').onclick = () => { G.audio.playClick(); openTeamSelect(true); };
    $('btn-hub-quick').onclick = launchQuickMatch;

    $('select-duration').onchange = e => {
      save.matchDuration = parseInt(e.target.value, 10) || 120;
      persist();
    };
    $('btn-reset-bracket').onclick = () => {
      const tourId = save.selectedTournamentId;
      save.brackets[tourId] = generateBracket(save.teamId, tourId);
      persist();
      renderTournaments();
      toast(t('toastBracketReset'));
    };

    $('btn-hud-pause').onclick = () => {
      const paused = engine.togglePause();
      $('modal-pause').classList.toggle('hidden', !paused);
    };
    $('btn-hud-cam').onclick = () => syncCamButtonLabel(engine.cycleCamera());
    $('btn-hud-touch').onclick = () => {
      touchControlsEnabled = !touchControlsEnabled;
      applyTouchMode();
      G.audio.playClick();
    };
    $('btn-rotate-ok').onclick = () => {
      rotateHintDismissed = true;
      updateRotateHint();
    };
    window.addEventListener('resize', updateRotateHint);
    window.addEventListener('orientationchange', () => setTimeout(updateRotateHint, 120));

    bindTouchControls();

    $('btn-pause-resume').onclick = () => {
      engine.togglePause();
      $('modal-pause').classList.add('hidden');
    };
    $('btn-pause-restart').onclick = () => {
      $('modal-pause').classList.add('hidden');
      if (engine.match && engine.match.onCompleteMeta && engine.match.onCompleteMeta.type === 'tournament') {
        const meta = engine.match.onCompleteMeta;
        launchTournamentMatch(getTournament(meta.tourId), ensureBracket(meta.tourId));
      } else {
        launchQuickMatch();
      }
    };
    $('btn-pause-exit').onclick = () => {
      $('modal-pause').classList.add('hidden');
      if (save.created) openHub('tournaments');
      else openTitle();
    };

    window.addEventListener('keydown', e => {
      if (e.code === 'Escape' && activeScreen === 'hud') {
        setTimeout(() => { $('modal-pause').classList.toggle('hidden', !engine.paused); }, 0);
      }
    });
  }

  /* ===================== MULTI-TOUCH VIRTUAL CONTROLS ===================== */
  function bindTouchControls() {
    const joy = $('touch-joystick');
    const knob = $('joy-knob');
    if (!joy || !knob) return;

    let joyPointerId = null;
    let centerX = 0;
    let centerY = 0;
    const maxRadius = 42;

    const resetJoy = () => {
      joyPointerId = null;
      joy.classList.remove('dragging');
      knob.style.transform = 'translate(0px, 0px)';
      engine.setVirtualMove(0, 0);
    };

    const updateJoy = (clientX, clientY) => {
      let dx = clientX - centerX;
      let dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      // Deadzone for rock-steady idle stance
      const norm = Math.hypot(dx, dy) / maxRadius;
      if (norm < 0.14) {
        engine.setVirtualMove(0, 0);
      } else {
        engine.setVirtualMove(dx / maxRadius, -dy / maxRadius);
      }
    };

    joy.addEventListener('pointerdown', e => {
      if (joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      G.audio.init();
      const rect = joy.getBoundingClientRect();
      centerX = rect.left + rect.width / 2;
      centerY = rect.top + rect.height / 2;
      joyPointerId = e.pointerId;
      joy.classList.add('dragging');
      try { joy.setPointerCapture(e.pointerId); } catch (_) {}
      updateJoy(e.clientX, e.clientY);
    });

    joy.addEventListener('pointermove', e => {
      if (e.pointerId !== joyPointerId) return;
      e.preventDefault();
      updateJoy(e.clientX, e.clientY);
    });

    const endJoy = e => {
      if (e.pointerId !== joyPointerId) return;
      resetJoy();
    };
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);
    joy.addEventListener('lostpointercapture', resetJoy);

    // Helper for crisp multi-touch action buttons
    const wireBtn = (id, onDown, onUp) => {
      const btn = $(id);
      if (!btn) return;
      let activePid = null;
      btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        activePid = e.pointerId;
        btn.classList.add('pressed');
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        if (onDown) onDown();
      });
      const release = e => {
        if (e.pointerId !== activePid && e.type !== 'lostpointercapture') return;
        activePid = null;
        btn.classList.remove('pressed');
        if (onUp) onUp();
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    };

    wireBtn('tbtn-shoot', () => engine.virtualShootStart(), () => engine.virtualShootEnd());
    wireBtn('tbtn-pass', () => engine.virtualPass());
    wireBtn('tbtn-sprint', () => engine.setVirtualSprint(true), () => engine.setVirtualSprint(false));
    wireBtn('tbtn-tackle', () => engine.virtualTackle());
  }

  bindUI();
  applyTouchMode();
  openTitle();
})(window.GAME);
