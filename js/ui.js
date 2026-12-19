import { bannerSvg } from './banners.js';
import { pathCardHtml } from './panels.js';
import { RESOURCE_DEFS, RESOURCE_HELP, capOf, TRAIT_DEFS, TERRAIN_DEFS, SEASONS, NOBLE_HOUSES, resourceLabel, activeResourceDefs, tierTitle, yearsLabel } from './data.js';
import { interpolate, computeSuccessChance, attitudeLabel, ownProvinces, reignEpithet } from './engine.js';
import { ICONS } from './icons.js';
import { crestSvg } from './crests.js';
import { crestSvgOf, ensureCrest, hasOwnCrest, blazon } from './heraldry.js';
import { TABS, paintTab } from './tab_icons.js';
import { houseMuster, musterText, boonText, relLabel, housePairs, houseActions } from './houses.js';
import { playMusic, setAllMuted } from './audio.js';
import { rulerPortraitCandidates, memberPortraitCandidates, portraitImg } from './character.js';
import { roleLabel, loyaltyLabel, quirkLabel } from './court.js';
import { councilAdvice } from './council.js';
import { effectiveTraits, injuryWords } from './injuries.js';
import { ENEMIES } from './combat.js';

const DEFAULT_SCENE = 'assets/events/scene_default.jpg';

let typewriterTimer = null;
let typewriterEnabled = true;

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function setTypewriterEnabled(enabled) {
  typewriterEnabled = enabled;
}

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((el) => el.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  // main theme in the menus; in-game the event decides (see main.js)
  if (id !== 'screen-game' && id !== 'screen-ending') playMusic('menu');
}

// ---------- music state shown in the UI ----------

export function setMusicMuted(muted) {
  setAllMuted(muted);
  document.querySelectorAll('[data-action="toggle-music"]').forEach((btn) => {
    btn.innerHTML = muted ? ICONS.mute : ICONS.sound;
    btn.title = muted ? 'Zapnout hudbu' : 'Ztlumit hudbu';
    btn.setAttribute('aria-label', btn.title);
  });
}


export function renderStaticIcons() {
  const back = document.querySelector('.menu-return-button');
  if (back) back.innerHTML = ICONS.menu;
}

export function toast(message) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2900);
}

// ---------- typewriter ----------

function typewrite(el, text, onDone) {
  // no drop cap when the text opens with a one-letter word: "V táboře", not a big V glued to "táboře"
  el.classList.toggle('no-dropcap', /^\S\s/.test(text || ''));
  clearInterval(typewriterTimer);
  typewriterTimer = null;
  el._skipHandler = null;
  if (!typewriterEnabled) {
    el.textContent = text;
    if (onDone) onDone();
    return;
  }
  el.textContent = '';
  let i = 0;
  const finish = () => {
    clearInterval(typewriterTimer);
    typewriterTimer = null;
    el._skipHandler = null;
    el.textContent = text;
    if (onDone) onDone();
  };
  typewriterTimer = setInterval(() => {
    i += 2;
    el.textContent = text.slice(0, i);
    if (i >= text.length) finish();
  }, 18);
  el._skipHandler = finish;
}

// Returns true when there was running text to complete.
export function skipTypewriter() {
  const el = document.getElementById('event-text');
  if (el && el._skipHandler) {
    el._skipHandler();
    return true;
  }
  return false;
}

// ---------- top bar ----------

let previousResourceValues = null;

export function resetResourceMemory() {
  previousResourceValues = null;
}

// ---- the hover bubble of the gauges: what is it, how much, what happens at the bottom ----
let resTip = null;
let resTipState = null;

function showResTip(chip) {
  const state = resTipState;
  if (!state || !chip) return;
  const def = RESOURCE_DEFS.find((d) => d.key === chip.dataset.res);
  if (!def) return;
  const help = RESOURCE_HELP[def.key] || {};
  const text = (help.by && help.by[state.scenario]) || help.text || '';
  const cap = capOf(def.key, state.scenario);
  const value = state.resources[def.key];
  tipBox();
  resTip.innerHTML = `<b>${esc(resourceLabel(def, state.scenario))}</b> <span class="rt-val">${value} / ${cap}</span><p>${esc(text)}</p>${value <= def.critical ? '<p class="rt-warn">Nebezpečně málo.</p>' : ''}`;
  resTip.dataset.res = def.key;
  placeTip(chip);
}

/** The bubble element (one for the gauges and the tabs): created on first use. */
function tipBox() {
  if (!resTip) {
    resTip = document.createElement('div');
    resTip.className = 'res-tip';
    resTip.id = 'res-tip';
    resTip.setAttribute('role', 'tooltip');
    document.body.appendChild(resTip);
  }
  return resTip;
}

/** Shows the bubble under an element, kept inside the window. */
function placeTip(el) {
  resTip.hidden = false;
  const r = el.getBoundingClientRect();
  const w = resTip.offsetWidth;
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  resTip.style.left = `${left}px`;
  resTip.style.top = `${r.bottom + 8}px`;
}

function hideResTip() { if (resTip) resTip.hidden = true; }

function wireResTips(bar) {
  if (bar.dataset.tips) return;
  bar.dataset.tips = '1';
  const chipOf = (e) => e.target.closest && e.target.closest('.resource-chip');
  bar.addEventListener('mouseover', (e) => { const c = chipOf(e); if (c) showResTip(c); });
  // on a touch screen the browser fakes mouse moves after a tap: the bubble then stays until the next tap elsewhere
  let touched = false;
  document.addEventListener('pointerdown', (e) => { touched = e.pointerType === 'touch'; }, true);
  bar.addEventListener('mouseout', (e) => { if (!touched && chipOf(e) && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.resource-chip'))) hideResTip(); });
  bar.addEventListener('focusin', (e) => { const c = chipOf(e); if (c) showResTip(c); });
  bar.addEventListener('focusout', hideResTip);
  // a tap on a phone: the bubble stays until the next tap elsewhere
  bar.addEventListener('click', (e) => { const c = chipOf(e); if (c) showResTip(c); });
  document.addEventListener('click', (e) => { if (!e.target.closest || !e.target.closest('#resource-chips')) hideResTip(); });
  // only the page itself scrolling moves the chips away from the bubble (the story text scrolling inside does not)
  window.addEventListener('scroll', (e) => { if (e.target === document) hideResTip(); }, true);
}

// the short name written under every gauge, so nobody has to guess what an icon means
const CHIP_SHORT = { 'Přízeň vrchnosti': 'Přízeň', 'Přízeň koruny': 'Přízeň', 'Přízeň krále': 'Přízeň', 'Nárok na trůn': 'Nárok', Legitimita: 'Legitimita' };
const chipName = (def, scenario) => { const n = resourceLabel(def, scenario); return CHIP_SHORT[n] || n; };

// ---- the tabs of the book: icon buttons, the name in a bubble ----
export function initBookTabs() {
  const nav = document.querySelector('.book-tabs');
  if (!nav || nav.dataset.icons) return;
  nav.dataset.icons = '1';
  nav.querySelectorAll('.book-tab').forEach((tab) => paintTab(tab, tab.dataset.panel, TABS[tab.dataset.panel].label));
  const tabOf = (e) => e.target.closest && e.target.closest('.book-tab');
  const show = (tab) => {
    tipBox().innerHTML = `<b>${esc(tab.dataset.tipTitle)}</b><p>${esc(tab.dataset.tipText)}</p>`;
    delete resTip.dataset.res;
    placeTip(tab);
  };
  let touch = false;
  document.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; }, true);
  nav.addEventListener('mouseover', (e) => { const t = tabOf(e); if (t && !touch) show(t); });
  nav.addEventListener('mouseout', (e) => { if (tabOf(e) && !touch) hideResTip(); });
  nav.addEventListener('focusin', (e) => { const t = tabOf(e); if (t && !touch && e.target.matches(':focus-visible')) show(t); });
  nav.addEventListener('focusout', hideResTip);
  nav.addEventListener('click', hideResTip);
}

/** A tab changes its name with the stage of life (Rodina / Dvůr, Rody / Vazalové); the picture stays the same. */
function retitleTab(tab, key, label, hint) {
  if (tab.dataset.tabKey === key && tab.dataset.tipTitle === label) return;
  paintTab(tab, key, label, hint);
}

export function renderResourceBar(state) {
  const bar = document.getElementById('resource-chips');
  resTipState = state;
  wireResTips(bar);
  bar.innerHTML = '';
  for (const def of activeResourceDefs(state)) {
    const value = state.resources[def.key];
    const previous = previousResourceValues ? previousResourceValues[def.key] : value;
    const chip = document.createElement('div');
    let flashClass = '';
    if (value !== previous) flashClass = value > previous ? ' flash-pos' : ' flash-neg';
    chip.className = 'resource-chip' + (value <= def.critical ? ' critical' : '') + flashClass;
    chip.dataset.res = def.key;
    chip.tabIndex = 0;
    chip.setAttribute('aria-label', `${resourceLabel(def, state.scenario)}: ${value}`);
    chip.style.setProperty('--chip-color', `var(--res-${def.key})`);
    chip.innerHTML = `<span class="icon">${def.icon}</span><span class="value">${value}</span><span class="name">${esc(chipName(def, state.scenario))}</span>`;
    bar.appendChild(chip);
  }
  previousResourceValues = { ...state.resources };
  // the chips were rebuilt: a bubble over a chip the pointer still rests on follows the new numbers
  const over = bar.querySelector('.resource-chip:hover');
  if (over && resTip && !resTip.hidden) showResTip(over); else if (resTip && !bar.querySelector('.resource-chip:focus')) hideResTip();
}

export function renderReignInfo(state) {
  document.getElementById('reign-name').textContent = `${state.ruler.name} z rodu ${state.dynastyName}${state.cadetBranch ? ' · vedlejší větev' : ''}`;
  const date = `${SEASONS[state.seasonIndex]} · rok ${state.year}`;
  document.getElementById('reign-date').textContent = `${date} · ${state.generation}. generace`;
  document.getElementById('scene-date').textContent = date;
  // the house's own coat of arms, once there is a house to bear one
  const slot = document.getElementById('reign-crest');
  if (slot) {
    slot.hidden = state.scenario === 'sedlak';
    slot.innerHTML = state.scenario === 'sedlak' ? '' : crestSvgOf(ensureCrest(state), 'hs-crest-md');
    slot.title = state.scenario === 'sedlak' ? '' : `Erb rodu ${state.dynastyName}`;
  }
}

export function updateBookTabFlags(state) {
  const anyUnrest = ownProvinces(state).some((p) => p.unrest >= 70);
  const housesTab = document.querySelector('.book-tab[data-panel="houses"]');
  housesTab.hidden = state.scenario === 'sedlak' || !state.houses; // the noble's Rody, the king's Vazalové
  retitleTab(housesTab, 'houses', state.scenario === 'panovnik' ? 'Vazalové' : 'Rody', state.scenario === 'panovnik' ? 'Velké rody pod korunou: hotovost, přízeň a léna.' : undefined);
  document.querySelector('.book-tab[data-panel="war"]').hidden = state.scenario === 'sedlak'; // a peasant wages no wars
  if (state.houses) housesTab.classList.toggle('flagged', (state.scenario === 'slechtic' && state.resources.favor <= 25) || state.houses.some((h) => h.attitude < 25 || h.rebelPending));
  const anyDisloyal = [state.heir, state.spouse, state.chancellor, state.marshal, state.spymaster]
    .some((c) => c.alive && c.loyalty <= 25);
  const mapTab = document.querySelector('.book-tab[data-panel="map"]');
  mapTab.classList.toggle('flagged', anyUnrest);
  const courtTab = document.querySelector('.book-tab[data-panel="court"]');
  courtTab.classList.toggle('flagged', anyDisloyal);
  // a peasant has a family and neighbours, not a court
  const peasant = state.scenario === 'sedlak';
  retitleTab(courtTab, peasant ? 'family' : 'court', peasant ? 'Rodina' : 'Dvůr');
  document.getElementById('court-title').textContent = peasant ? 'Rodina a ves' : 'Dvůr';
  document.getElementById('court-overline').textContent = peasant ? 'Rod a sousedé' : 'Rod a rádci';
  document.getElementById('court-hint').textContent = peasant
    ? 'Klikni na člena rodiny nebo souseda a dozvíš se, kdo to je a co ho ovlivnilo.'
    : 'Klikni na člena dvora a dozvíš se, kdo to je a co ho ovlivnilo.';
}

// ---------- character plaque (bottom of the scene) ----------

function tierLabel(r, state) {
  // a farmer elected reeve carries the office in the village
  if (state && state.scenario === 'sedlak' && state.flags && state.flags.s_rychtar) return r.gender === 'female' ? 'Rychtářka' : 'Rychtář';
  return tierTitle(r.statusTier, r.gender);
}

/** " · pod regentstvím (matka Ludmila)" while a child rules */
function regentNote(state) {
  const c = state.regency;
  const who = c && !c.ended && c.regent ? (c.regent === 'council' ? c.name : `${c.rel} ${c.name}`) : '';
  return who ? ` · pod regentstvím (${esc(who)})` : '';
}

export function renderCharacterPlaque(state, bumpedTrait = null) {
  const r = state.ruler;
  const initial = esc(r.name ? r.name[0] : '?');
  const eff = effectiveTraits(r);
  const hurt = injuryWords(r);
  document.getElementById('character-plaque').innerHTML = `
    <div class="plaque-portrait" data-action="open-character" title="Zobrazit postavu">${initial}${portraitImg(rulerPortraitCandidates(r), r.name)}</div>
    <div class="plaque-id">
      <span class="plaque-name">${esc(r.name)}</span>
      <span class="plaque-sub">${esc(tierLabel(r, state))}${state.cadetBranch ? ' · vedlejší větev' : ''} · ${esc(yearsLabel(r.age))}${regentNote(state)}${state.war && state.war.leader === 'ruler' ? ' · <em class="plaque-hurt">v poli</em>' : ''}${hurt.length ? ` · <em class="plaque-hurt">${esc(hurt.join(', '))}</em>` : ''}</span>
    </div>
    <div class="plaque-traits">
      ${TRAIT_DEFS.map((t) => {
        const low = eff[t.key] < r.traits[t.key];
        return `<span class="plaque-trait${t.key === bumpedTrait ? ' bump' : ''}${low ? ' hurt' : ''}" title="${t.label}${low ? ` ${eff[t.key]} (bez zranění ${r.traits[t.key]})` : ''}">${t.icon}${eff[t.key]}</span>`;
      }).join('')}
    </div>
  `;
}

// ---------- scene + story ----------

export function renderTurnSummary(text) {
  document.getElementById('turn-summary').textContent = text || '';
}

/** News from the roads this season: caravans back home, broken orders. */
export function renderTradeNews(lines) {
  const el = document.getElementById('trade-news');
  el.innerHTML = (lines || []).map((l) => `<li>${esc(l)}</li>`).join('');
  el.hidden = !(lines && lines.length);
}

const imageProbe = new Map();
function probeImage(src) {
  if (!imageProbe.has(src)) {
    imageProbe.set(src, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    }));
  }
  return imageProbe.get(src);
}

/** First existing image from the list (optional per-event art first), else the default scene. */
export async function firstExistingImage(candidates, fallback = DEFAULT_SCENE) {
  for (const src of candidates.filter(Boolean)) {
    if (await probeImage(src)) return src;
  }
  return fallback;
}

let sceneRequest = 0;
export async function setSceneImage(candidates) {
  const list = Array.isArray(candidates) ? candidates : [candidates];
  const ticket = ++sceneRequest;
  const src = await firstExistingImage([...list, DEFAULT_SCENE], null);
  if (ticket !== sceneRequest) return;
  const el = document.getElementById('event-image');
  const url = src ? `url("${src}")` : 'none';
  if (el.style.backgroundImage === url) return;
  el.style.backgroundImage = url;
  el.classList.remove('swap');
  void el.offsetWidth;
  el.classList.add('swap');
}

function hintIcon(hintType, hintKey) {
  const source = hintType === 'trait' ? TRAIT_DEFS : RESOURCE_DEFS;
  const found = source.find((d) => d.key === hintKey);
  return found ? found.icon : ICONS.unknown;
}

export function triggerCardEntrance() {
  const card = document.getElementById('event-card');
  card.classList.remove('event-enter');
  void card.offsetWidth;
  card.classList.add('event-enter');
  card.scrollTop = 0;
}

function resetOutcomeBlocks() {
  document.getElementById('event-extra').innerHTML = '';
  clearCouncil();
  document.getElementById('outcome-label').hidden = true;
  document.getElementById('outcome-effects').hidden = true;
  document.getElementById('outcome-effects').innerHTML = '';
}

function makeChoiceButton(index, iconHtml, label, tagHtml) {
  const btn = document.createElement('button');
  btn.className = 'choice-button';
  btn.innerHTML = `<span class="choice-index">${index + 1}.</span><span class="icon">${iconHtml}</span><span class="choice-label">${label}</span>${tagHtml}`;
  return btn;
}

function bannerChoiceButton(state, choice) {
  const btn = document.createElement('button');
  btn.className = 'choice-button banner-choice';
  const id = choice.banner;
  if (id === 'crown') {
    const k = state.king;
    btn.innerHTML = `${bannerSvg('crown')}<b>Koruna</b><small>${k ? `${k.gender === 'female' ? 'Královna' : 'Král'} ${esc(k.name)}` : ''}</small><em>Jeden trůn, jedna země.</em><span class="bc-att">Přízeň ${state.resources.favor}</span>`;
    return btn;
  }
  const def = NOBLE_HOUSES.find((d) => d.id === id);
  const h = (state.houses || []).find((x) => x.id === id);
  btn.innerHTML = `${bannerSvg(id)}<b>${esc(def.short)}</b><small>${esc(def.trait)}</small><em>${h ? `${h.head.gender === 'female' ? 'Paní' : 'Pán'} ${esc(h.head.name)}` : ''}</em><span class="bc-att">${esc(attitudeLabel(h ? h.attitude : 50))}</span>`;
  return btn;
}

export function renderEventCard(state, event, handlers) {
  triggerCardEntrance();
  resetOutcomeBlocks();
  const g = state.ruler.gender === 'female' ? 'female' : 'male';
  setSceneImage([
    `assets/events/${event.id}_${g}.jpg`, // optional variant matching the ruler's gender
    `assets/events/${event.id}.jpg`,
    `assets/events/${event.id}.png`,
    event.image,
  ]);
  document.getElementById('event-title').textContent = interpolate(state, event.title); // titles may follow the monarch's gender
  renderSceneEcho(state, event);
  const choiceList = document.getElementById('choice-list');
  choiceList.innerHTML = '';
  choiceList.classList.toggle('banner-grid', !!event.banners);

  typewrite(document.getElementById('event-text'), interpolate(state, event.text));

  if (event.type === 'route') {
    event.routeOptions.forEach((option, index) => {
      const terrain = TERRAIN_DEFS[option.terrainKey];
      const riskPct = Math.round(terrain.baseRisk * 100);
      const btn = makeChoiceButton(index, terrain.icon, terrain.label, `<span class="risk-tag">${riskPct}% ${terrain.riskLabel}</span>`);
      btn.addEventListener('click', () => handlers.onRouteSelected(option.terrainKey));
      choiceList.appendChild(btn);
    });
    document.getElementById('event-extra').innerHTML =
      `<button class="map-link" data-action="open-map-routes">${TERRAIN_DEFS.traderoute.icon}Prohlédnout cesty na mapě</button>`;
    return;
  }

  let shown = 0;
  const shownAt = {};
  event.choices.forEach((choice, index) => {
    if (choice.requires && !choice.requires(state)) return; // e.g. needs a secret or a conspiracy
    shownAt[index] = shown;
    let tag = '';
    if (choice.isRoll && choice.combat) {
      const foe = ENEMIES[choice.combat];
      tag = `<span class="risk-tag combat-tag" title="Souboj po kolech s kostkou k6">⚔ Souboj · ${esc(foe ? foe.name : '')}</span>`;
    } else if (choice.isRoll) {
      const pct = Math.round(computeSuccessChance(state, choice) * 100);
      const trait = TRAIT_DEFS.find((d) => d.key === choice.traitKey);
      const res = RESOURCE_DEFS.find((d) => d.key === choice.resourceKey);
      const basis = [
        trait ? `${trait.label} ${effectiveTraits(state.ruler)[trait.key]}` : '',
        res ? `${resourceLabel(res, state.scenario)} ${state.resources[res.key]}` : '',
      ].filter(Boolean).join(' + ');
      tag = `<span class="risk-tag" title="Hod k% — šance závisí na: ${basis || 'náhodě'}">${basis ? `${esc(basis)} · ` : ''}k% · ${pct} %</span>`;
    }
    // a banner to stand under (k_korouhve): the house's banner, its character and how it stands to you (no gifts shown)
    if (choice.banner) {
      const btn = bannerChoiceButton(state, choice);
      shown++;
      btn.addEventListener('click', () => handlers.onChoiceSelected(index));
      choiceList.appendChild(btn);
      return;
    }
    // what a choice costs or brings stays hidden until it is made
    const btn = makeChoiceButton(shown++, hintIcon(choice.hintType, choice.hintKey), esc(interpolate(state, choice.label)), tag); // labels may follow genders too
    btn.addEventListener('click', () => handlers.onChoiceSelected(index));
    choiceList.appendChild(btn);
  });
  renderCouncil(state, event, shownAt);
}

// ---------- the council: advisers recommend a choice (see council.js) ----------

function clearCouncil() {
  const el = document.getElementById('event-council');
  el.innerHTML = '';
  el.hidden = true;
}

function renderCouncil(state, event, shownAt) {
  const el = document.getElementById('event-council');
  const advice = councilAdvice(state, event);
  if (!advice.length) { clearCouncil(); return; }
  el.innerHTML = `<span class="council-title">Rada</span>` + advice.map((a) => {
    const c = a.person;
    const role = roleLabel(a.role, c.gender, state.scenario, state.flags);
    const choice = event.choices[a.index];
    return `<div class="council-row" data-person="${a.role}" role="button" tabindex="0" title="${esc(role)} ${esc(c.name)} · ${esc(loyaltyLabel(c.loyalty, c.gender))}${c.quirk ? ' · ' + esc(quirkLabel(c)) : ''}">
      <div class="council-avatar">${esc(c.name[0])}${portraitImg(memberPortraitCandidates(c, a.role, state.scenario), c.name, 'council-avatar-img')}</div>
      <div class="council-body">
        <span class="council-who">${esc(role)} ${esc(c.name)} <em>${esc(loyaltyLabel(c.loyalty, c.gender).toLowerCase())}</em></span>
        <span class="council-line">„${esc(a.line)}“</span>
        <span class="council-pick">Doporučuje: <b>${shownAt[a.index] + 1}. ${esc(interpolate(state, choice.label))}</b></span>
      </div>
    </div>`;
  }).join('');
  el.hidden = false;
}

// An echo names the old decision it comes from; a crisis says what ran out.
const CRISIS_CAUSES = {
  krize_pokladna: 'Došlo zlato', krize_hlad: 'Došlo jídlo', krize_vojsko: 'Došlo vojsko',
  krize_vira: 'Víra je na dně', krize_posmech: 'Prestiž je na dně',
  krize_uchvatitel: 'Legitimita je na dně', krize_nemilost: 'Králova přízeň je na dně',
};

function renderSceneEcho(state, event) {
  const el = document.getElementById('scene-echo');
  const origin = event.echo && state.echoOrigin;
  el.classList.toggle('crisis', !!event.crisis);
  if (origin) {
    const who = origin.ruler && origin.ruler !== state.ruler.name ? `, kdy vládl${origin.gender === 'female' ? 'a' : ''} ${esc(origin.ruler)}` : '';
    el.innerHTML = `<b>Ozvěna</b>Rok ${origin.year}${who} · ${esc(origin.title)}: „${esc(interpolate(state, origin.choice))}“`;
  } else if (event.crisis) {
    el.innerHTML = `<b>Krize</b>${esc(CRISIS_CAUSES[event.id] || '')}`;
  } else {
    el.innerHTML = '';
  }
  el.hidden = !el.innerHTML;
}

const OUTCOME_LABELS = {
  success: ['Úspěch', 'good'],
  failure: ['Nezdar', 'bad'],
  safe: ['Bez úhony', 'good'],
  danger: ['Nebezpečí', 'bad'],
};

export function renderOutcome(state, result, onContinue) {
  triggerCardEntrance();
  clearCouncil();
  document.getElementById('event-extra').innerHTML = '';

  const labelEl = document.getElementById('outcome-label');
  const label = OUTCOME_LABELS[result.outcome];
  if (label) {
    labelEl.textContent = label[0];
    labelEl.className = `outcome-label ${label[1]}`;
    labelEl.hidden = false;
  } else {
    labelEl.hidden = true;
  }

  const chips = Object.entries(result.effects || {})
    .filter(([key, delta]) => delta && RESOURCE_DEFS.some((d) => d.key === key))
    .map(([key, delta]) => {
      const def = RESOURCE_DEFS.find((d) => d.key === key);
      return `<span class="effect-chip ${delta > 0 ? 'pos' : 'neg'}">${def.icon}${delta > 0 ? '+' : ''}${delta} ${resourceLabel(def, state.scenario)}</span>`;
    });
  if (result.traitGained) {
    const t = TRAIT_DEFS.find((d) => d.key === result.traitGained);
    chips.push(`<span class="effect-chip trait">${t.icon}+1 ${t.label}</span>`);
  }
  for (const note of result.notes || []) {
    chips.push(`<span class="effect-chip note ${note.tone}">${esc(note.text)}</span>`);
  }
  const effectsEl = document.getElementById('outcome-effects');
  effectsEl.innerHTML = chips.map((c, i) => c.replace('class="effect-chip', `style="animation-delay:${0.25 + i * 0.08}s" class="effect-chip`)).join('');
  effectsEl.hidden = chips.length === 0;

  const choiceList = document.getElementById('choice-list');
  choiceList.innerHTML = '';
  const btn = document.createElement('button');
  btn.className = 'choice-button continue-button';
  btn.textContent = 'Pokračovat';
  btn.addEventListener('click', onContinue);
  choiceList.appendChild(btn);

  typewrite(document.getElementById('event-text'), result.text || 'Rozhodnutí bylo učiněno.');
}

// ---------- court panel ----------

export function renderCourtPanel(state) {
  const grid = document.getElementById('court-grid');
  grid.innerHTML = '';
  const f = (c, male, female) => (c.gender === 'female' ? female : male);
  const members = [
    { data: state.ruler, role: state.scenario === 'sedlak' ? f(state.ruler, 'Hospodář', 'Hospodyně') : state.scenario === 'slechtic' ? f(state.ruler, 'Pán', 'Paní') : f(state.ruler, 'Vládce', 'Vládkyně'), extra: tierLabel(state.ruler, state), portraits: rulerPortraitCandidates(state.ruler) },
    // a spouse not yet married and an heir not yet born have no card
    ...['heir', 'spouse', 'chancellor', 'marshal', 'spymaster'].filter((r) => !state[r].none).map((r) => (
      { data: state[r], role: roleLabel(r, state[r].gender, state.scenario, state.flags), portraits: memberPortraitCandidates(state[r], r, state.scenario), person: r })),
  ];
  for (const m of members) {
    const card = document.createElement('button');
    const alive = m.data.alive !== false;
    card.className = 'court-card' + (alive ? '' : ' deceased');
    if (m.person) card.dataset.person = m.person;
    else card.dataset.action = 'open-character';
    card.title = 'Zobrazit detail';
    const name = esc(m.data.name);
    const avatar = `<div class="court-avatar">${esc(m.data.name ? m.data.name[0] : '?')}${portraitImg(m.portraits, m.data.name, 'court-avatar-img')}</div>`;
    const detail = m.data.loyalty !== undefined ? `${loyaltyLabel(m.data.loyalty, m.data.gender)} · ${m.data.loyalty}` : esc(m.extra || '');
    card.innerHTML = `
      ${avatar}
      <div class="role">${m.role}</div>
      <strong>${name}${alive ? '' : ' †'}</strong>
      <div>${yearsLabel(m.data.age)} · ${detail}</div>
      ${m.data.quirk ? `<div class="court-quirk">${esc(quirkLabel(m.data))}</div>` : ''}
      ${m.person === 'heir' && m.data.traits ? `<div class="court-quirk">${TRAIT_DEFS.map((t) => `${t.icon}${m.data.traits[t.key]}`).join(' ')}</div>` : ''}
    `;
    grid.appendChild(card);
  }

  grid.parentElement.querySelector('.ruler-status')?.remove();
  const traitsHost = document.createElement('div');
  traitsHost.className = 'ruler-status';
  const who = state.scenario === 'sedlak' ? ['hospodáře', 'hospodyně'] : state.scenario === 'slechtic' ? ['pána', 'paní'] : ['vládce', 'vládkyně'];
  traitsHost.innerHTML = `<h4>Vlastnosti ${who[state.ruler.gender === 'female' ? 1 : 0]}</h4>` + TRAIT_DEFS.map((t) =>
    `<div class="trait-row"><span>${t.icon}${t.label}</span><span>${effectiveTraits(state.ruler)[t.key]}</span></div>`
  ).join('');
  grid.after(traitsHost);
}

// ---------- houses panel (Šlechtic) ----------

function bar(value, cls) {
  return `<div class="stat-bar"><div class="stat-bar-fill ${cls}" style="width:${value}%"></div></div>`;
}

const attTone = (a) => (a >= 55 ? 'good' : a < 40 ? 'bad' : 'warn');

function hsBar(label, value, cls, text) {
  return `<div class="hs-bar"><span class="hs-bar-l">${label}</span><div class="hs-track"><i class="${cls}" style="width:${value}%"></i></div><b>${text ?? value}</b></div>`;
}

/** The retinue as a thin three-colour bar (spears, bows, horse) with the count in words below. */
function hsTroops(m) {
  const part = (k) => (m.total ? Math.round((m[k] / m.total) * 100) : 0);
  return `<div class="hs-troops" title="${esc(musterText(m))}">
      <div class="hs-troops-bar"><i class="spear" style="width:${part('spear')}%"></i><i class="archer" style="width:${part('archer')}%"></i><i class="horse" style="width:${part('horse')}%"></i></div>
      <small>${m.total} mužů · ${esc(musterText(m))}</small>
    </div>`;
}

/** A house's three strongest ties or feuds, as small crests with a sign. */
function hsRelChips(state, h) {
  const list = state.houses.filter((o) => o.id !== h.id).map((o) => [o, h.rel ? h.rel[o.id] ?? 0 : 0])
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).filter(([, r]) => Math.abs(r) >= 20);
  if (!list.length) return '';
  return `<div class="hs-rels">${list.map(([o, r]) => {
    const od = NOBLE_HOUSES.find((d) => d.id === o.id);
    return `<span class="hs-rel ${r > 0 ? 'good' : 'bad'}" title="${esc(od.name)}: ${relLabel(r)}">${crestSvg(o.id, 'hs-crest-xs')}<span>${esc(od.short)}</span><b>${r > 0 ? '+' : '−'}${Math.abs(r)}</b></span>`;
  }).join('')}</div>`;
}

function hsActions(state, h) {
  const acts = houseActions(state, h.id);
  if (!acts.length) return '';
  return `<div class="hs-actions">${acts.map((a) => `<button class="hs-act" data-house-act="${a.key}" data-house="${h.id}"${a.ok ? '' : ` disabled title="${esc(a.why)}"`}>
      <b>${esc(a.label)}</b><small>${esc(a.ok ? a.hint : a.why)}</small></button>`).join('')}</div>`;
}

function hsHouseCard(state, h) {
  const def = NOBLE_HOUSES.find((d) => d.id === h.id);
  const seat = state.provinces.find((p) => p.id === def.seat);
  const land = seat ? seat.name.replace(/ \(.*\)$/, '') : '';
  const place = def.hold ? `${def.hold.name} · ${land}` : land;
  const friendly = (h.ally || h.married) && h.attitude >= 45;
  const m = houseMuster(h);
  const rising = state.scenario === 'panovnik' && h.rebelPending;
  return `
    <div class="hs-card${rising ? ' rising' : ''}" data-house-card="${h.id}">
      <div class="hs-head">
        ${crestSvg(h.id, 'hs-crest-lg')}
        <div class="hs-id"><span class="role">${esc(place)}</span><strong>${esc(def.name)}</strong>
          <em>${esc(def.trait)}</em>
          <small>${h.head.gender === 'female' ? 'Paní' : 'Pán'} ${esc(h.head.name)}, ${h.head.age} let</small>
          <small class="hs-heirs">${(h.heirs || []).length ? `Dědici: ${(h.heirs || []).map((x) => `${esc(x.name)} (${x.age})`).join(', ')}${h.hostages ? ' · na tvém dvoře' : ''}` : 'Bez dědiců'}</small></div>
      </div>
      <p class="hs-text">${esc(def.text)}</p>
      ${hsBar('Vztah', h.attitude, 'loyalty', `<span class="hs-att ${attTone(h.attitude)}">${attitudeLabel(h.attitude)}</span>`)}
      ${hsBar('Moc rodu', h.power, 'garrison')}
      ${hsTroops(m)}
      <p class="hs-boon${friendly ? ' on' : ''}">${friendly ? 'Přítel rodu' : 'Pro přátele rodu'}: ${esc(boonText(def))}</p>
      ${hsRelChips(state, h)}
      <div class="hs-badges">${h.ally ? '<span class="house-badge good">Spojenec</span>' : ''}${h.married ? '<span class="house-badge gold">Sňatek</span>' : ''}${h.fief ? '<span class="house-badge gold">Léno</span>' : ''}${rising ? '<span class="house-badge bad">Hrozí vzpoura</span>' : ''}</div>
      ${hsActions(state, h)}
    </div>`;
}

/** The ties and feuds of the houses: the strongest pairs with a marker between enmity and kinship. */
function hsRelations(state) {
  const pairs = housePairs(state).filter(([, , r]) => Math.abs(r) >= 15).slice(0, 8);
  if (!pairs.length) return '';
  return `<div class="hs-card hs-relations">
    <h4>Vztahy mezi rody</h4>
    ${pairs.map(([a, b, r]) => {
      const da = NOBLE_HOUSES.find((d) => d.id === a.id);
      const db = NOBLE_HOUSES.find((d) => d.id === b.id);
      return `<div class="hs-pair" title="${esc(da.name)} a ${esc(db.name)}">
        ${crestSvg(a.id, 'hs-crest-sm')}
        <div class="hs-pair-mid"><span>${esc(da.short)} · ${esc(db.short)}</span>
          <div class="hs-axis"><i style="left:${(r + 100) / 2}%" class="${r > 0 ? 'good' : 'bad'}"></i></div>
          <small class="${r > 0 ? 'good' : 'bad'}">${relLabel(r)} (${r > 0 ? '+' : '−'}${Math.abs(r)})</small></div>
        ${crestSvg(b.id, 'hs-crest-sm')}
      </div>`;
    }).join('')}
  </div>`;
}

export function renderHousesPanel(state) {
  const host = document.getElementById('houses-list');
  if (!host || !state.houses || state.scenario === 'sedlak') return; // the houses panel belongs to the noble and the king
  const king = state.scenario === 'panovnik';
  const head = document.getElementById('houses-title');
  if (head) head.textContent = king ? 'Vazalové' : 'Rody';
  const over = document.getElementById('houses-overline');
  if (over) over.textContent = king ? 'Velké rody pod korunou' : 'Koruna a soupeři';
  let top = '';
  if (king) {
    const levy = state.houses.filter((h) => h.attitude >= 35).reduce((acc, h) => {
      const m = houseMuster(h);
      for (const k of ['total', 'spear', 'archer', 'horse']) acc[k] += m[k];
      return acc;
    }, { total: 0, spear: 0, archer: 0, horse: 0 });
    const strong = state.houses.filter((h) => h.power >= 68).length;
    const rising = state.houses.filter((h) => h.rebelPending).length;
    const mood = Math.round(state.houses.reduce((s, h) => s + h.attitude, 0) / state.houses.length);
    const strongText = strong ? `${strong === 1 ? 'Jeden rod je příliš mocný' : strong < 5 ? `${strong} rody jsou příliš mocné` : `${strong} rodů je příliš mocných`}. ` : '';
    top = `<div class="hs-card crown">
      <div class="hs-head"><span class="house-crest">${ICONS.legitimacy}</span>
        <div class="hs-id"><span class="role">Koruna</span><strong>Hotovost vazalů</strong>
        <small>${levy.total} mužů, kdyby všechny rody poslechly</small></div></div>
      ${hsTroops(levy)}
      ${hsBar('Nálada rodů', mood, 'loyalty', `<span class="hs-att ${attTone(mood)}">${attitudeLabel(mood)}</span>`)}
      <p class="hs-text">${rising ? 'V některém z rodů se schyluje k otevřené vzpouře. ' : ''}${strongText}Přízeň, léno a sňatek rody vážou, hotovost je rozhněvá a zkrocení je může vyprovokovat. Každý krok k jednomu rodu zanechá stopu v ostatních.</p>
    </div>`;
  } else {
    const k = state.king;
    const kh = k && k.heir && k.heir.alive ? k.heir : null;
    top = k ? `
    <div class="hs-card crown">
      <div class="hs-head"><span class="house-crest">${ICONS.legitimacy}</span>
        <div class="hs-id"><span class="role">Koruna</span><strong>${k.alive ? `${k.gender === 'female' ? 'Královna' : 'Král'} ${esc(k.name)}` : 'Trůn je prázdný'}</strong>
        <small>${k.alive ? `${k.age} let` : ''}${kh ? ` · ${kh.gender === 'female' ? 'princezna' : 'princ'} ${esc(kh.name)} (${kh.age})` : ' · bez dědice'}</small></div></div>
      ${hsBar('Přízeň krále', state.resources.favor, 'loyalty')}
      ${state.flags.royal_match ? '<span class="house-badge gold">Zasnoubeno s korunou</span>' : ''}
    </div>` : '';
  }
  let tail = '';
  if (!king && state.noble) {
    const plot = state.noble.plot;
    const held = state.provinces.filter((p) => p.owner === 'player').length;
    tail = `
    <div class="hs-card intrigue">
      <h4>Tajná hra</h4>
      <div class="stat-bar-row"><span class="label">Spiknutí</span><div class="plot-steps">${[1, 2, 3].map((i) => `<i class="${i <= plot ? 'on' : ''}"></i>`).join('')}</div><span>${plot}/3</span></div>
      <div class="stat-bar-row"><span class="label">Tajemství</span><span class="secrets">${'✦'.repeat(Math.min(state.noble.secrets, 8)) || '—'}</span><span>${state.noble.secrets}</span></div>
      <p class="hs-text">Cesty k trůnu: nárok po smrti krále (podpoří ho spojenci a sňatek s korunou), spiknutí dovedené do konce, nebo — pro významného šlechtice — otevřené povstání ve válečném tažení. Spojenci zvyšují šance všech tří. Dar rodu přihodí do vztahu kapku vděku, na spojenectví ale potřebuješ příležitost.</p>
      ${state.flags.rebellion ? '<span class="house-badge bad">Otevřená vzpoura proti koruně</span>' : ''}
      ${held > 1 ? `<p class="hs-text">Panství rodu: ${held} kraje.</p>` : ''}
    </div>`;
  }
  const crest = ensureCrest(state);
  const own = `<div class="hs-card own">
      <div class="hs-head">${crestSvgOf(crest, 'hs-crest-lg')}
        <div class="hs-id"><span class="role">${king ? 'Dynastie' : 'Tvůj rod'}</span><strong>${esc(state.dynastyName)}</strong>
        <small>${hasOwnCrest(state) ? esc(blazon(crest)) : 'Rod zatím nemá vlastní erb.'}</small></div></div>
      ${(state.seized || []).length ? `<p class="hs-text">Zabrané državy po vyhubených rodech: ${(state.seized || []).map((x) => esc(x.name)).join(', ')} (každá ročně +1 groš).</p>` : ''}
      ${(state.deadHouses || []).length ? `<p class="hs-text">Vyhubené rody: ${(state.deadHouses || []).map((d) => esc((NOBLE_HOUSES.find((n) => n.id === d.id) || {}).short || d.id)).join(', ')}.</p>` : ''}
      <button class="trade-mini" data-action="edit-crest">${hasOwnCrest(state) ? 'Změnit erb' : 'Navrhnout erb'}</button>
    </div>`;
  host.innerHTML = own + pathCardHtml(state) + top + state.houses.map((h) => hsHouseCard(state, h)).join('') + hsRelations(state) + tail;
}

// ---------- chronicle panel ----------

export function renderChroniclePanel(state) {
  const log = document.getElementById('chronicle-log');
  log.innerHTML = '';
  for (const entry of [...state.chronicle].reverse()) {
    const div = document.createElement('div');
    div.className = 'chronicle-entry';
    div.innerHTML = `<span class="entry-date">${SEASONS[entry.season]} · rok ${entry.year}</span>${esc(entry.text)}`;
    log.appendChild(div);
  }
}

// ---------- panels open/close ----------

export function openPanel(panelName) {
  document.querySelectorAll('.side-panel').forEach((el) => el.classList.remove('open'));
  const el = document.getElementById('panel-' + panelName);
  if (el) el.classList.add('open');
  document.getElementById('panel-overlay').classList.add('dim');
}

export function closePanels() {
  document.querySelectorAll('.side-panel').forEach((el) => el.classList.remove('open'));
  document.getElementById('panel-overlay').classList.remove('dim');
}

export function isPanelOpen() {
  return document.querySelector('.side-panel.open') !== null;
}

// ---------- ending screen ----------

const ENDING_TITLES = {
  death: 'Smrt',
  conquest: 'Dobytí',
  collapse: 'Kolaps',
  golden_age: 'Zlatý věk',
  crowned: 'Korunovace',
  executed: 'Poprava',
  exile: 'Vyhnanství',
  ennobled: 'Erb a tvrz',
  expelled: 'Vyhnání z gruntu',
  ruined: 'Zpustlý grunt',
  empire_peak: 'Říše na vrcholu',
  empire_fall: 'Rozpad říše',
  marsalek: 'Maršálek království',
  magnat: 'Nejmocnější rod',
};
// endings without a painting of their own borrow a scene
const ENDING_FALLBACK = { marsalek: ['assets/events/vojenska_prehlidka.jpg'], magnat: ['assets/events/hostina_slechty.jpg'] };

// endings after which the same save carries on one step higher
const CONTINUE_LABELS = { crowned: 'Vládnout jako panovník', ennobled: 'Pokračovat jako šlechtic' };

export function renderEndingScreen(state, gameOver) {
  const screen = document.getElementById('screen-ending');
  screen.style.removeProperty('--backdrop');
  firstExistingImage([`assets/endings/ending_${gameOver.type}.jpg`, `assets/endings/ending_${gameOver.type}.png`, ...(ENDING_FALLBACK[gameOver.type] || [])], null).then((src) => {
    // absolute URL: a url() inside a custom property resolves against the stylesheet, not the page
    if (src) screen.style.setProperty('--backdrop', `url("${new URL(src, document.baseURI).href}")`);
  });
  // a house that simply died out is not a collapse of the realm
  document.getElementById('ending-title').textContent = gameOver.reason === 'dynasty-extinct' ? 'Rod vymřel' : ENDING_TITLES[gameOver.type] || 'Konec';
  document.getElementById('ending-text').textContent = gameOver.text;
  const epithet = reignEpithet(state);
  const epithetEl = document.getElementById('ending-epithet');
  epithetEl.hidden = !epithet;
  if (epithet) epithetEl.textContent = `Kronika zapíše: ${state.ruler.name} ${epithet.word}, ${epithet.reason}.`;
  const cont = document.getElementById('ending-continue');
  cont.hidden = !CONTINUE_LABELS[gameOver.type];
  if (CONTINUE_LABELS[gameOver.type]) cont.textContent = CONTINUE_LABELS[gameOver.type];
  const years = state.turn > 0 ? Math.ceil(state.turn / SEASONS.length) : 0;
  document.getElementById('ending-stats').innerHTML = [
    [state.scenario === 'panovnik' ? 'Dynastie' : 'Rod', state.dynastyName],
    [state.scenario === 'panovnik' ? 'Let vlády' : 'Let rodu', years],
    ['Generací', state.generation],
    ...['gold', 'stability', 'prestige'].map((k) => [resourceLabel(RESOURCE_DEFS.find((d) => d.key === k), state.scenario), state.resources[k]]),
  ].map(([label, value]) => `<div><span>${label}</span><span>${esc(value)}</span></div>`).join('');
}
