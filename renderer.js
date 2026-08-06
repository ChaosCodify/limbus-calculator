/* ===================================================================
   LIMBUS COMPANY TOOLKIT — renderer.js
   =================================================================== */

const el = (id) => document.getElementById(id);

/* ===================== GAME CONSTANTS ===================== */

const BP_XP_PER_LEVEL = 10;
const CRATES_PER_LEVEL_FREE = 1;
const CRATES_PER_LEVEL_PREMIUM = 3;
const WEEKLY_BONUSES = 3;
const ENK_PER_MODULE = 20;
const NATURAL_ENK_PER_DAY = 240; // 1 per 6 min
const SHARD_TARGET_DEFAULT = 400;

const MD = {
  normal: { bonusXP: 45, noBonusXP: 30, moduleCost: 5 },
  hard:   { bonusXP: [75, 80, 95], allBonusXP: 225, noBonusXP: 30, moduleCost: 6 },
};

const THREAD_LUX = {
  level60: { clear: { enk: 2, thread: 6 }, skip: { enk: 4, thread: 9 } },
  bonusMultiplier: 2,
  dailyBonuses: 3,
};

const ID_UPTIE_COST = {
  '1★': [ null, null, { T: 0, S: 0 }, { T: 0, S: 0 }, { T: 50, S: 20 } ],
  '2★': [ null, null, { T: 10, S: 0 }, { T: 40, S: 0 }, { T: 100, S: 30 } ],
  '3★': [ null, null, { T: 20, S: 0 }, { T: 80, S: 0 }, { T: 150, S: 50 } ],
};

const EGO_SPIN_COST = {
  ZAYIN: [ null, null, { T: 20, S: 0 }, { T: 60, S: 0 }, { T: 110, S: 80 }, { SC: 125 } ],
  TETH:  [ null, null, { T: 25, S: 0 }, { T: 70, S: 0 }, { T: 130, S: 90 }, { SC: 150 } ],
  HE:    [ null, null, { T: 30, S: 0 }, { T: 80, S: 0 }, { T: 150, S: 100 }, { SC: 175 } ],
  WAW:   [ null, null, { T: 35, S: 0 }, { T: 90, S: 0 }, { T: 170, S: 150 }, { SC: 225 } ],
};

/* ===================== UTILITY ===================== */

const BP = () => el('bp-select').value;
const BP_CRATES_PER_LEVEL = () => BP() === 'premium' ? CRATES_PER_LEVEL_PREMIUM : CRATES_PER_LEVEL_FREE;

function clamp(n) { return Number.isFinite(n) && n > 0 ? n : 0; }

function roundUp(n) { return Math.ceil(n); }

/* ——— Probabilistic helpers ——— */

function stdDevChests(n) { return Math.sqrt(n * 2 / 3); }

function probGetEnough(needed, n) {
  if (n <= 0 || needed <= 0) return needed <= 0 ? 1 : 0;
  const mean = 2 * n;
  const sd = stdDevChests(n);
  if (sd === 0) return needed <= mean ? 1 : 0;
  const z = (needed - 0.5 - mean) / sd;
  // standard normal CDF approximation
  const a = Math.abs(z);
  const cdf = 0.5 * (1 + Math.tanh((z * (2 / Math.PI)) * (1 + 0.044715 * (z * z)))); // very fast approx
  return 1 - cdf;
}

function chestsForConfidence(needed, conf) {
  if (needed <= 0) return 0;
  let lo = 0, hi = Math.ceil(needed / 1); // worst case
  // expand hi if needed
  while (probGetEnough(needed, hi) < conf) hi *= 2;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (probGetEnough(needed, mid) >= conf) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

function shardFloorAtConfidence(n, conf) {
  if (n <= 0) return 0;
  const mean = 2 * n;
  const sd = stdDevChests(n);
  if (sd === 0) return mean;
  // We want the value V such that P(S >= V) >= conf, i.e. the (1-conf) quantile
  // Using normal approximation: V ≈ mean - 0.5 - z_{conf} * sd
  // z values: 0.90 → -1.282, 0.95 → -1.645
  const z = conf >= 0.95 ? -1.645 : -1.282;
  return Math.max(0, Math.floor(mean + z * sd));
}

/* ===================== PAGE NAVIGATION ===================== */

function switchPage(pageName) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelector(`.page[data-page="${pageName}"]`).classList.add('active');
  document.querySelector(`.nav-item[data-page="${pageName}"]`).classList.add('active');
}

document.querySelectorAll('.nav-item:not(.disabled)').forEach(item => {
  item.addEventListener('click', () => switchPage(item.dataset.page));
});

/* ===================== SHARD CALCULATOR ===================== */

let shardDirection = 'chests-needed';

document.querySelectorAll('.dir-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.dir-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    shardDirection = btn.dataset.dir;
    const suffix = shardDirection === 'chests-needed' ? 'chests' : 'reverse';
    document.querySelectorAll('.dir-fields').forEach(f => f.style.display = 'none');
    document.querySelectorAll('.dir-results').forEach(r => r.style.display = 'none');
    document.getElementById(`shard-fields-${suffix}`).style.display = 'block';
    document.getElementById(`shard-result-${suffix}`).style.display = 'block';
    calcShard();
  });
});

el('toggle-shard-advanced').addEventListener('click', () => {
  const f = el('shard-advanced-fields');
  const h = f.style.display !== 'none';
  f.style.display = h ? 'none' : 'block';
  el('toggle-shard-advanced').textContent = 'Adjust crate yield range ' + (h ? '\u25BE' : '\u25B4');
});

function calcShard() {
  let min = clamp(parseFloat(el('shard-min-yield').value)) || 1;
  let max = clamp(parseFloat(el('shard-max-yield').value)) || 3;
  if (max < min) [min, max] = [max, min];
  const avg = (min + max) / 2;

  if (shardDirection === 'chests-needed') {
    const current = clamp(parseFloat(el('shard-current').value));
    const target = clamp(parseFloat(el('shard-target').value));
    const needed = Math.max(target - current, 0);

    const expected = needed === 0 ? 0 : roundUp(needed / avg);
    const best = needed === 0 ? 0 : roundUp(needed / max);
    const worst = needed === 0 ? 0 : roundUp(needed / min);
    const buffered = roundUp(expected * 1.15);
    const safe = needed === 0 ? 0 : chestsForConfidence(needed, 0.95);

    el('shard-result-expected').textContent = expected.toLocaleString();
    el('shard-result-best').textContent = best.toLocaleString();
    el('shard-result-worst').textContent = worst.toLocaleString();
    el('shard-result-safe').textContent = safe.toLocaleString();
    el('shard-result-needed').textContent = needed.toLocaleString();
    el('shard-result-buffer').textContent = buffered.toLocaleString();
  } else {
    const current = clamp(parseFloat(el('shard-current-r').value));
    const chests = clamp(parseFloat(el('shard-chests-owned').value));

    const exp = Math.floor(chests * avg);
    const best = chests * max;
    const worst = chests * min;
    const safe = shardFloorAtConfidence(chests, 0.90);

    el('shard-rev-expected').textContent = Math.floor(exp).toLocaleString();
    el('shard-rev-best').textContent = best.toLocaleString();
    el('shard-rev-worst').textContent = worst.toLocaleString();
    el('shard-rev-safe').textContent = safe.toLocaleString();
    el('shard-rev-start').textContent = current.toLocaleString();
    el('shard-rev-total').textContent = (current + safe).toLocaleString();
    el('shard-rev-target-status').textContent =
      (current + safe) >= SHARD_TARGET_DEFAULT ? 'met' : 'not met';
    el('shard-rev-target-status').style.color =
      (current + safe) >= SHARD_TARGET_DEFAULT ? 'var(--best)' : 'var(--worst)';
  }

  // Static "400 shards in 2 weeks" info
  const cratesPerLevel2 = BP_CRATES_PER_LEVEL();
  const shardsPerWeek = cratesPerLevel2 * (30 / BP_XP_PER_LEVEL) * 2 * 7;
  const runsPerWeekEst = shardsPerWeek > 0 ? Math.ceil(400 / shardsPerWeek) : '∞';
  el('shard-weekly-runs').textContent = `(${runsPerWeekEst} runs/week)`;
}

[
  'shard-current','shard-target','shard-min-yield','shard-max-yield',
  'shard-current-r','shard-chests-owned','bp-select'
].forEach(id => el(id).addEventListener('input', calcShard));
calcShard();

/* ===================== MD RUNS CALCULATOR ===================== */

function calcMD() {
  const needed = clamp(parseFloat(el('md-shards-needed').value));
  const weeklyLeft = parseInt(el('md-weekly-bonus').value);
  const difficulty = el('md-difficulty').value;
  const farmDays = clamp(parseFloat(el('md-farm-days').value));
  const refills = parseInt(el('md-enk-refills').value);
  const clearType = document.querySelector('#md-clear-type .toggle-btn.active')?.dataset?.clear || 'full';
  const cratesPerLevel = BP_CRATES_PER_LEVEL();

  const clearMult = clearType === 'full' ? 1 : clearType === 'f4' ? 0.85 : 0.65;

  function cratesFromXP(xp) {
    const levels = (xp * clearMult) / BP_XP_PER_LEVEL;
    return levels * cratesPerLevel;
  }

  // Strategy: use weekly bonuses first, then no-bonus runs
  // Per week:
  // - 1 Hard run using all 3 bonuses (225 XP) OR multiple normal runs
  // - Remaining: no-bonus runs

  const moduleCost = difficulty === 'hard' ? MD.hard.moduleCost : MD.normal.moduleCost;
  const bonusModuleCost = difficulty === 'hard' ? 6 : 5;

  // Calculate runs per week
  let bonusRunsPerWeek, bonusXPPerWeek;
  if (difficulty === 'hard') {
    // Hard: use all 3 bonuses in 1 run
    bonusRunsPerWeek = 1;
    bonusXPPerWeek = MD.hard.allBonusXP;
  } else {
    // Normal: 3 separate bonus runs
    bonusRunsPerWeek = 3;
    bonusXPPerWeek = MD.normal.bonusXP * 3;
  }

  const bonusCratesPerWeek = cratesFromXP(bonusXPPerWeek);
  const bonusShardsPerWeek = bonusCratesPerWeek * 2;

  const noBonusXPPerRun = difficulty === 'hard' ? MD.hard.noBonusXP : MD.normal.noBonusXP;
  const noBonusCratesPerRun = cratesFromXP(noBonusXPPerRun);
  const noBonusShardsPerRun = noBonusCratesPerRun * 2;

  // Calculate needed
  let runs = 0;
  let totalModules = 0;
  let weeks = 0;

  let remaining = needed;

  if (weeklyLeft > 0 && bonusShardsPerWeek > 0) {
    if (difficulty === 'hard') {
      const bonusShards = bonusShardsPerWeek;
      if (bonusShards >= remaining) {
        runs += 1;
        totalModules += 6 * Math.min(weeklyLeft, 3); // cost for all used bonuses
        remaining = 0;
        weeks = 1;
      } else {
        const fullWeeks = Math.floor(remaining / bonusShards);
        runs += fullWeeks;
        totalModules += fullWeeks * 6 * 3; // using all 3 each week
        remaining -= fullWeeks * bonusShards;
        weeks += fullWeeks;
        if (remaining > 0) {
          runs += 1;
          totalModules += 6 * 3; // one more week
          remaining = 0;
          weeks += 1;
        }
      }
    } else {
      // Normal mode - per bonus run
      const bonusShardPerRun = cratesFromXP(MD.normal.bonusXP) * 2;
      const availBonus = weeklyLeft;
      let bonusUsed = 0;
      for (let i = 0; i < availBonus && remaining > 0; i++) {
        runs++;
        totalModules += bonusModuleCost;
        remaining -= bonusShardPerRun;
        bonusUsed++;
      }
      if (bonusUsed > 0) weeks += 1;
      // After first week's bonuses, continue weekly
      if (remaining > 0) {
        const weeklyBonusShards = bonusShardPerRun * 3;
        const fullWeeks = Math.floor(remaining / weeklyBonusShards);
        runs += fullWeeks * 3;
        totalModules += fullWeeks * 3 * bonusModuleCost;
        remaining -= fullWeeks * weeklyBonusShards;
        weeks += fullWeeks;
        if (remaining > 0) {
          // Partial week: use bonuses first
          const bonusRunsNeeded = Math.ceil(remaining / bonusShardPerRun);
          const actualBonusRuns = Math.min(bonusRunsNeeded, 3);
          runs += actualBonusRuns;
          totalModules += actualBonusRuns * bonusModuleCost;
          remaining -= actualBonusRuns * bonusShardPerRun;
          weeks += 1;
        }
      }
    }
  }

  // After bonuses exhausted, do no-bonus runs
  if (remaining > 0) {
    if (noBonusShardsPerRun > 0) {
      const noBonusRuns = Math.ceil(remaining / noBonusShardsPerRun);
      runs += noBonusRuns;
      totalModules += noBonusRuns * moduleCost;
    } else {
      runs = Infinity;
    }
  }

  // Enkephalin cost
  const totalEnk = totalModules * ENK_PER_MODULE;
  const enkPerDay = NATURAL_ENK_PER_DAY + refills * 72; // 72 per refill
  const daysWithRefills = Math.ceil(totalEnk / enkPerDay);

  // Best/worst based on crate RNG
  const totalCratesNeeded = Math.ceil(needed / 2);
  const bestRuns = Math.ceil(totalCratesNeeded / 3) / (bonusCratesPerWeek / bonusRunsPerWeek || noBonusCratesPerRun);
  const worstRuns = totalCratesNeeded * 3 / (bonusCratesPerWeek / bonusRunsPerWeek || noBonusCratesPerRun);

  el('md-result-runs').textContent = Number.isFinite(runs) ? Math.ceil(runs).toLocaleString() : '∞';
  el('md-result-best').textContent = Number.isFinite(bestRuns) ? Math.ceil(bestRuns).toLocaleString() : '∞';
  el('md-result-worst').textContent = Number.isFinite(worstRuns) ? Math.ceil(worstRuns).toLocaleString() : '∞';
  el('md-result-modules').textContent = totalModules.toLocaleString();
  el('md-result-weeks').textContent = weeks.toLocaleString();
  el('md-result-enk-days').textContent = daysWithRefills.toLocaleString();

  // Feasibility check
  const fb = el('md-feasibility');
  const fbText = el('md-feasibility-text');
  if (!Number.isFinite(runs) || runs <= 0) {
    fb.className = 'feasibility-badge infeasible';
    fbText.textContent = 'Cannot farm — 0 shards per run with current setup.';
  } else if (needed > 0 && daysWithRefills > 365) {
    fb.className = 'feasibility-badge infeasible';
    fbText.textContent = `Need ${totalEnk.toLocaleString()} enkephalin — would take ${daysWithRefills} days. Not feasible before season end.`;
  } else if (needed > 0 && daysWithRefills > 90) {
    fb.className = 'feasibility-badge warning';
    fbText.textContent = `Need ${totalEnk.toLocaleString()} enk — ~${daysWithRefills} days. Tight if season ends soon.`;
  } else {
    fb.className = 'feasibility-badge feasible';
    fbText.textContent = `Feasible: ${daysWithRefills} days to save ${totalEnk.toLocaleString()} enkephalin (${refills} refills/day).`;
  }

  // Per-week breakdown
  if (runs > 0 && Number.isFinite(runs)) {
    el('md-breakdown').style.display = 'block';
    const bonusShardsText = bonusShardsPerWeek > 0
      ? `${bonusRunsPerWeek} bonus run(s) for ~${Math.floor(bonusShardsPerWeek)} shards`
      : '0 shards from bonuses';
    const noBonusShardsText = noBonusShardsPerRun > 0
      ? `each extra run: ~${Math.floor(noBonusShardsPerRun)} shards`
      : '';
    el('md-breakdown-text').textContent =
      `Per week: ${bonusShardsText}. ${noBonusShardsText}. ` +
      `Runs needed: ${Math.ceil(runs)} (${weeks} week(s) of bonuses). ` +
      `Total: ${totalModules} modules (${totalEnk} enkephalin).`;
  } else {
    el('md-breakdown').style.display = 'none';
  }
}

['md-shards-needed','md-weekly-bonus','md-difficulty','md-enk-refills','bp-select']
  .forEach(id => el(id).addEventListener('change', calcMD));
document.querySelectorAll('#md-clear-type .toggle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#md-clear-type .toggle-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    calcMD();
  });
});
calcMD();

/* ===================== THREAD / UPTIE PLANNER ===================== */

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.querySelector(`.tab-content[data-tab="${btn.dataset.tab}"]`).classList.add('active');
    calcThread();
  });
});

function calcThread() {
  const activeTab = document.querySelector('.tab-content.active').dataset.tab;

  let threadNeeded = 0, shardsNeeded = 0, spinchainsNeeded = 0;

  if (activeTab === 'identity') {
    const rarity = el('id-rarity').value;
    const from = parseInt(el('id-uptie-from').value);
    const to = parseInt(el('id-uptie-to').value);
    const costs = ID_UPTIE_COST[rarity];
    for (let t = from + 1; t <= to; t++) {
      if (costs[t]) {
        threadNeeded += costs[t].T || 0;
        shardsNeeded += costs[t].S || 0;
      }
    }
  } else {
    const risk = el('ego-risk').value;
    const from = parseInt(el('ego-spin-from').value);
    const to = parseInt(el('ego-spin-to').value);
    const costs = EGO_SPIN_COST[risk];
    for (let t = from + 1; t <= to; t++) {
      if (costs[t]) {
        threadNeeded += costs[t].T || 0;
        shardsNeeded += costs[t].S || 0;
        spinchainsNeeded += costs[t].SC || 0;
      }
    }
  }

  const cratesNeeded = Math.ceil(shardsNeeded / 2);
  const totalCost = activeTab === 'identity'
    ? `${threadNeeded} Thread + ${shardsNeeded} Shards`
    : `${threadNeeded} Thread + ${shardsNeeded} Shards${spinchainsNeeded ? ' + ' + spinchainsNeeded + ' Spinchains' : ''}`;

  el('thread-result-total').textContent = totalCost;
  el('thread-result-unit').textContent = activeTab === 'identity' ? 'Thread + Shards' : 'Resources';
  el('thread-cost-thread').textContent = threadNeeded.toLocaleString();
  el('thread-cost-shards').textContent = shardsNeeded.toLocaleString();
  el('thread-cost-spinchains').textContent = spinchainsNeeded.toLocaleString();
  el('thread-cost-crates').textContent = cratesNeeded.toLocaleString();

  // Thread farming time
  const farmMode = el('thread-farm-mode').value;
  const refills = parseInt(el('thread-enk-refills').value);
  const enkPerDay = NATURAL_ENK_PER_DAY + refills * 72;

  const luxData = farmMode === 'skip' ? THREAD_LUX.level60.skip : THREAD_LUX.level60.clear;
  const threadPerBonusRun = luxData.thread * THREAD_LUX.bonusMultiplier;
  const threadPerRegularRun = luxData.thread;

  // Per day: 3 bonus runs + remaining enk for regular runs
  const enkPerBonusRun = luxData.enk;
  const enkForBonuses = THREAD_LUX.dailyBonuses * enkPerBonusRun;
  const remainingEnk = Math.max(0, enkPerDay - enkForBonuses);
  const regularRuns = Math.floor(remainingEnk / enkPerBonusRun);
  const threadPerDay = THREAD_LUX.dailyBonuses * threadPerBonusRun + regularRuns * threadPerRegularRun;

  const daysToFarm = threadNeeded > 0 && threadPerDay > 0 ? Math.ceil(threadNeeded / threadPerDay) : 0;

  // Combined farming plan
  const cratesPerLevel_ = BP_CRATES_PER_LEVEL();
  const mdNoBonusShardsPerRun = cratesPerLevel_ * (30 / BP_XP_PER_LEVEL) * 2;

  if (threadNeeded === 0 && shardsNeeded === 0) {
    el('thread-farming-text').textContent = 'No resources required.';
  } else {
    let html = '';
    let totalEnk = 0;

    if (threadNeeded > 0) {
      const enkForThread = daysToFarm * enkPerDay;
      totalEnk += enkForThread;
      html += `<b>Thread</b>: ${daysToFarm} days (${farmMode === 'skip' ? 'Skip' : 'Clear'}) — ` +
        `~${threadPerDay} thread/day at ${enkPerDay} enk/day<br/>`;
    }

    if (shardsNeeded > 0 && mdNoBonusShardsPerRun > 0) {
      const mdRuns = Math.ceil(cratesNeeded / (cratesPerLevel_ * 3));
      const mdEnkTotal = mdRuns * 5 * ENK_PER_MODULE;
      const mdDays = Math.ceil(mdEnkTotal / enkPerDay);
      totalEnk += mdEnkTotal;
      html += `<b>Shards</b> (${cratesNeeded} crates): ~${mdRuns} normal MD runs, ` +
        `${mdDays} days (${mdEnkTotal.toLocaleString()} enk)<br/>`;
    }

    if (threadNeeded > 0 && shardsNeeded > 0) {
      const combinedDays = Math.ceil(totalEnk / enkPerDay);
      html += `<b>Combined total</b>: ~${combinedDays} days (${totalEnk.toLocaleString()} enkephalin)`;
    }

    el('thread-farming-text').innerHTML = html;
  }
}

[
  'id-rarity','id-uptie-from','id-uptie-to',
  'ego-risk','ego-spin-from','ego-spin-to',
  'thread-farm-mode','thread-enk-refills','bp-select'
].forEach(id => el(id).addEventListener('change', calcThread));

// Initial calc
calcThread();

document.addEventListener('contextmenu', e => e.preventDefault());

/* ===================== THEME / SETTINGS ===================== */

const settingsOverlay = el('settings-overlay');
const openSettingsBtn = el('open-settings');
const closeSettingsBtn = el('close-settings');
const pickBgBtn = el('pick-bg');
const clearBgBtn = el('clear-bg');
const bgPathDisplay = el('bg-path-display');
const overlayOpacitySlider = el('overlay-opacity');
const bgLayer = el('bg-layer');
const swatches = document.querySelectorAll('.swatch');

let currentSettings = null;

async function applySettings(settings) {
  currentSettings = settings;

  if (settings.backgroundImage) {
    bgLayer.style.backgroundImage = `url("file://${settings.backgroundImage.replace(/\\/g, '/')}")`;
    bgPathDisplay.textContent = settings.backgroundImage;
  } else {
    bgLayer.style.backgroundImage = 'none';
    bgPathDisplay.textContent = 'No custom background set.';
  }

  document.documentElement.style.setProperty('--overlay-opacity', settings.overlayOpacity);
  overlayOpacitySlider.value = settings.overlayOpacity;

  document.body.setAttribute('data-accent', settings.accent);
  swatches.forEach(sw => {
    sw.classList.toggle('selected', sw.dataset.accent === settings.accent);
  });
}

async function initSettings() {
  try {
    const settings = await window.limbus.getSettings();
    applySettings(settings);
  } catch (e) {
    // Running outside Electron
  }
}

openSettingsBtn.addEventListener('click', () => settingsOverlay.classList.add('open'));
closeSettingsBtn.addEventListener('click', () => settingsOverlay.classList.remove('open'));
settingsOverlay.addEventListener('click', (e) => {
  if (e.target === settingsOverlay) settingsOverlay.classList.remove('open');
});

pickBgBtn.addEventListener('click', async () => {
  try {
    const filePath = await window.limbus.pickBackground();
    if (!filePath) return;
    const updated = await window.limbus.saveSettings({ backgroundImage: filePath });
    applySettings(updated);
  } catch (e) {}
});

clearBgBtn.addEventListener('click', async () => {
  try {
    const updated = await window.limbus.saveSettings({ backgroundImage: null });
    applySettings(updated);
  } catch (e) {}
});

overlayOpacitySlider.addEventListener('input', async (e) => {
  const value = parseFloat(e.target.value);
  document.documentElement.style.setProperty('--overlay-opacity', value);
  try { await window.limbus.saveSettings({ overlayOpacity: value }); } catch (e) {}
});

swatches.forEach(sw => {
  sw.addEventListener('click', async () => {
    const accent = sw.dataset.accent;
    document.body.setAttribute('data-accent', accent);
    swatches.forEach(s => s.classList.toggle('selected', s === sw));
    try { await window.limbus.saveSettings({ accent }); } catch (e) {}
  });
});

initSettings();
