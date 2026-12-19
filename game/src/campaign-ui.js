// campaign-ui.js — 15-Sortie Campaign Atlas, 6-System Hangar Upgrade Shop, and Sortie Complete Debrief telemetry.

import { BIOMES, HANGAR_UPGRADES, MISSIONS, getBiome } from './missions.js';

export function createCampaignUI(callbacks) {
  const els = {
    atlasModal: document.getElementById('atlas-modal'),
    atlasCredits: document.getElementById('atlas-credits'),
    atlasStars: document.getElementById('atlas-stars'),
    atlasCleared: document.getElementById('atlas-cleared'),
    biomeColumns: document.getElementById('biome-columns'),
    selectedBrief: document.getElementById('selected-brief'),
    upgradeList: document.getElementById('upgrade-list'),
    debriefModal: document.getElementById('debrief-modal'),
    debriefCode: document.getElementById('debrief-code'),
    debriefTitle: document.getElementById('debrief-title'),
    debriefStars: document.getElementById('debrief-stars'),
    debriefGrade: document.getElementById('debrief-grade'),
    debriefHonors: document.getElementById('debrief-honors'),
    debriefBars: document.getElementById('debrief-bars'),
    debriefAudit: document.getElementById('debrief-audit'),
    pauseModal: document.getElementById('pause-modal'),
  };

  document.getElementById('btn-atlas-close').addEventListener('click', () => callbacks.onLaunchSelected());
  document.getElementById('btn-debrief-next').addEventListener('click', () => callbacks.onNextSortie());
  document.getElementById('btn-debrief-hangar').addEventListener('click', () => callbacks.onOpenAtlas());
  document.getElementById('btn-debrief-refly').addEventListener('click', () => callbacks.onRefly());
  document.getElementById('btn-resume').addEventListener('click', () => callbacks.onTogglePause());
  document.getElementById('btn-pause-atlas').addEventListener('click', () => callbacks.onOpenAtlas());
  document.getElementById('btn-pause-refly').addEventListener('click', () => callbacks.onRefly());

  function renderAtlasModal(campaign, selectedMissionId, onSelectMission, onBuyUpgrade) {
    els.atlasCredits.textContent = `${campaign.credits} CR`;
    const totalStars = Object.values(campaign.stars).reduce((a, b) => a + b, 0);
    els.atlasStars.textContent = `${totalStars} / ${MISSIONS.length * 3} ★`;
    els.atlasCleared.textContent = `${Object.keys(campaign.stars).length} / ${MISSIONS.length}`;

    els.biomeColumns.innerHTML = '';
    for (const biome of BIOMES) {
      const col = document.createElement('div');
      col.className = 'biome-col';
      col.innerHTML = `<div class="biome-title">${biome.name.toUpperCase()}</div><div class="biome-sub">${biome.subtitle}</div>`;
      for (const m of MISSIONS.filter((x) => x.biomeId === biome.id)) {
        const st = campaign.stars[m.id] ?? 0;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `sortie-card ${m.id === selectedMissionId ? 'selected' : ''}`;
        btn.innerHTML = `
          <div class="sortie-row-top">
            <span class="sortie-code">${m.code}</span>
            <span class="sortie-stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span>
          </div>
          <div class="sortie-name">${m.title}</div>
          <div class="sortie-meta"><span>${m.goalType}</span><span>${m.windKts}kt · +${m.rewardCredits}CR</span></div>
        `;
        btn.addEventListener('click', () => onSelectMission(m.id));
        col.appendChild(btn);
      }
      els.biomeColumns.appendChild(col);
    }

    const sel = MISSIONS.find((m) => m.id === selectedMissionId) ?? MISSIONS[0];
    const selBiome = getBiome(sel.biomeId);
    els.selectedBrief.innerHTML = `
      <div class="brief-text"><strong>${sel.code} ${sel.title}</strong> (${selBiome.name}) — ${sel.brief}</div>
      <div class="brief-tags">
        <span class="brief-tag">ELEV ${sel.elevationFt} FT</span>
        <span class="brief-tag">WIND ${sel.windKts} KTS</span>
        <span class="brief-tag">DAM TARGET ${Math.round(sel.targetDamLevel * 100)}%</span>
      </div>
    `;

    els.upgradeList.innerHTML = '';
    for (const u of HANGAR_UPGRADES) {
      const lvl = campaign.upgrades[u.id] ?? 0;
      const maxed = lvl >= u.maxLevel;
      const cost = maxed ? 0 : u.costs[lvl];
      const canBuy = !maxed && campaign.credits >= cost;
      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div class="upg-head">
          <span class="upg-name">${u.name}</span>
          <div class="upg-pips"><span class="upg-pip ${lvl >= 1 ? 'filled' : ''}"></span><span class="upg-pip ${lvl >= 2 ? 'filled' : ''}"></span></div>
        </div>
        <div class="upg-stat">${u.statLine(lvl)}</div>
        <div class="upg-foot">
          <span class="upg-desc">${u.shortDesc}</span>
          <button type="button" class="upg-btn" ${canBuy ? '' : 'disabled'}>${maxed ? 'MAXED' : `INSTALL ${cost} CR`}</button>
        </div>
      `;
      if (canBuy) card.querySelector('.upg-btn').addEventListener('click', () => onBuyUpgrade(u.id, cost));
      els.upgradeList.appendChild(card);
    }
  }

  function showDebriefModal(debrief, biome) {
    els.debriefCode.textContent = `${debrief.code} · ${biome.name.toUpperCase()} · +${debrief.creditsEarned} CR`;
    els.debriefTitle.textContent = `SORTIE COMPLETE — ${debrief.title.toUpperCase()}`;
    els.debriefStars.textContent = `${'★'.repeat(debrief.stars)}${'☆'.repeat(3 - debrief.stars)}`;
    els.debriefGrade.textContent = debrief.landingGrade;
    els.debriefHonors.innerHTML = debrief.honors.map((h) => `<span class="honor-badge">★ ${h.toUpperCase()}</span>`).join('');

    const bars = [
      { label: 'Valley Area Saved', pct: debrief.savedPct, val: `${debrief.savedPct}%`, color: '#3be083' },
      { label: 'Terrain Regreened', pct: debrief.regreenPct, val: `${debrief.regreenPct}%`, color: '#27c774' },
      { label: 'Wildfires Doused', pct: Math.min(100, Math.round((debrief.firesExtinguished / Math.max(1, debrief.initialFires)) * 100)), val: `${debrief.firesExtinguished} cells`, color: '#ff9c38' },
      { label: 'Dam Reservoir Level', pct: debrief.damPct, val: `${debrief.damPct}% (+${debrief.damAddedPct}%)`, color: '#48e5ff' },
      { label: 'Fuel / Hull Remaining', pct: Math.round((debrief.fuelPct + debrief.hullPct) / 2), val: `${debrief.fuelPct}% / ${debrief.hullPct}%`, color: '#f5bf38' },
    ];
    els.debriefBars.innerHTML = bars.map((b) => `
      <div class="bar-row">
        <span class="bar-label">${b.label}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, Math.min(100, b.pct))}%;background:${b.color}"></div></div>
        <span class="bar-val">${b.val}</span>
      </div>`).join('');

    els.debriefAudit.textContent = `TOUCHDOWN AUDIT (GRADE ${debrief.landingGrade}): ${debrief.touchdownSummary} · Rain Produced: ${debrief.rainMm} mm (${debrief.cloudsSeeded} Rain Walls)`;
    els.debriefModal.hidden = false;
  }

  function setModalState(mode) {
    els.atlasModal.hidden = mode !== 'atlas';
    els.debriefModal.hidden = mode !== 'debrief';
    els.pauseModal.hidden = mode !== 'paused';
  }

  return { renderAtlasModal, showDebriefModal, setModalState };
}
