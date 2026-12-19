// Generals, the noble's road and the banner a house stands under.
//
// Generals (vojevůdci): a lord or a king hires commanders from a yearly list of candidates.
// Each has skill, loyalty, a wage and a character. The lead general can take an army into the
// field instead of the marshal or the ruler (war.js), adds to the odds of army rolls in the
// story, learns from victories and may fall in a lost one.
//
// The noble's road (state.noble.path): at a crossroads the house picks the king's sword
// (general: Hejtman → Zemský hejtman → Maršálek království, then a great war against the
// Marches), the land (magnate: the mightiest house with the most land), or the crown (the
// road of claims and plots the game always had). Both new roads end in their own finale,
// where the chronicle may close in glory or go on.
//
// The banner (state.pact): once the house has risen (great lord, regional commander or the
// master of two lands), the great houses and the crown each offer their banner. The chosen
// house becomes an ally with its own gift; the house that hates it most becomes an enemy.
//
// No DOM here (panels.js and war_ui draw it).

import { clamp, randInt, randomName, NOBLE_HOUSES } from './data.js';
import { makeChronicleEntry } from './state.js';
import { relation } from './houses.js';
import { syncTroops } from './troops.js';

const pick = (list) => list[randInt(0, list.length - 1)];
const houseDef = (id) => NOBLE_HOUSES.find((d) => d.id === id);
const provName = (p) => p.name.replace(/\s*\(.*\)$/, '');

// ---------- generals ----------

export const GENERAL_TRAITS = {
  odvazny: { label: 'Odvážný', text: 'Útočí první. Víc vyhrává, ale při porážce padne víc mužů.', edge: 0.05 },
  opatrny: { label: 'Opatrný', text: 'Šetří muže. Méně slavných vítězství, ale porážka tolik nebolí.', edge: -0.01 },
  lstivy: { label: 'Lstivý', text: 'Léčky, noční přepady a falešné ústupy. Nejlepší, když se bojuje hlavou.', edge: 0.03 },
  oblibeny: { label: 'Oblíbený u mužstva', text: 'Za ním chodí dobrovolníci a vojsko v poli drží morálku.', edge: 0.02 },
  kruty: { label: 'Krutý', text: 'Vyhrává, ale kraje, kudy táhne, to odnesou.', edge: 0.04 },
  zkuseny: { label: 'Zkušený veterán', text: 'Viděl víc bitev než kdokoli u dvora.', edge: 0.03 },
  uplatny: { label: 'Úplatný', text: 'Bojuje za toho, kdo platí. Když je pokladna prázdná, může zběhnout.', edge: 0.02 },
};

const ORIGINS = {
  house: (h) => ({ text: `ze služeb rodu ${houseDef(h).gen}`, house: h }),
  zoldner: () => ({ text: 'žoldnéřský hejtman bez pána' }),
  commoner: () => ({ text: 'syn kováře, vypracoval se od kopiníka' }),
  foreign: () => ({ text: pick(['rytíř z Východních marek', 'kondotiér z Jižní říše', 'vyhnanec ze Severních pustin']) }),
  knight: () => ({ text: 'mladý rytíř bez dědictví' }),
};

export function ensureGenerals(state) {
  if (!state.generals) state.generals = { list: [], candidates: [], candYear: null, nextId: 1 };
  return state.generals;
}

export function maxGenerals(state) {
  if (state.scenario === 'panovnik') return 3;
  if (state.scenario !== 'slechtic') return 0;
  return Math.min(3, 1 + (state.ruler.statusTier >= 4 ? 1 : 0) + (careerOf(state).rank >= 2 ? 1 : 0));
}

function newGeneral(state, kind) {
  const G = ensureGenerals(state);
  const g = Math.random() < 0.15 ? 'female' : 'male';
  const houses = (state.houses || []).map((h) => h.id);
  const origin = kind === 'house' && houses.length ? ORIGINS.house(pick(houses)) : ORIGINS[kind === 'house' ? 'knight' : kind]();
  let skill = { zoldner: randInt(4, 7), commoner: randInt(3, 6), foreign: randInt(4, 8), knight: randInt(2, 4), house: randInt(3, 7) }[kind];
  let trait = pick(Object.keys(GENERAL_TRAITS));
  if (kind === 'zoldner' && Math.random() < 0.5) trait = 'uplatny';
  if (trait === 'zkuseny') skill = Math.min(9, skill + 1);
  const loyalty = clamp({ zoldner: 40, commoner: 70, foreign: 50, knight: 65, house: 55 }[kind] + randInt(-10, 10));
  return {
    id: G.nextId++, name: randomName(g), gender: g, age: kind === 'knight' ? randInt(19, 25) : randInt(28, 54),
    skill, loyalty, trait, origin: origin.text, house: origin.house || null, kind,
    wage: 1 + Math.floor(skill / 4), wins: 0, losses: 0, lead: false,
  };
}

/** Three candidates offered each year (and whenever asked with force). */
export function refreshCandidates(state, force = false) {
  const G = ensureGenerals(state);
  if (!maxGenerals(state)) return;
  if (!force && G.candYear === state.year && G.candidates.length) return;
  const kinds = ['zoldner', 'commoner', 'foreign', 'knight', 'house', 'house'];
  G.candidates = [];
  let guard = 0;
  while (G.candidates.length < 3 && guard++ < 30) {
    const k = pick(kinds);
    if (G.candidates.some((c) => c.kind === k) && k !== 'house') continue;
    G.candidates.push(newGeneral(state, k));
  }
  G.candYear = state.year;
}

export const hireCost = (g) => 4 + g.skill * 2;

export function hireGeneral(state, id) {
  const G = ensureGenerals(state);
  const g = G.candidates.find((c) => c.id === id);
  if (!g) return { error: 'Ten už odjel.' };
  if (G.list.length >= maxGenerals(state)) return { error: `Víc vojevůdců než ${maxGenerals(state)} si teď rod nemůže dovolit.` };
  const cost = hireCost(g);
  if (state.resources.gold < cost) return { error: `Na naverbování potřebuješ ${cost} zlata.` };
  state.resources.gold -= cost;
  G.candidates = G.candidates.filter((c) => c.id !== id);
  if (!G.list.length) g.lead = true;
  G.list.push(g);
  // a house is pleased when one of its own is trusted with command
  const h = g.house && (state.houses || []).find((x) => x.id === g.house);
  if (h) h.attitude = clamp(h.attitude + 4);
  state.chronicle.push(makeChronicleEntry(state, `${g.name} (${g.origin}) ${g.gender === 'female' ? 'přijala' : 'přijal'} velení ve vojsku rodu ${state.dynastyName}.`));
  return { message: `${g.name} je ${g.gender === 'female' ? 'tvou vojevůdkyní' : 'tvým vojevůdcem'}.` };
}

function removeGeneral(state, g) {
  const G = ensureGenerals(state);
  G.list = G.list.filter((x) => x.id !== g.id);
  if (g.lead && G.list.length) G.list[0].lead = true;
  // a general who leaves while leading an army hands it to the marshal
  if (state.war && state.war.leader === 'general' && !G.list.length) state.war.leader = 'marshal';
}

export function dismissGeneral(state, id) {
  const g = ensureGenerals(state).list.find((c) => c.id === id);
  if (!g) return { error: 'Takového vojevůdce nemáš.' };
  if (g.lead && state.war && state.war.leader === 'general') return { error: `${g.name} právě vede vojsko v poli.` };
  removeGeneral(state, g);
  const h = g.house && (state.houses || []).find((x) => x.id === g.house);
  if (h) h.attitude = clamp(h.attitude - 6);
  return { message: `${g.name} ${g.gender === 'female' ? 'odjela' : 'odjel'} z tábora.` };
}

export function setLead(state, id) {
  const G = ensureGenerals(state);
  if (!G.list.some((g) => g.id === id)) return { error: 'Takového vojevůdce nemáš.' };
  if (state.war && state.war.leader === 'general') return { error: 'Vrchní velení se nemění uprostřed tažení.' };
  for (const g of G.list) g.lead = g.id === id;
  return { message: 'Vrchní velení změněno.' };
}

export function leadGeneral(state) {
  const G = state.generals;
  if (!G || !G.list.length) return null;
  return G.list.find((g) => g.lead) || G.list[0];
}

/** What the lead general adds to a battle or an army roll (0.1 = ten points). */
export function generalEdge(state) {
  const g = leadGeneral(state);
  if (!g) return 0;
  let edge = (g.skill - 4) * 0.012 + (GENERAL_TRAITS[g.trait]?.edge || 0);
  if (g.loyalty < 30) edge -= 0.05; // a sulking commander does what he is told and no more
  return edge;
}

/** What the banner adds in war: the smiths of the Ridge, the riders of the Empty Field. */
export function pactWarEdge(state) {
  if (state.pact === 'rudi') return 0.04;
  if (state.pact === 'pustopolci') return 0.03;
  return 0;
}

/** A campaign is over (war.js endWar): the general who led it learns, or pays for it. Returns news lines. */
export function afterCampaign(state, how, ledBy) {
  const news = [];
  const c = careerOf(state);
  const won = how === 'win';
  const lost = how === 'lose';
  if (state.noble && state.noble.path === 'general' && (won || lost)) c.renown = clamp(c.renown + (won ? 10 : -5));
  const g = ledBy === 'general' ? leadGeneral(state) : null;
  if (!g || !(won || lost)) return news;
  if (won) {
    g.wins += 1;
    g.loyalty = clamp(g.loyalty + 6);
    if (g.skill < 10 && Math.random() < 0.5) {
      g.skill += 1;
      news.push(`${g.name} se v tažení naučil${g.gender === 'female' ? 'a' : ''} víc o válce (umění války ${g.skill}).`);
    }
    if (g.trait === 'kruty') {
      const p = state.provinces.find((x) => !x.lost && (!x.owner || x.owner === 'player'));
      if (p) p.unrest = clamp(p.unrest + 5);
    }
  } else {
    g.losses += 1;
    g.loyalty = clamp(g.loyalty - 6);
    if (Math.random() < (g.trait === 'odvazny' ? 0.25 : g.trait === 'opatrny' ? 0.06 : 0.12)) {
      removeGeneral(state, g);
      const text = `${g.name} ${g.gender === 'female' ? 'padla' : 'padl'} v prohraném tažení.`;
      news.push(text);
      state.chronicle.push(makeChronicleEntry(state, text));
    }
  }
  return news;
}

// ---------- the noble's road ----------

export const PATHS = {
  general: { label: 'Meč koruny', text: 'Sloužit králi jako vojevůdce: hejtman, zemský hejtman, nakonec maršálek království.' },
  magnate: { label: 'Pán země', text: 'Shromáždit panství, až bude rod nejmocnější v zemi.' },
  crown: { label: 'Cesta ke koruně', text: 'Nároky, sňatky a spiknutí. Koruna, nebo popraviště.' },
};

export const RANKS = [
  null,
  { male: 'Hejtman korouhve', female: 'Hejtmanka korouhve' },
  { male: 'Zemský hejtman', female: 'Zemská hejtmanka' },
  { male: 'Maršálek království', female: 'Maršálka království' },
];

export function careerOf(state) {
  if (!state.career) state.career = { rank: 0, renown: 0, war: null, magnateStreak: 0 };
  return state.career;
}

export const pathOf = (state) => (state.noble ? state.noble.path || null : null);

export function rankTitle(state, rank = careerOf(state).rank) {
  const r = RANKS[rank];
  return r ? r[state.ruler.gender === 'female' ? 'female' : 'male'] : null;
}

/** Lands the house holds: whole provinces and the holds of other houses it took. */
export function landCount(state) {
  return state.provinces.filter((p) => p.owner === 'player' && !p.lost).length + (state.seized || []).length;
}

/** The player's house's might, on the same scale as the houses' power (0–100). */
export function playerPower(state) {
  const r = state.resources;
  return clamp(Math.round(12 + landCount(state) * 11 + r.army / 4 + r.gold / 8 + r.prestige / 6 + (state.ruler.statusTier >= 4 ? 6 : 0)));
}

/** All houses (and the player's) by power, mightiest first. */
export function powerRanking(state) {
  const list = (state.houses || []).map((h) => ({ id: h.id, name: houseDef(h.id).short, power: h.power, player: false }));
  list.push({ id: 'player', name: `rod ${state.dynastyName}`, power: playerPower(state), player: true });
  return list.sort((a, b) => b.power - a.power);
}

export const MAGNATE_LANDS = 3;
export const MAGNATE_SEASONS = 8;

/** The house of the realm the magnate could reach first: weakest, with land, in the attitude range. */
export function weakestLandedHouse(state, minAttitude = -1, maxAttitude = 101) {
  const list = (state.houses || [])
    .filter((h) => (state.provinces.some((p) => p.owner === h.id) || (houseDef(h.id).hold && !(state.seized || []).some((s) => s.id === h.id)))
      && h.attitude >= minAttitude && h.attitude <= maxAttitude)
    .sort((a, b) => a.power - b.power);
  return list.length ? list[0].id : null;
}

/** A land changes hands (gainLand / loseLand branch effects). */
function takeLandOf(state, houseId, notes) {
  const h = (state.houses || []).find((x) => x.id === houseId);
  const def = houseDef(houseId);
  if (!h || !def) return;
  const prov = state.provinces.find((p) => p.owner === houseId && !p.lost);
  let name;
  if (prov) {
    Object.assign(prov, { owner: 'player', prevOwner: houseId, gained: state.turn, loyalty: Math.min(prov.loyalty, 45), unrest: clamp(prov.unrest + 8) });
    name = provName(prov);
  } else if (def.hold && !(state.seized || []).some((s) => s.id === houseId)) {
    (state.seized = state.seized || []).push({ id: houseId, name: def.hold.name, turn: state.turn });
    name = def.hold.name;
  } else return;
  h.power = clamp(h.power - 15);
  h.attitude = clamp(h.attitude - 20);
  h.ally = false;
  notes.push({ text: `Nové panství: ${name}`, tone: 'pos' });
}

function loseNewestLand(state, notes) {
  const gained = state.provinces.filter((p) => p.owner === 'player' && p.prevOwner && !p.lost).sort((a, b) => (b.gained || 0) - (a.gained || 0))[0];
  const seized = (state.seized || []).at(-1);
  if (gained && (!seized || (gained.gained || 0) >= seized.turn)) {
    const back = (state.houses || []).some((h) => h.id === gained.prevOwner) ? gained.prevOwner : 'crown';
    gained.owner = back;
    delete gained.prevOwner;
    const h = (state.houses || []).find((x) => x.id === back);
    if (h) h.power = clamp(h.power + 10);
    notes.push({ text: `Ztracené panství: ${provName(gained)}`, tone: 'neg' });
  } else if (seized) {
    state.seized.pop();
    const h = (state.houses || []).find((x) => x.id === seized.id);
    if (h) h.power = clamp(h.power + 10);
    notes.push({ text: `Ztracené panství: ${seized.name}`, tone: 'neg' });
  }
}

// ---------- the banner ----------

// each house's gift to its ally (applied in processCareer, the rolls and economy.js)
export const PACTS = {
  crown: { perk: 'Královská služba: zlato z královského důchodu každé období a přízeň krále se snadno obnovuje.', motto: 'Jeden trůn, jedna země.' },
  brana: { perk: 'Bankéři: zlato každé období a levnější půjčky u Bílé Brány.', motto: 'Kdo platí, ten velí.' },
  rudi: { perk: 'Kovárny Hřebene: vojsko bojuje lépe a doma se samo doplňuje.', motto: 'Železo nezapomíná.' },
  sokolove: { perk: 'Stráž hranice: tvá panství jsou klidnější.', motto: 'Bdíme, když jiní spí.' },
  jelenove: { perk: 'Lesní páni: zvěřina a dřevo, jídlo navíc každé období.', motto: 'Les vidí všechno.' },
  kriz: { perk: 'Opatství: víra a stabilita rostou každý rok.', motto: 'Kříž stojí, i když trůny padají.' },
  ricane: { perk: 'Mýta a plavba: karavany jsou bezpečnější a obchod vynáší.', motto: 'Řeka nese každého, kdo platí.' },
  pustopolci: { perk: 'Jízda z Pustého Pole: lepší šance v poli a sláva rodu roste.', motto: 'Vítr nemá pána.' },
  soudci: { perk: 'Zemské právo: nárok rodu na vyšší místa roste každý rok.', motto: 'Co je psáno, to platí.' },
};

/** The house that hates the chosen house most (the new enemy). */
export function rivalOf(state, id) {
  if (!id || id === 'crown') return null;
  const others = (state.houses || []).filter((h) => h.id !== id);
  if (!others.length) return null;
  return others.map((h) => ({ id: h.id, rel: relation(state, id, h.id) })).sort((a, b) => a.rel - b.rel)[0].id;
}

/** True when the house has risen high enough to be offered the banners. */
export function pactReady(state) {
  if (state.scenario !== 'slechtic' || state.pact || !state.houses || !state.houses.length) return false;
  if (state.flags.pact_declined && state.turn - state.flags.pact_declined < 16) return false;
  return state.ruler.statusTier >= 4 || careerOf(state).rank >= 2 || landCount(state) >= 2;
}

/** The banners to choose from: the crown and every living house. */
export function pactChoices(state) {
  const list = (state.houses || []).map((h) => {
    const def = houseDef(h.id);
    const rival = rivalOf(state, h.id);
    return { id: h.id, name: def.name, short: def.short, perk: PACTS[h.id].perk, motto: PACTS[h.id].motto, rival: rival ? houseDef(rival).short : null, attitude: h.attitude };
  });
  list.unshift({ id: 'crown', name: 'Koruna', short: 'Koruna', crown: true, perk: PACTS.crown.perk, motto: PACTS.crown.motto, rival: 'všechny rody trochu', attitude: state.resources.favor });
  return list;
}

function choosePact(state, id, notes) {
  if (id === 'crown') {
    state.pact = 'crown';
    state.pactSince = state.turn;
    state.resources.favor = clamp(state.resources.favor + 12);
    for (const h of state.houses || []) h.attitude = clamp(h.attitude - 4);
    notes.push({ text: 'Korouhev: koruna', tone: 'pos' }, { text: 'Přízeň krále +12', tone: 'pos' }, { text: 'Všechny rody: vztah −4', tone: 'neg' });
    state.chronicle.push(makeChronicleEntry(state, `Rod ${state.dynastyName} vztyčil korouhev vedle královské. Kdo stojí proti koruně, stojí proti němu.`));
    return;
  }
  const h = (state.houses || []).find((x) => x.id === id);
  if (!h) return;
  const def = houseDef(id);
  state.pact = id;
  state.pactSince = state.turn;
  h.ally = true;
  h.attitude = clamp(h.attitude + 15);
  notes.push({ text: `Korouhev: ${def.short}`, tone: 'pos' }, { text: `${def.short}: vztah +15`, tone: 'pos' });
  const rid = rivalOf(state, id);
  const rival = rid && state.houses.find((x) => x.id === rid);
  if (rival) {
    rival.attitude = clamp(rival.attitude - 15);
    rival.ally = false;
    state.pactRival = rid;
    notes.push({ text: `${houseDef(rid).short}: vztah −15`, tone: 'neg' });
  }
  state.chronicle.push(makeChronicleEntry(state, `Rod ${state.dynastyName} vztyčil svou korouhev vedle korouhve ${def.gen}. ${PACTS[id].motto}`));
}

export function pactName(state) {
  if (!state.pact) return null;
  return state.pact === 'crown' ? 'Koruna' : (houseDef(state.pact) || {}).short || null;
}

// ---------- every season ----------

/**
 * Wages, desertions, old age, the yearly candidates, the magnate's standing and the banner's gifts.
 * Returns { gold, food, news, lines } (lines for the ledger).
 */
export function processCareer(state) {
  const out = { gold: 0, food: 0, news: [], lines: [] };
  if (state.scenario === 'sedlak') return out;
  const G = ensureGenerals(state);
  let wages = 0;
  for (const g of [...G.list]) {
    wages += g.wage;
    if (g.trait === 'oblibeny' && state.war && state.war.leader === 'general' && g.lead) state.war.morale = Math.min(100, state.war.morale + 2);
    if (g.trait === 'uplatny' && state.resources.gold < 8 && g.loyalty < 45 && Math.random() < 0.25) {
      removeGeneral(state, g);
      state.resources.army = Math.max(0, state.resources.army - 5);
      syncTroops(state);
      const text = `${g.name} ${g.gender === 'female' ? 'zběhla' : 'zběhl'} s částí vojska k tomu, kdo platí líp.`;
      out.news.push(text);
      state.chronicle.push(makeChronicleEntry(state, text));
    }
  }
  if (wages) { out.gold -= wages; out.lines.push({ label: 'Žold vojevůdců', value: -wages }); }
  if (state.seasonIndex === 0) {
    for (const g of [...G.list]) {
      g.age += 1;
      if (g.age > 60 && Math.random() < (g.age - 58) * 0.04) {
        removeGeneral(state, g);
        const text = `${g.name}, ${g.gender === 'female' ? 'stará vojevůdkyně' : 'starý vojevůdce'}, ${g.gender === 'female' ? 'složila' : 'složil'} velení a ${g.gender === 'female' ? 'odešla' : 'odešel'} na odpočinek.`;
        out.news.push(text);
        state.chronicle.push(makeChronicleEntry(state, text));
      }
    }
    refreshCandidates(state);
  }
  // the banner's gifts
  const pact = state.pact;
  const add = (label, gold, food) => {
    out.gold += gold; out.food += food;
    if (gold) out.lines.push({ label, value: gold });
  };
  if (pact === 'crown' && state.scenario === 'slechtic') add('Královský důchod', 1, 0);
  if (pact === 'brana') add('Bankéři z Bílé Brány', 1, 0);
  if (pact === 'ricane') add('Mýta z Přívozu', 1, 0);
  if (pact === 'jelenove') add('Zvěřina z Doubravy', 0, 1);
  if (pact === 'rudi' && state.resources.army < 60 && state.turn % 2 === 1) { state.resources.army += 1; syncTroops(state); }
  if (state.seasonIndex === 0 && pact) {
    const r = state.resources;
    if (pact === 'kriz') { r.faith = clamp(r.faith + 2); r.stability = clamp(r.stability + 1); }
    if (pact === 'pustopolci') r.prestige = clamp(r.prestige + 2);
    if (pact === 'soudci') r.legitimacy = clamp(r.legitimacy + 2);
    if (pact === 'crown' && r.favor < 50) r.favor = clamp(r.favor + 3);
    const ally = pact !== 'crown' && (state.houses || []).find((h) => h.id === pact);
    // an ally neglected for too long (or wiped out) walks away
    if (pact !== 'crown' && (!ally || ally.attitude < 30)) {
      if (ally) ally.ally = false;
      const text = `Rod ${houseDef(pact).gen} stáhl svou korouhev. Spojenectví skončilo.`;
      out.news.push(text);
      state.chronicle.push(makeChronicleEntry(state, text));
      state.pact = null;
      state.pactRival = null;
    }
  }
  if (state.scenario === 'slechtic') {
    // the magnate: seasons in a row as the mightiest house with enough land
    const c = careerOf(state);
    if (pathOf(state) === 'magnate') {
      c.magnateStreak = landCount(state) >= MAGNATE_LANDS && powerRanking(state)[0].player ? (c.magnateStreak || 0) + 1 : 0;
      if (c.magnateStreak === 3 && !state.flags.coalition_faced) out.queue = 'm_koalice'; // the houses will not watch a new power rise
      else if (c.magnateStreak >= MAGNATE_SEASONS && !state.flags.m_vrchol) out.queue = 'm_vrchol';
    }
    if (!out.queue && pactReady(state)) out.queue = 'k_korouhve';
  }
  return out;
}

// ---------- tokens and branch effects ----------

/** {general.name} {general.trait} {rank.title} {pact.name} {pact.short} {pact.head} {rival.short} … */
export function careerTokens(state) {
  const out = {};
  const g = leadGeneral(state);
  out['general.name'] = g ? g.name : 'tvůj nejstarší rytíř';
  out['general.trait'] = g ? GENERAL_TRAITS[g.trait].label.toLowerCase() : 'věrný';
  out['rank.title'] = (rankTitle(state) || 'velitel').toLowerCase();
  out['rank.Title'] = rankTitle(state) || 'Velitel';
  if (state.pact && state.pact !== 'crown' && houseDef(state.pact)) {
    const def = houseDef(state.pact);
    const h = (state.houses || []).find((x) => x.id === state.pact);
    const rid = state.pactRival && (state.houses || []).some((x) => x.id === state.pactRival) ? state.pactRival : rivalOf(state, state.pact);
    Object.assign(out, {
      'pact.name': def.name, 'pact.gen': def.gen, 'pact.short': def.short,
      'pact.head': h ? h.head.name : '', 'pact.headTitle': h && h.head.gender === 'female' ? 'paní' : 'pán', 'pact.HeadTitle': h && h.head.gender === 'female' ? 'Paní' : 'Pán',
      'rival.short': rid ? houseDef(rid).short : 'nepřátelé', 'rival.gen': rid ? houseDef(rid).gen : 'nepřátel',
    });
  } else if (state.pact === 'crown') {
    Object.assign(out, { 'pact.name': 'koruna', 'pact.gen': 'koruny', 'pact.short': 'Koruna', 'pact.head': state.king ? state.king.name : '', 'pact.headTitle': 'král', 'pact.HeadTitle': 'Král', 'rival.short': 'rody', 'rival.gen': 'velkých rodů' });
  }
  return out;
}

export const generalGender = (state) => (leadGeneral(state) || {}).gender || 'male';

/** The pact's rival (target of k_rival_utoci). */
export function pactRival(state) {
  if (!state.pact || state.pact === 'crown') return null;
  const rid = state.pactRival && (state.houses || []).some((x) => x.id === state.pactRival) ? state.pactRival : rivalOf(state, state.pact);
  return rid;
}

/**
 * Branch extras:
 *   career: { path, rank: n|'+1'|'-1', renown, war: 'start'|'end', warScore, freeGeneral }
 *   gainLand: 'target'   loseLand: 'newest'   pact: <house id>|'crown'|'break'   declinePact: true
 *   generalLoyalty: n
 */
export function applyCareerEffects(state, branch, notes) {
  const fx = branch.career;
  if (fx) {
    const c = careerOf(state);
    if (fx.path && state.noble) {
      state.noble.path = fx.path;
      notes.push({ text: `Cesta rodu: ${PATHS[fx.path].label}`, tone: 'pos' });
    }
    if (fx.rank !== undefined) {
      const next = fx.rank === '+1' ? c.rank + 1 : fx.rank === '-1' ? c.rank - 1 : fx.rank;
      c.rank = Math.max(0, Math.min(3, next));
      notes.push(c.rank ? { text: `Hodnost: ${rankTitle(state)}`, tone: fx.rank === '-1' ? 'neg' : 'pos' } : { text: 'Bez hodnosti', tone: 'neg' });
    }
    if (fx.renown) {
      c.renown = clamp(c.renown + fx.renown);
      notes.push({ text: `Sláva vojevůdce ${fx.renown > 0 ? '+' : ''}${fx.renown}`, tone: fx.renown > 0 ? 'pos' : 'neg' });
    }
    if (fx.war === 'start') {
      c.war = { stage: 0, score: 0, since: state.turn };
      notes.push({ text: 'Válka s Východními markami', tone: 'neg' });
    }
    if (fx.warScore !== undefined && c.war) {
      c.war.score += fx.warScore;
      c.war.stage += 1;
    }
    if (fx.war === 'end') c.war = null;
    if (fx.freeGeneral) {
      const G = ensureGenerals(state);
      refreshCandidates(state, true);
      const g = G.candidates.sort((a, b) => b.skill - a.skill)[0];
      if (g && G.list.length < maxGenerals(state) + 1) {
        G.candidates = G.candidates.filter((x) => x !== g);
        if (!G.list.length) g.lead = true;
        G.list.push(g);
        notes.push({ text: `Nový vojevůdce: ${g.name}`, tone: 'pos' });
      }
    }
  }
  if (branch.gainLand === 'target' && state.eventContext && state.eventContext.house) takeLandOf(state, state.eventContext.house, notes);
  if (branch.loseLand) loseNewestLand(state, notes);
  if (branch.declinePact) state.flags.pact_declined = state.turn;
  if (branch.pact === 'break' && state.pact) {
    const h = (state.houses || []).find((x) => x.id === state.pact);
    if (h) { h.ally = false; h.attitude = clamp(h.attitude - 20); }
    notes.push({ text: `Konec spojenectví: ${pactName(state)}`, tone: 'neg' });
    state.pact = null;
    state.pactRival = null;
  } else if (branch.pact) choosePact(state, branch.pact, notes);
  if (branch.generalLoyalty) {
    const g = leadGeneral(state);
    if (g) {
      g.loyalty = clamp(g.loyalty + branch.generalLoyalty);
      notes.push({ text: `${g.name}: věrnost ${branch.generalLoyalty > 0 ? '+' : ''}${branch.generalLoyalty}`, tone: branch.generalLoyalty > 0 ? 'pos' : 'neg' });
    }
  }
}
