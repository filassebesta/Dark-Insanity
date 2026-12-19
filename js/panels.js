// The treasury (Pokladna): the season's books, the times, the taxes and the debts.
// Every button carries data-act + data-* and main.js routes it to the model (economy.js).
// No consequences of story choices are shown here, only what already happened.

import { pathOf, PATHS, careerOf, rankTitle, landCount, powerRanking, MAGNATE_LANDS, MAGNATE_SEASONS, PACTS, pactName, pactRival } from './career.js';
import { bannerSvg } from './banners.js';
import { NOBLE_HOUSES } from './data.js';
import { ensureEconomy, TAX_LEVELS, loanOffers, coin, activeSituations, SITUATIONS, situationText, LOAN_TERM } from './economy.js';

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sign = (n) => (n > 0 ? `+${n}` : `${n}`);

function ledgerTable(lines, unit) {
  if (!lines || !lines.length) return '<p class="tr-text">Zatím žádné záznamy. Kniha se plní na konci každého období.</p>';
  const total = lines.reduce((s, l) => s + l.value, 0);
  return `<table class="ledger">
    ${lines.map((l) => `<tr><td>${esc(l.label)}</td><td class="${l.value >= 0 ? 'pos' : 'neg'}">${sign(l.value)}</td></tr>`).join('')}
    <tr class="total"><td>Celkem</td><td class="${total >= 0 ? 'pos' : 'neg'}">${sign(total)} ${unit}</td></tr>
  </table>`;
}

export function renderTreasuryPanel(state) {
  const host = document.getElementById('treasury-body');
  if (!host || !state) return;
  const e = ensureEconomy(state);
  const peasant = state.scenario === 'sedlak';
  const L = e.ledger;
  const sits = activeSituations(state);
  const taxLocked = e.taxYear === state.year;
  document.getElementById('treasury-title').textContent = peasant ? 'Truhla' : 'Pokladna';

  const sitHtml = sits.length
    ? sits.map((s) => `<div class="situation"><strong>${esc(SITUATIONS[s.key].title)}</strong><span>${esc(situationText(state, s))}</span><small>Potrvá ještě ${Math.max(1, s.until - state.turn)} obd.</small></div>`).join('')
    : '<p class="tr-text">V zemi je klid. Žádná neúroda, mor ani horečka.</p>';

  const taxHtml = peasant ? '' : `<div class="hs-card">
      <h4>Daně</h4>
      <div class="tax-row">${Object.entries(TAX_LEVELS).map(([k, t]) => `<button class="tax-btn ${e.tax === k ? 'on' : ''}" data-act="tax" data-key="${k}" ${taxLocked && e.tax !== k ? 'disabled' : ''}>${esc(t.label)}</button>`).join('')}</div>
      <p class="tr-text">${esc(TAX_LEVELS[e.tax].text)}${taxLocked ? ' Letos se daně už měnily.' : ' Daně lze měnit jednou za rok.'}</p>
    </div>`;

  const loans = e.loans.map((l) => `<div class="loan"><span><strong>${esc(l.name)}</strong> ${l.principal} ${coin(state)} · úrok ${Math.round(l.rate * 100)} % · splatnost za ${Math.max(0, l.due - state.turn)} obd.</span>
      <button class="tax-btn" data-act="repay" data-id="${l.id}" ${state.resources.gold < l.principal ? 'disabled' : ''}>Splatit</button></div>`).join('');
  const offers = loanOffers(state).map((o) => `<div class="loan offer"><span><strong>${esc(o.name)}</strong> úrok ${Math.round(o.rate * 100)} % za období${o.why ? ` · <em>${esc(o.why)}</em>` : ''}</span>
      <span class="loan-sizes">${o.sizes.map((s) => `<button class="tax-btn" data-act="loan" data-key="${o.key}" data-amount="${s}" ${o.why ? 'disabled' : ''}>${s}</button>`).join('')}</span></div>`).join('');

  host.innerHTML = `
    <div class="hs-card crown">
      <h4>Kniha příjmů a výdajů${L ? ' · minulé období' : ''}</h4>
      <div class="ledger-cols">
        <div><span class="tr-role">${peasant ? 'Groše' : 'Zlato'}</span>${ledgerTable(L && L.gold, peasant ? 'grošů' : 'zlata')}</div>
        <div><span class="tr-role">${peasant ? 'Zásoby' : 'Jídlo'}</span>${ledgerTable(L && L.food, '')}</div>
      </div>
      <p class="tr-text">Obchod, karavany a události se počítají zvlášť.</p>
    </div>
    <div class="hs-card"><h4>Doba</h4>${sitHtml}</div>
    ${taxHtml}
    <div class="hs-card">
      <h4>Dluhy</h4>
      ${loans || `<p class="tr-text">${peasant ? 'Nikomu nic nedlužíš.' : 'Rod nikomu nic nedluží.'}</p>`}
      <h4 class="tr-sub">Kdo půjčí · na ${LOAN_TERM} období</h4>
      ${offers}
      <p class="tr-text">Úrok se platí každé období. Kdo nesplatí včas, dluh mu naroste o čtvrtinu a věřitel nezapomíná.</p>
    </div>`;
}

// ---------- the house's road and banner (career.js), at the top of the houses panel ----------

export function pathCardHtml(state) {
  if (state.scenario !== 'slechtic') return '';
  const path = pathOf(state);
  const c = careerOf(state);
  const rows = [];
  if (path === 'general') {
    rows.push(`<p class="tr-text"><b>${esc(rankTitle(state) || 'Bez hodnosti')}</b> · sláva vojevůdce ${c.renown}/100${c.war ? ` · válka s Markami: ${['brod', 'Kamenec', 'Vraní pláň', 'mír'][Math.min(3, c.war.stage)]}` : ''}</p>`);
  } else if (path === 'magnate') {
    const rank = powerRanking(state).slice(0, 4);
    rows.push(`<p class="tr-text">Panství rodu: <b>${landCount(state)}</b> (cíl ${MAGNATE_LANDS}) · nejmocnější v zemi ${c.magnateStreak || 0}/${MAGNATE_SEASONS} období</p>`);
    rows.push(`<ol class="pw-rank">${rank.map((r) => `<li class="${r.player ? 'me' : ''}"><span>${esc(r.name)}</span><b>${r.power}</b></li>`).join('')}</ol>`);
  }
  const pact = state.pact;
  let pactHtml = '';
  if (pact) {
    const rival = pactRival(state);
    pactHtml = `<div class="hs-pact">${bannerSvg(pact)}<div><span class="tr-role">Korouhev</span><p class="tr-text"><b>${esc(pactName(state))}</b>. ${esc(PACTS[pact].perk)}${rival ? ` Nepřítel: ${esc(NOBLE_HOUSES.find((d) => d.id === rival).short)}.` : ''}</p></div></div>`;
  }
  return `<div class="hs-card">
    <h4>Cesta rodu</h4>
    <p class="tr-text">${path ? `<b>${esc(PATHS[path].label)}.</b> ${esc(PATHS[path].text)}` : 'Rod se ještě nerozhodl, kudy půjde.'}</p>
    ${rows.join('')}
    ${pactHtml}
  </div>`;
}
