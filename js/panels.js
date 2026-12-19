// The treasury (Pokladna) and the army (Vojsko) panels, and the banner choice.
// Every button carries data-act + data-* and main.js routes it to the model.

import {
  ensureEconomy, TAX_LEVELS, buildOptions, loanOffers, coin, activeSituations, SITUATIONS, situationText,
  landSummary,
} from './economy.js';
import {
  ensureMilitary, maxGenerals, GENERAL_TRAITS, hireCost, rankTitle, PATHS, powerRanking, MAGNATE_LANDS,
  MAGNATE_SEASONS, pactName, pactChoices,
} from './military.js';
import { houseDef, CROWN_BANNER, regionName, dynastyBanner } from './regions.js';
import { bannerSVG } from './heraldry.js';
import { interpolate } from './engine.js';

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sign = (n) => (n > 0 ? `+${n}` : `${n}`);

function ledgerTable(lines, unit) {
  if (!lines || !lines.length) return '<p class="panel-hint">Zatím žádné záznamy.</p>';
  const total = lines.reduce((s, l) => s + l.value, 0);
  return `<table class="ledger">
    ${lines.map((l) => `<tr><td>${esc(l.label)}${l.hint ? ` <small>${esc(l.hint)}</small>` : ''}</td><td class="${l.value >= 0 ? 'pos' : 'neg'}">${sign(l.value)}</td></tr>`).join('')}
    <tr class="total"><td>Celkem za období</td><td class="${total >= 0 ? 'pos' : 'neg'}">${sign(total)} ${unit}</td></tr>
  </table>`;
}

function landsFor(state) {
  if (state.scenario === 'sedlak') return [];
  return state.provinces.filter((p) => !p.lost && (!p.owner || p.owner === 'player'));
}

function buildSection(state, provId, title) {
  const sum = landSummary(state, provId);
  const opts = buildOptions(state, provId);
  const built = sum.built.length ? sum.built.map((b) => `<span class="house-badge">${esc(b)}</span>`).join('') : '<small>Žádné stavby.</small>';
  const doing = sum.building.map((b) => `<span class="house-badge gold">Staví se: ${esc(b.name)} (${Math.max(0, b.done - state.turn)} obd.)</span>`).join('');
  const mint = sum.mint ? '<span class="house-badge gold">Mincovna</span>' : '';
  return `<div class="house-card land-card">
    <h4>${esc(title)}</h4>
    <div class="house-badges">${built}${mint}${doing}</div>
    <div class="build-grid">
      ${opts.map((o) => `<button class="build-btn" data-act="build" data-prov="${provId}" data-key="${o.key}" ${o.why ? 'disabled' : ''} title="${esc(o.why || o.text)}">
        <strong>${esc(o.name)}</strong><span>${o.cost} ${coin(state)} · ${o.time} obd.</span><small>${esc(o.why || o.text)}</small></button>`).join('')}
    </div>
  </div>`;
}

export function renderTreasuryPanel(state) {
  const host = document.getElementById('treasury-body');
  if (!host || !state) return;
  const e = ensureEconomy(state);
  const peasant = state.scenario === 'sedlak';
  const L = e.ledger;
  const unitG = peasant ? 'grošů' : 'zlata';
  const sits = activeSituations(state);
  const taxLocked = e.taxYear === state.year;

  const sitHtml = sits.length
    ? sits.map((s) => `<div class="situation"><strong>${esc(SITUATIONS[s.key].title)}</strong><span>${esc(situationText(state, s))}</span><small>ještě ${Math.max(1, s.until - state.turn)} obd.</small></div>`).join('')
    : '<p class="panel-hint">V zemi je klid. Žádná neúroda, mor ani horečka.</p>';

  const taxHtml = peasant ? '' : `<div class="house-card">
      <h4>Daně</h4>
      <div class="tax-row">${Object.entries(TAX_LEVELS).map(([k, t]) => `<button class="tax-btn ${e.tax === k ? 'on' : ''}" data-act="tax" data-key="${k}" ${taxLocked && e.tax !== k ? 'disabled' : ''} title="${esc(t.text)}">${esc(t.label)}</button>`).join('')}</div>
      <p class="house-text">${esc(TAX_LEVELS[e.tax].text)}${taxLocked ? ' Letos se daně už měnily.' : ' Daně lze měnit jednou za rok.'}</p>
    </div>`;

  const lands = landsFor(state);
  const buildHtml = peasant
    ? buildSection(state, 'farm', 'Stavby na gruntu')
    : lands.map((p) => buildSection(state, p.id, `${regionName(p.id)} · bohatství ${p.wealth}`)).join('');

  const loans = e.loans.map((l) => `<div class="loan"><span><strong>${esc(l.name)}</strong> ${l.principal} ${coin(state)}, úrok ${Math.round(l.rate * 100)} %, splatnost za ${Math.max(0, l.due - state.turn)} obd.</span>
      <button class="tax-btn" data-act="repay" data-id="${l.id}" ${state.resources.gold < l.principal ? 'disabled' : ''}>Splatit</button></div>`).join('');
  const offers = loanOffers(state).map((o) => `<div class="loan offer"><span><strong>${esc(o.name)}</strong> úrok ${Math.round(o.rate * 100)} % za období${o.why ? ` · <em>${esc(o.why)}</em>` : ''}</span>
      <span class="loan-sizes">${o.sizes.map((s) => `<button class="tax-btn" data-act="loan" data-key="${o.key}" data-amount="${s}" ${o.why ? 'disabled' : ''}>${s}</button>`).join('')}</span></div>`).join('');

  host.innerHTML = `
    <div class="house-card crown">
      <h4>Kniha příjmů a výdajů${L ? ` · minulé období` : ''}</h4>
      <div class="ledger-cols">
        <div><span class="role">${peasant ? 'Groše' : 'Zlato'}</span>${ledgerTable(L && L.gold, unitG)}</div>
        <div><span class="role">${peasant ? 'Zásoby' : 'Zásoby jídla'}</span>${ledgerTable(L && L.food, '')}</div>
      </div>
    </div>
    <div class="house-card"><h4>Doba</h4>${sitHtml}</div>
    ${taxHtml}
    ${buildHtml}
    <div class="house-card">
      <h4>Dluhy</h4>
      ${loans || '<p class="panel-hint">Rod nikomu nic nedluží.</p>'}
      <h4 class="sub">Kdo půjčí · na 8 období</h4>
      ${offers}
      <p class="house-text">Úrok se platí každé období. Kdo nesplatí včas, platí čtvrtinu navíc a věřitel nezapomíná.</p>
    </div>`;
}

function generalCard(state, g, hired) {
  const t = GENERAL_TRAITS[g.trait] || {};
  const actions = hired
    ? `${g.lead ? '<span class="house-badge gold">★ Vrchní velitel</span>' : `<button class="tax-btn" data-act="lead" data-id="${g.id}">Svěřit velení</button>`}
       <button class="tax-btn" data-act="dismiss" data-id="${g.id}">Propustit</button>`
    : `<button class="tax-btn" data-act="hire" data-id="${g.id}" ${state.resources.gold < hireCost(g) ? 'disabled' : ''}>Naverbovat · ${hireCost(g)} zlata</button>`;
  return `<div class="general-card ${g.lead ? 'lead' : ''}">
    <div class="general-head"><strong>${esc(g.name)}</strong><small>${g.age} let · ${esc(g.origin)}</small></div>
    <div class="general-stats"><span title="Umění války">Umění ${'◆'.repeat(Math.min(9, g.skill))}${'◇'.repeat(Math.max(0, 9 - g.skill))}</span>
      ${hired ? `<span>Věrnost ${g.loyalty}</span><span>Bitvy ${g.wins || 0}/${g.losses || 0}</span>` : ''}<span>Žold ${g.wage}/obd.</span></div>
    <p class="house-text"><em>${esc(t.label || '')}</em> — ${esc(t.text || '')}</p>
    <div class="general-actions">${actions}</div>
  </div>`;
}

/** What the house needs for its next step: shown so the player knows where the path leads. */
export function careerGoal(state) {
  const m = ensureMilitary(state);
  const r = state.resources;
  const path = state.noble?.path;
  const lands = state.provinces.filter((p) => p.owner === 'player' && !p.lost).length;
  const have = (ok, text) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${text}</li>`;
  const goals = [];
  if (!path) {
    goals.push(have(false, 'Rozcestí rodu přijde, až bude rod pevně v sedle (zhruba od 2. roku).'));
  } else if (path === 'general') {
    if (m.rank <= 1) {
      goals.push('<li class="head">Zemský hejtman</li>', have(m.renown >= 20, `sláva vojevůdce 20 (máš ${m.renown})`), have(r.favor >= 45, `přízeň krále 45 (máš ${r.favor})`));
      goals.push(have(false, 'slávu přinášejí vyhrané bitvy a trestné výpravy'));
    } else if (m.rank === 2) {
      goals.push('<li class="head">Maršálek království</li>', have(m.renown >= 40, `sláva vojevůdce 40 (máš ${m.renown})`), have(r.favor >= 50, `přízeň krále 50 (máš ${r.favor})`));
    } else if (!m.war && !state.flags.won_general) {
      goals.push('<li class="head">Válka</li>', have(false, 'Východní marky se chystají. Drž vojsko silné a vojevůdce po ruce.'));
    } else if (m.war) {
      goals.push('<li class="head">Válka s Východními markami</li>', have(false, `fáze ${Math.min(4, m.war.stage + 1)}/4 · stav ${m.war.score > 0 ? '+' : ''}${m.war.score} (vítězství chce aspoň +2)`));
    } else goals.push(have(true, 'Válka vyhrána. Rod je mečem koruny.'));
  } else if (path === 'magnate') {
    const rank = powerRanking(state).findIndex((x) => x.player) + 1;
    goals.push('<li class="head">Pán země</li>', have(lands >= MAGNATE_LANDS, `${MAGNATE_LANDS} panství (máš ${lands})`), have(rank === 1, `nejmocnější rod (jsi ${rank}.)`),
      have((m.magnateStreak || 0) >= MAGNATE_SEASONS, `vydržet ${MAGNATE_SEASONS} období v řadě (${m.magnateStreak || 0})`));
    if (!state.flags.coalition_faced) goals.push(have(false, 'Pozor: ostatní rody se jednou spojí proti tobě.'));
  } else if (path === 'crown') {
    goals.push('<li class="head">Cesta ke koruně</li>', have(state.noble.plot >= 3, `spiknutí ${state.noble.plot}/3`), have(state.noble.secrets >= 1, `tajemství v rukou: ${state.noble.secrets}`),
      have(state.houses.some((h) => h.ally), 'spojenci mezi rody'), have(!!state.flags.royal_match, 'sňatek s korunou posílí nárok'));
  }
  if (!state.pact) {
    goals.push('<li class="head">Korouhev</li>', have(false, 'Spojence si vybereš, až budeš velmož, zemský hejtman nebo budeš držet 2 panství.'));
  }
  return `<ul class="goal-list">${goals.join('')}</ul>`;
}

export function renderArmyPanel(state) {
  const host = document.getElementById('army-body');
  if (!host || !state) return;
  const m = ensureMilitary(state);
  const max = maxGenerals(state);
  const noble = state.scenario === 'slechtic';
  let career = '';
  if (noble) {
    const path = state.noble.path;
    const rank = rankTitle(state);
    const lands = state.provinces.filter((p) => p.owner === 'player' && !p.lost).length;
    const ranking = powerRanking(state).map((r, i) => `<li class="${r.player ? 'me' : ''}">${i + 1}. ${esc(r.name)} <span>${r.power}</span></li>`).join('');
    career = `<div class="house-card crown">
      <h4>Cesta rodu</h4>
      <p><strong>${path ? esc(PATHS[path].label) : 'Ještě nezvolena'}</strong>${path ? ` — ${esc(interpolate(state, PATHS[path].text))}` : ' — rozhodnutí přijde, až bude rod pevně v sedle.'}</p>
      ${rank ? `<div class="stat-bar-row"><span class="label">Hodnost</span><strong>${esc(rank)}</strong></div>` : ''}
      ${path === 'general' ? `<div class="stat-bar-row"><span class="label">Sláva</span><div class="stat-bar"><div class="stat-bar-fill loyalty" style="width:${m.renown}%"></div></div><span>${m.renown}</span></div>` : ''}
      ${m.war ? `<p class="house-text"><strong>Válka s Východními markami</strong> · fáze ${m.war.stage + 1}/4 · stav ${sign(m.war.score)}</p>` : ''}
      ${path === 'magnate' ? `<p class="house-text">Panství: ${lands}/${MAGNATE_LANDS} · nejmocnější rod ${m.magnateStreak || 0}/${MAGNATE_SEASONS} období v řadě.</p>` : ''}
      <h4 class="sub">Další krok</h4>${careerGoal(state)}
      <h4 class="sub">Moc rodů</h4><ol class="ranking">${ranking}</ol>
    </div>`;
  }
  const hired = m.generals.map((g) => generalCard(state, g, true)).join('') || '<p class="panel-hint">Vojsko vedeš sám. Vojevůdce zvyšuje šanci v bitvách.</p>';
  const cands = max ? m.candidates.map((g) => generalCard(state, g, false)).join('') : '';
  host.innerHTML = `
    <div class="house-card">
      <h4>Vojsko</h4>
      <div class="stat-bar-row"><span class="label">Muži</span><div class="stat-bar"><div class="stat-bar-fill garrison" style="width:${state.resources.army}%"></div></div><span>${state.resources.army}</span></div>
      <p class="house-text">Žold vojsku a platy vojevůdců se platí z pokladny každé období. Vrchní velitel vede každou bitvu.</p>
    </div>
    ${career}
    <div class="house-card"><h4>Vojevůdci · ${m.generals.length}/${max}</h4>${hired}</div>
    ${max ? `<div class="house-card"><h4>Kdo hledá službu · letos</h4>${m.generals.length >= max ? '<p class="panel-hint">Víc vojevůdců teď neuživíš.</p>' : ''}${cands}</div>` : ''}`;
}

/** The banner choice: every great house and the crown as a clickable banner. */
export function renderBannerChoice(state, host, onPick) {
  const opts = pactChoices(state);
  host.innerHTML = `<div class="banner-grid">${opts.map((o) => {
    const spec = o.crown ? CROWN_BANNER : o.banner;
    const tone = o.crown ? '' : o.attitude >= 55 ? 'good' : o.attitude < 40 ? 'bad' : 'warn';
    return `<button class="banner-choice" data-banner="${o.id}">
      ${bannerSVG(spec, { size: 84, image: `assets/banners/${o.id}.png`, label: o.name })}
      <strong>${esc(o.name)}</strong>
      <small>${esc(o.land)}</small>
      ${o.motto ? `<em>„${esc(o.motto)}“</em>` : ''}
      <span class="banner-perk">${esc(o.perk)}</span>
      ${o.crown ? '' : `<span class="banner-meta"><span class="house-att ${tone}">vztah ${o.attitude}</span> · nepřítel: ${esc(o.rival)}</span>`}
    </button>`;
  }).join('')}</div>`;
  host.querySelectorAll('[data-banner]').forEach((b) => b.addEventListener('click', () => onPick(b.dataset.banner)));
}

/** Small banner beside the player's house name (houses panel). */
export function pactBadge(state) {
  if (!state.pact) return '';
  const spec = state.pact === 'crown' ? CROWN_BANNER : houseDef(state.pact).banner;
  return `<div class="pact-line">${bannerSVG(spec, { size: 34 })}<span>Pod korouhví: <strong>${esc(pactName(state))}</strong></span></div>`;
}

export { dynastyBanner };
