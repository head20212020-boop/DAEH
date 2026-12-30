/* ==========================================================
   نجم الملاعب 3D — Static Data, Teams, Tournaments & Save
   Developer: Hamiti
   ========================================================== */
window.GAME = window.GAME || {};

(function (G) {
  'use strict';

  const STORAGE_KEY = 'najm_almalaeb_3d_save_v1';

  const CREATOR_OPTIONS = {
    positions: [
      { id: 'ST', label: 'مهاجم', labelEn: 'Striker', short: 'ST', bonus: { shooting: 1, pace: 1 } },
      { id: 'W', label: 'جناح', labelEn: 'Winger', short: 'W', bonus: { pace: 2, dribbling: 1 } },
      { id: 'CAM', label: 'صانع ألعاب', labelEn: 'Playmaker', short: 'CAM', bonus: { dribbling: 2, stamina: 1 } }
    ],
    builds: [
      { id: 'lean', label: 'رشيق', labelEn: 'Lean', scaleX: 0.94, scaleY: 0.97, scaleZ: 0.94 },
      { id: 'balanced', label: 'متوازن', labelEn: 'Athletic', scaleX: 1.0, scaleY: 1.0, scaleZ: 1.0 },
      { id: 'strong', label: 'قوي', labelEn: 'Powerful', scaleX: 1.1, scaleY: 1.05, scaleZ: 1.08 }
    ],
    skinTones: [
      { id: 's1', hex: '#f4d1b4', label: 'فاتح', labelEn: 'Fair' },
      { id: 's2', hex: '#e5b58d', label: 'حنطي فاتح', labelEn: 'Light Tan' },
      { id: 's3', hex: '#ce9469', label: 'حنطي', labelEn: 'Medium Tan' },
      { id: 's4', hex: '#b3764b', label: 'قمحي', labelEn: 'Warm Olive' },
      { id: 's5', hex: '#8b5633', label: 'أسمر', labelEn: 'Brown' },
      { id: 's6', hex: '#583520', label: 'داكن', labelEn: 'Deep' }
    ],
    hairStyles: [
      { id: 'short', label: 'قصير رياضي', labelEn: 'Classic Fade' },
      { id: 'spiky', label: 'سبايكي', labelEn: 'Spiky Quiff' },
      { id: 'curly', label: 'مجعد', labelEn: 'Curly Top' },
      { id: 'afro', label: 'أفرو', labelEn: 'Afro' },
      { id: 'ponytail', label: 'طويل مربوط', labelEn: 'Man Bun / Tail' },
      { id: 'bald', label: 'بدون شعر', labelEn: 'Buzz / Bald' }
    ],
    hairColors: [
      { id: 'h1', hex: '#141416', label: 'أسود', labelEn: 'Black' },
      { id: 'h2', hex: '#382417', label: 'بني داكن', labelEn: 'Dark Brown' },
      { id: 'h3', hex: '#6c4524', label: 'بني', labelEn: 'Chestnut' },
      { id: 'h4', hex: '#c89b45', label: 'أشقر', labelEn: 'Blonde' },
      { id: 'h5', hex: '#9e3828', label: 'أحمر', labelEn: 'Auburn' },
      { id: 'h6', hex: '#dce2e8', label: 'فضي', labelEn: 'Silver' },
      { id: 'h7', hex: '#10b981', label: 'زمردي', labelEn: 'Emerald' }
    ],
    eyeColors: [
      { id: 'e1', hex: '#2c1e16', label: 'بني داكن', labelEn: 'Dark Brown' },
      { id: 'e2', hex: '#6b4423', label: 'عسلي', labelEn: 'Hazel' },
      { id: 'e3', hex: '#2a6f4e', label: 'أخضر', labelEn: 'Green' },
      { id: 'e4', hex: '#2d689c', label: 'أزرق', labelEn: 'Blue' },
      { id: 'e5', hex: '#5b6770', label: 'رمادي', labelEn: 'Grey' }
    ],
    beards: [
      { id: 'none', label: 'بدون', labelEn: 'Clean' },
      { id: 'stubble', label: 'خفيفة', labelEn: 'Stubble' },
      { id: 'full', label: 'كاملة', labelEn: 'Full Beard' },
      { id: 'mustache', label: 'شارب', labelEn: 'Mustache' }
    ],
    bootColors: [
      { id: 'b1', hex: '#f5b942', label: 'ذهبي', labelEn: 'Gold' },
      { id: 'b2', hex: '#ef4444', label: 'أحمر', labelEn: 'Crimson' },
      { id: 'b3', hex: '#10b981', label: 'زمردي', labelEn: 'Emerald' },
      { id: 'b4', hex: '#38bdf8', label: 'سماوي', labelEn: 'Sky Blue' },
      { id: 'b5', hex: '#f8fafc', label: 'أبيض', labelEn: 'White' },
      { id: 'b6', hex: '#1f2937', label: 'أسود', labelEn: 'Stealth Black' }
    ],
    accessories: [
      { id: 'none', label: 'بدون', labelEn: 'None' },
      { id: 'headband', label: 'عصابة رأس', labelEn: 'Headband' },
      { id: 'captain', label: 'شارة القائد', labelEn: 'Captain Band' },
      { id: 'wristbands', label: 'معصم رياضي', labelEn: 'Wristbands' }
    ],
    celebrations: [
      { id: 'jump', label: 'القفز الحماسي', labelEn: 'Fist Jump' },
      { id: 'slide', label: 'الانزلاق على الركبة', labelEn: 'Knee Slide' },
      { id: 'wave', label: 'التلويح للجماهير', labelEn: 'Crowd Wave' },
      { id: 'spin', label: 'دوران النجم', labelEn: 'Star Spin' }
    ]
  };

  const TEAMS = [
    {
      id: 'riyadh_eagles',
      name: 'نسور الرياض',
      nameEn: 'Riyadh Eagles',
      short: 'النسور',
      shortEn: 'Eagles',
      icon: '🦅',
      primary: '#047857',
      secondary: '#f5b942',
      shorts: '#ffffff',
      socks: '#047857',
      gkPrimary: '#f59e0b',
      pattern: 'stripes',
      rating: 5,
      style: 'هجوم سريع وضغط عالٍ',
      styleEn: 'Fast attack & high press',
      aiBase: 0.9,
      roster: ['طارق', 'فهد', 'سالم', 'وليد', 'عبدالله'],
      rosterEn: ['Tariq', 'Fahad', 'Salem', 'Waleed', 'Abdullah']
    },
    {
      id: 'atlas_lions',
      name: 'أسود الأطلس',
      nameEn: 'Atlas Lions',
      short: 'الأسود',
      shortEn: 'Lions',
      icon: '🦁',
      primary: '#b91c1c',
      secondary: '#0f766e',
      shorts: '#0f766e',
      socks: '#b91c1c',
      gkPrimary: '#38bdf8',
      pattern: 'band',
      rating: 5,
      style: 'مهارة فردية وتنظيم دفاعي',
      styleEn: 'Skillful play & tight defense',
      aiBase: 0.92,
      roster: ['أشرف', 'حكيم', 'يوسف', 'سفيان', 'ياسين'],
      rosterEn: ['Achraf', 'Hakim', 'Youssef', 'Sofyan', 'Yassine']
    },
    {
      id: 'royal_knights',
      name: 'نادي الفرسان',
      nameEn: 'Royal Knights',
      short: 'الفرسان',
      shortEn: 'Knights',
      icon: '⚔️',
      primary: '#1d4ed8',
      secondary: '#f8fafc',
      shorts: '#ffffff',
      socks: '#1d4ed8',
      gkPrimary: '#84cc16',
      pattern: 'sash',
      rating: 4,
      style: 'تمريرات قصيرة واستحواذ',
      styleEn: 'Short passing & possession',
      aiBase: 0.85,
      roster: ['كريم', 'راشد', 'ماجد', 'نواف', 'حسام'],
      rosterEn: ['Karim', 'Rashed', 'Majed', 'Nawaf', 'Hussam']
    },
    {
      id: 'gulf_falcons',
      name: 'صقور الخليج',
      nameEn: 'Gulf Falcons',
      short: 'الصقور',
      shortEn: 'Falcons',
      icon: '🔥',
      primary: '#7f1d3a',
      secondary: '#fbbf24',
      shorts: '#1e1b2e',
      socks: '#7f1d3a',
      gkPrimary: '#06b6d4',
      pattern: 'halves',
      rating: 4,
      style: 'انطلاقات مرتدة وتسديدات قوية',
      styleEn: 'Counter attacks & long shots',
      aiBase: 0.82,
      roster: ['خالد', 'بدر', 'أكرم', 'ناصر', 'سعد'],
      rosterEn: ['Khalid', 'Bader', 'Akram', 'Nasser', 'Saad']
    },
    {
      id: 'nile_stars',
      name: 'نجوم النيل',
      nameEn: 'Nile Stars',
      short: 'النجوم',
      shortEn: 'Stars',
      icon: '⭐',
      primary: '#dc2626',
      secondary: '#111827',
      shorts: '#111827',
      socks: '#dc2626',
      gkPrimary: '#eab308',
      pattern: 'stripes',
      rating: 4,
      style: 'لعب جماعي وروح قتالية',
      styleEn: 'Teamwork & fighting spirit',
      aiBase: 0.84,
      roster: ['عمر', 'حازم', 'مروان', 'إسلام', 'أحمد'],
      rosterEn: ['Omar', 'Hazem', 'Marwan', 'Islam', 'Ahmed']
    },
    {
      id: 'med_waves',
      name: 'أمواج المتوسط',
      nameEn: 'Med Waves',
      short: 'الأمواج',
      shortEn: 'Waves',
      icon: '🌊',
      primary: '#0284c7',
      secondary: '#0f172a',
      shorts: '#0f172a',
      socks: '#0284c7',
      gkPrimary: '#f43f5e',
      pattern: 'band',
      rating: 3,
      style: 'تحكم بالكرة وتوازن تكتيكي',
      styleEn: 'Ball control & tactical balance',
      aiBase: 0.78,
      roster: ['أمين', 'زياد', 'رياض', 'بلال', 'رامي'],
      rosterEn: ['Amine', 'Ziad', 'Riyad', 'Bilal', 'Rami']
    },
    {
      id: 'andalus_kings',
      name: 'ملوك الأندلس',
      nameEn: 'Andalus Kings',
      short: 'الملوك',
      shortEn: 'Kings',
      icon: '👑',
      primary: '#f1f5f9',
      secondary: '#d97706',
      shorts: '#f8fafc',
      socks: '#d97706',
      gkPrimary: '#10b981',
      pattern: 'classic',
      rating: 5,
      style: 'حسم هجومي وتهديف متقن',
      styleEn: 'Clinical finishing & flair',
      aiBase: 0.94,
      roster: ['سامي', 'لؤي', 'فارس', 'يزيد', 'حمزة'],
      rosterEn: ['Sami', 'Loay', 'Fares', 'Yazeed', 'Hamza']
    },
    {
      id: 'coast_storm',
      name: 'عاصفة الساحل',
      nameEn: 'Coast Storm',
      short: 'العاصفة',
      shortEn: 'Storm',
      icon: '⚡',
      primary: '#6d28d9',
      secondary: '#22d3ee',
      shorts: '#1e1b4b',
      socks: '#22d3ee',
      gkPrimary: '#f97316',
      pattern: 'sash',
      rating: 3,
      style: 'مراوغات جريئة وسرعة عالية',
      styleEn: 'Bold dribbling & blistering pace',
      aiBase: 0.8,
      roster: ['آدم', 'تامر', 'جاد', 'قصي', 'معاذ'],
      rosterEn: ['Adam', 'Tamer', 'Jad', 'Qusay', 'Muath']
    }
  ];

  const TOURNAMENTS = [
    {
      id: 'elite_cup',
      name: 'كأس النخبة',
      nameEn: 'Elite Cup',
      icon: '🏆',
      difficultyLabel: 'متوسط',
      difficultyLabelEn: 'Medium',
      aiScale: 0.86,
      roundRewards: { qf: 45, sf: 70, final: 140 },
      goalBonus: 12,
      dribbleBonus: 6,
      assistBonus: 10,
      cleanSheetBonus: 25
    },
    {
      id: 'continental_cup',
      name: 'كأس القارات',
      nameEn: 'Continental Cup',
      icon: '🥇',
      difficultyLabel: 'صعب',
      difficultyLabelEn: 'Hard',
      aiScale: 1.0,
      roundRewards: { qf: 75, sf: 115, final: 220 },
      goalBonus: 18,
      dribbleBonus: 9,
      assistBonus: 14,
      cleanSheetBonus: 40
    },
    {
      id: 'world_legends',
      name: 'كأس العالم للأندية',
      nameEn: 'Club World Legends',
      icon: '👑',
      difficultyLabel: 'أسطوري',
      difficultyLabelEn: 'Legendary',
      aiScale: 1.15,
      roundRewards: { qf: 120, sf: 180, final: 350 },
      goalBonus: 25,
      dribbleBonus: 12,
      assistBonus: 20,
      cleanSheetBonus: 60
    }
  ];

  const ATTRIBUTES = [
    {
      id: 'pace',
      name: 'السرعة والانطلاق',
      nameEn: 'Pace & Sprint',
      icon: '⚡',
      desc: 'تزيد سرعة الجري والتسارع لتجاوز المدافعين في المساحات.',
      descEn: 'Boosts top sprint speed and acceleration into open space.',
      maxLevel: 10,
      baseCost: 15,
      stepCost: 12
    },
    {
      id: 'dribbling',
      name: 'المراوغة والتحكم',
      nameEn: 'Dribbling & Control',
      icon: '🌀',
      desc: 'تحكّم ألصق بالكرة، التفاف أسلس، وتقليل وقت انتظار المهارات.',
      descEn: 'Tighter ball control, sharper turns, and shorter skill cooldowns.',
      maxLevel: 10,
      baseCost: 15,
      stepCost: 12
    },
    {
      id: 'shooting',
      name: 'التسديد والدقة',
      nameEn: 'Shooting & Curve',
      icon: '🎯',
      desc: 'قوة تسديد أعلى وانحناء أجمل نحو الزوايا البعيدة.',
      descEn: 'Stronger shot power and better curl toward the corners.',
      maxLevel: 10,
      baseCost: 15,
      stepCost: 12
    },
    {
      id: 'stamina',
      name: 'اللياقة والتحمل',
      nameEn: 'Stamina & Recovery',
      icon: '💚',
      desc: 'مخزون طاقة أكبر وسرعة تعافٍ أعلى أثناء الضغط والجري.',
      descEn: 'Larger stamina bar and faster recovery while sprinting.',
      maxLevel: 10,
      baseCost: 14,
      stepCost: 10
    },
    {
      id: 'tackling',
      name: 'الدفاع وقطع الكرة',
      nameEn: 'Tackling & Defense',
      icon: '🛡️',
      desc: 'مدى تدخل أوسع وسرعة افتكاك الكرة من أقدام الخصم.',
      descEn: 'Wider tackle reach and quicker ball recovery on defense.',
      maxLevel: 10,
      baseCost: 14,
      stepCost: 10
    }
  ];

  const SKILL_MOVES = [
    {
      id: 'stepover',
      name: 'مراوغة الخطوة',
      nameEn: 'Stepover Feint',
      short: 'خطوة',
      shortEn: 'Stepover',
      key: 'Q',
      altKey: '1',
      icon: '👣',
      desc: 'خدعة سريعة بالساقين مع انطلاقة جانبية تُربك المدافع أمامك.',
      descEn: 'Quick lateral leg feint with a burst that freezes the defender.',
      unlockCost: 0,
      maxLevel: 3,
      upgradeCosts: [0, 35, 70],
      baseCooldown: 2.3,
      stunRadius: 4.4,
      stunDuration: 1.0,
      burstSpeed: 13.5
    },
    {
      id: 'roulette',
      name: 'الدوران ٣٦٠',
      nameEn: 'Roulette 360',
      short: 'دوران',
      shortEn: 'Roulette',
      key: 'E',
      altKey: '2',
      icon: '🔄',
      desc: 'التفاف كامل حول الكرة بانسيابية لتجاوز الخصم المندفع.',
      descEn: 'Silky 360-degree spin gliding right past oncoming tacklers.',
      unlockCost: 0,
      maxLevel: 3,
      upgradeCosts: [0, 40, 80],
      baseCooldown: 3.1,
      stunRadius: 4.9,
      stunDuration: 1.25,
      burstSpeed: 12.8
    },
    {
      id: 'elastico',
      name: 'المراوغة الخادعة',
      nameEn: 'Elastico Whip',
      short: 'خادعة',
      shortEn: 'Elastico',
      key: 'R',
      altKey: '3',
      icon: '⚡',
      desc: 'تمويه خاطف يميناً ثم يساراً يسقط المدافعين في محيط واسع.',
      descEn: 'Lightning double-cut whip that beats defenders in a wide cone.',
      unlockCost: 35,
      maxLevel: 3,
      upgradeCosts: [35, 55, 95],
      baseCooldown: 3.8,
      stunRadius: 5.5,
      stunDuration: 1.5,
      burstSpeed: 14.5
    },
    {
      id: 'rainbow',
      name: 'قوس قزح',
      nameEn: 'Rainbow Flick',
      short: 'قزح',
      shortEn: 'Rainbow',
      key: 'C',
      altKey: '4',
      icon: '🌈',
      desc: 'رفع الكرة في قوس فوق رأس المدافع ثم الانطلاق لاستلامها!',
      descEn: 'Flicks the ball in a high arc over the defender as you sprint past!',
      unlockCost: 55,
      maxLevel: 3,
      upgradeCosts: [55, 75, 120],
      baseCooldown: 4.8,
      stunRadius: 5.8,
      stunDuration: 1.65,
      burstSpeed: 13.8
    }
  ];

  const DEFAULT_NAMES = ['طارق', 'ياسين', 'كريم', 'سالم', 'أمين', 'خالد', 'فارس', 'عمر', 'زياد', 'بدر'];
  const DEFAULT_NAMES_EN = ['Tariq', 'Yassine', 'Karim', 'Salem', 'Amine', 'Khalid', 'Fares', 'Omar', 'Ziad', 'Bader'];

  function createDefaultSave() {
    return {
      created: false,
      lang: 'ar',
      matchDuration: 120,
      muted: false,
      points: 20,
      player: {
        name: 'طارق النجم',
        number: 10,
        position: 'ST',
        build: 'balanced',
        skin: '#ce9469',
        hairStyle: 'short',
        hairColor: '#141416',
        eyeColor: '#2c1e16',
        beard: 'stubble',
        boots: '#f5b942',
        accessory: 'captain',
        celebration: 'slide'
      },
      teamId: 'riyadh_eagles',
      attrs: {
        pace: 2,
        dribbling: 2,
        shooting: 2,
        stamina: 2,
        tackling: 1
      },
      skills: {
        stepover: 1,
        roulette: 1,
        elastico: 0,
        rainbow: 0
      },
      selectedTournamentId: 'elite_cup',
      brackets: {},
      trophies: {},
      stats: {
        matches: 0,
        wins: 0,
        losses: 0,
        goals: 0,
        assists: 0,
        dribbles: 0
      }
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      const base = createDefaultSave();
      return {
        ...base,
        ...parsed,
        player: { ...base.player, ...(parsed.player || {}) },
        attrs: { ...base.attrs, ...(parsed.attrs || {}) },
        skills: { ...base.skills, ...(parsed.skills || {}) },
        brackets: parsed.brackets || {},
        trophies: parsed.trophies || {},
        stats: { ...base.stats, ...(parsed.stats || {}) }
      };
    } catch (e) {
      return createDefaultSave();
    }
  }

  function writeSave(save) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (e) {
      // Ignore storage quota / private mode errors
    }
  }

  function getTeam(id) {
    return TEAMS.find(t => t.id === id) || TEAMS[0];
  }

  function getTournament(id) {
    return TOURNAMENTS.find(t => t.id === id) || TOURNAMENTS[0];
  }

  function getRoundLabel(roundKey) {
    if (roundKey === 'qf') return G.i18n.t('roundQF');
    if (roundKey === 'sf') return G.i18n.t('roundSF');
    return G.i18n.t('roundFinal');
  }

  function getAttrCost(attrDef, currentLevel) {
    if (currentLevel >= attrDef.maxLevel) return null;
    return attrDef.baseCost + (currentLevel - 1) * attrDef.stepCost;
  }

  function getSkillCost(skillDef, currentLevel) {
    if (currentLevel >= skillDef.maxLevel) return null;
    return skillDef.upgradeCosts[currentLevel];
  }

  function calcOVR(save) {
    const a = save.attrs;
    const sum = a.pace + a.dribbling + a.shooting + a.stamina + a.tackling;
    const skillBonus = Object.values(save.skills).reduce((acc, v) => acc + v, 0);
    return Math.min(99, Math.round(58 + sum * 0.92 + skillBonus * 1.1));
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function generateBracket(playerTeamId, tournamentId) {
    const others = shuffle(TEAMS.filter(t => t.id !== playerTeamId).map(t => t.id));
    const seeded = [playerTeamId, ...others.slice(0, 7)];
    return {
      tournamentId,
      round: 'qf',
      playerTeamId,
      qf: [
        { a: seeded[0], b: seeded[1], sa: null, sb: null, winner: null },
        { a: seeded[2], b: seeded[3], sa: null, sb: null, winner: null },
        { a: seeded[4], b: seeded[5], sa: null, sb: null, winner: null },
        { a: seeded[6], b: seeded[7], sa: null, sb: null, winner: null }
      ],
      sf: [
        { a: null, b: null, sa: null, sb: null, winner: null },
        { a: null, b: null, sa: null, sb: null, winner: null }
      ],
      final: [
        { a: null, b: null, sa: null, sb: null, winner: null }
      ],
      championId: null
    };
  }

  function simulateMatch(teamAId, teamBId) {
    const ta = getTeam(teamAId);
    const tb = getTeam(teamBId);
    let sa = Math.floor(Math.random() * 3) + (ta.rating >= tb.rating ? 1 : 0);
    let sb = Math.floor(Math.random() * 3) + (tb.rating > ta.rating ? 1 : 0);
    if (sa === sb) {
      if (Math.random() < 0.5) sa += 1;
      else sb += 1;
    }
    return { sa, sb, winner: sa > sb ? teamAId : teamBId };
  }

  function advanceBracket(bracket, playerHomeScore, playerAwayScore) {
    const round = bracket.round;
    const matches = bracket[round];
    if (!matches) return bracket;

    const pTeam = bracket.playerTeamId;
    matches.forEach(m => {
      if (m.a === pTeam || m.b === pTeam) {
        if (m.a === pTeam) {
          m.sa = playerHomeScore;
          m.sb = playerAwayScore;
        } else {
          m.sa = playerAwayScore;
          m.sb = playerHomeScore;
        }
        m.winner = playerHomeScore > playerAwayScore ? pTeam : (m.a === pTeam ? m.b : m.a);
      } else if (m.a && m.b && !m.winner) {
        const res = simulateMatch(m.a, m.b);
        m.sa = res.sa;
        m.sb = res.sb;
        m.winner = res.winner;
      }
    });

    const playerWon = playerHomeScore > playerAwayScore;
    if (!playerWon) {
      bracket.round = 'eliminated';
      return bracket;
    }

    if (round === 'qf') {
      bracket.sf[0].a = bracket.qf[0].winner;
      bracket.sf[0].b = bracket.qf[1].winner;
      bracket.sf[1].a = bracket.qf[2].winner;
      bracket.sf[1].b = bracket.qf[3].winner;
      bracket.round = 'sf';
    } else if (round === 'sf') {
      bracket.final[0].a = bracket.sf[0].winner;
      bracket.final[0].b = bracket.sf[1].winner;
      bracket.round = 'final';
    } else if (round === 'final') {
      bracket.championId = pTeam;
      bracket.round = 'champion';
    }
    return bracket;
  }

  function getNextOpponentId(bracket) {
    if (!bracket || bracket.round === 'champion' || bracket.round === 'eliminated') return null;
    const matches = bracket[bracket.round];
    const pTeam = bracket.playerTeamId;
    const pm = matches.find(m => m.a === pTeam || m.b === pTeam);
    if (!pm) return null;
    return pm.a === pTeam ? pm.b : pm.a;
  }

  G.data = {
    STORAGE_KEY,
    CREATOR_OPTIONS,
    TEAMS,
    TOURNAMENTS,
    ATTRIBUTES,
    SKILL_MOVES,
    DEFAULT_NAMES,
    DEFAULT_NAMES_EN,
    createDefaultSave,
    loadSave,
    writeSave,
    getTeam,
    getTournament,
    getRoundLabel,
    getAttrCost,
    getSkillCost,
    calcOVR,
    generateBracket,
    advanceBracket,
    getNextOpponentId
  };
})(window.GAME);
