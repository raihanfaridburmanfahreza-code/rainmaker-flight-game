// campaign-ui.js — 24-Sortie 4-Biome Campaign Atlas, 12-System Hangar Upgrades & Telemetry Debrief.

import { BIOMES, HANGAR_UPGRADES, MISSIONS, getBiome } from './missions.js';

export function createCampaignUI(cb) {
  const $ = (id) => document.getElementById(id);
  const el = {
    atlasModal: $('atlas-modal'), credits: $('atlas-credits'), stars: $('atlas-stars'), cleared: $('atlas-cleared'),
    biomeCols: $('biome-columns'), brief: $('selected-brief'), upgList: $('upgrade-list'), debriefModal: $('debrief-modal'),
    dCode: $('debrief-code'), dTitle: $('debrief-title'), dStars: $('debrief-stars'), dGrade: $('debrief-grade'),
    dHonors: $('debrief-honors'), dBars: $('debrief-bars'), dAudit: $('debrief-audit'), dScope: $('debrief-scope'), pauseModal: $('pause-modal'),
  };
  $('btn-atlas-close').addEventListener('click', () => cb.onLaunchSelected());
  $('btn-debrief-next').addEventListener('click', () => cb.onNextSortie());
  $('btn-debrief-hangar').addEventListener('click', () => cb.onOpenAtlas());
  $('btn-debrief-refly').addEventListener('click', () => cb.onRefly());
  $('btn-resume').addEventListener('click', () => cb.onTogglePause());
  $('btn-pause-atlas').addEventListener('click', () => cb.onOpenAtlas());
  $('btn-pause-refly').addEventListener('click', () => cb.onRefly());

  function renderAtlasModal(camp, selId, onSelect, onBuy) {
    el.credits.textContent = `${camp.credits} CR`;
    el.stars.textContent = `${Object.values(camp.stars).reduce((a, b) => a + b, 0)} / ${MISSIONS.length * 3} ★`;
    el.cleared.textContent = `${Object.keys(camp.stars).length} / ${MISSIONS.length}`;
    el.biomeCols.innerHTML = '';
    for (const b of BIOMES) {
      const col = document.createElement('div'); col.className = 'biome-col';
      col.innerHTML = `<div class="biome-title">${b.shortName}</div><div class="biome-sub">${b.subtitle}</div>`;
      for (const m of MISSIONS.filter((x) => x.biomeId === b.id)) {
        const st = camp.stars[m.id] ?? 0, btn = document.createElement('button');
        btn.type = 'button'; btn.className = `sortie-card ${m.id === selId ? 'selected' : ''}`;
        btn.innerHTML = `<div class="sortie-row-top"><span class="sortie-code">${m.code}</span><span class="sortie-stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span></div><div class="sortie-name">${m.title}</div><div class="sortie-meta"><span>${m.goalType}</span><span>${m.windKts}kt</span></div>`;
        btn.addEventListener('click', () => onSelect(m.id)); col.appendChild(btn);
      }
      el.biomeCols.appendChild(col);
    }
    const sel = MISSIONS.find((m) => m.id === selId) ?? MISSIONS[0], sb = getBiome(sel.biomeId);
    el.brief.innerHTML = `<div class="brief-text"><strong>${sel.code} ${sel.title}</strong> (${sb.name}) — ${sel.brief}</div><div class="brief-tags"><span class="brief-tag">ELEV ${sel.elevationFt} FT</span><span class="brief-tag">WIND ${sel.windKts} KT</span><span class="brief-tag">DAM ${Math.round(sel.targetDamLevel * 100)}%</span><span class="brief-tag">+${sel.rewardCredits} CR</span></div>`;

    el.upgList.innerHTML = '';
    for (const u of HANGAR_UPGRADES) {
      const lvl = camp.upgrades[u.id] ?? 0, max = lvl >= u.maxLevel, cost = max ? 0 : u.costs[lvl], can = !max && camp.credits >= cost;
      const card = document.createElement('div'); card.className = 'upgrade-card';
      card.innerHTML = `<div class="upg-head"><span class="upg-name">${u.name}</span><div class="upg-pips"><span class="upg-pip ${lvl >= 1 ? 'filled' : ''}"></span><span class="upg-pip ${lvl >= 2 ? 'filled' : ''}"></span></div></div><div class="upg-foot"><span class="upg-stat">${u.statLine(lvl)}</span><button type="button" class="upg-btn" ${can ? '' : 'disabled'}>${max ? 'MAX' : `${cost} CR`}</button></div>`;
      if (can) card.querySelector('.upg-btn').addEventListener('click', () => onBuy(u.id, cost));
      el.upgList.appendChild(card);
    }
  }

  function showDebriefModal(d, biome, camp) {
    el.dCode.textContent = `${d.code} · ${biome.name.toUpperCase()} · +${d.creditsEarned} CR`;
    el.dTitle.textContent = `SORTIE COMPLETE — ${d.title.toUpperCase()}`;
    el.dStars.textContent = `${'★'.repeat(d.stars)}${'☆'.repeat(3 - d.stars)}`;
    el.dGrade.textContent = d.landingGrade;
    el.dHonors.innerHTML = d.honors.map((h) => `<span class="honor-badge">★ ${h.toUpperCase()}</span>`).join('');
    const den = Math.max(d.initialFires, d.firesExtinguished, 1);
    el.dBars.innerHTML = [
      ['Valley Area Saved', d.savedPct, `${d.savedPct}%`, '#3be083'],
      ['Terrain Regreened', d.regreenPct, `${d.regreenPct}%`, '#27c774'],
      ['Wildfires Doused', Math.min(100, Math.round((d.firesExtinguished / den) * 100)), `${d.firesExtinguished}/${den} cells`, '#ff9c38'],
      ['Dam Reservoir Level', d.damPct, `${d.damPct}% (+${d.damAddedPct}%)`, '#48e5ff'],
      ['Fuel Remaining', d.fuelPct, `${d.fuelPct}%`, '#f5bf38'],
      ['Airframe Hull', d.hullPct, `${d.hullPct}%`, '#64d2ff'],
    ].map(([l, p, v, c]) => `<div class="bar-row"><span class="bar-label">${l}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, Math.min(100, p))}%;background:${c}"></div></div><span class="bar-val">${v}</span></div>`).join('');
    el.dAudit.textContent = `TOUCHDOWN AUDIT (GRADE ${d.landingGrade}): ${d.touchdownSummary} · Rain Produced: ${d.rainMm} mm (${d.cloudsSeeded} Rain Walls)`;
    const st = Object.values(camp.stars).reduce((a, b) => a + b, 0), cl = Object.keys(camp.stars).length, ug = Object.values(camp.upgrades).reduce((a, b) => a + b, 0);
    const chips = BIOMES.map((b) => `<span class="scope-chip"><span>${b.shortName}</span><strong>${MISSIONS.filter((m) => m.biomeId === b.id && camp.stars[m.id]).length}/6</strong></span>`).join('');
    el.dScope.innerHTML = `<div class="scope-head">CAMPAIGN ATLAS: <strong>24 SORTIES</strong> · <strong>4 BIOMES</strong> · <strong>12 HANGAR UPGRADES</strong> · CLEARED <strong>${cl}/24</strong> (${st}/72 ★) · TIERS <strong>${ug}/24</strong> · BANK <strong>${camp.credits} CR</strong></div><div class="scope-row">${chips}</div>`;
    el.debriefModal.hidden = false;
  }

  function setModalState(mode) { el.atlasModal.hidden = mode !== 'atlas'; el.debriefModal.hidden = mode !== 'debrief'; el.pauseModal.hidden = mode !== 'paused'; }
  return { renderAtlasModal, showDebriefModal, setModalState };
}
