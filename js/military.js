// Generals, the noble's career and the banner a house stands under.
//
// Generals (vojevůdci): a king or a noble hires commanders from a yearly
// pool of candidates. Each has skill, loyalty, a wage and a character. The
// lead general commands in every battle (a roll that depends on the army) and
// adds to the odds; victories make him better, defeats can cost his life.
//
// Career (Šlechtic): at a crossroads the house picks a road — the king's sword
// (general: Hejtman → Zemský hejtman → Maršálek království, then a great war),
// the land (magnate: gather lands until the house is the mightiest in the realm),
// or the crown (the old road of claims and conspiracies).
//
// Pact: once the house has risen (a great lord, a regional commander or a
// master of two lands), it chooses one banner of the realm to stand with.
// The chosen house becomes an ally, its rival an enemy, and its perk applies.

import { clamp, randInt, randomName, pickRandom } from './data.js';
import { NOBLE_HOUSES, houseDef, regionName } from './regions.js';
import { makeChronicleEntry } from './state.js';

// ---------- generals ----------

export const GENERAL_TRAITS = {
  odvazny: { label: 'Odvážný', text: 'Útočí první. Vyšší šance v bitvě, ale při porážce padne víc mužů.', chance: 0.06 },
  opatrny: { label: 'Opatrný', text: 'Šetří muže. Menší šance, ale porážka tolik nebolí.', chance: -0.02 },
  lstivy: { label: 'Lstivý', text: 'Léčky, noční přepady a falešné ústupy. Lepší, když se bojuje hlavou.', chance: 0.04 },
  oblibeny: { label: 'Oblíbený u mužstva', text: 'Za ním chodí dobrovolníci. Vojsko se samo doplňuje.', chance: 0.02 },
  krutý: { label: 'Krutý', text: 'Vyhrává, ale kraje, kudy táhne, to odnesou.', chance: 0.05 },
  zkuseny: { label: 'Zkušený veterán', text: 'Viděl víc bitev než kdokoli u dvora.', chance: 0.03 },
  uplatny: { label: 'Úplatný', text: 'Bojuje za toho, kdo platí. Když je pokladna prázdná, může zběhnout.', chance: 0.03 },
};

const ORIGINS = {
  house: (h) => ({ text: `ze služeb rodu ${houseDef(h).name}`, house: h }),
  zoldnerr: () => ({ text: 'žoldnéřský hejtman bez pána' }),
  commoner: () => ({ text: 'syn kováře, vypracoval se od kopiníka' }),
  foreign: () => ({ text: pickRandom(['rytíř z Východních marek', 'kondotiér z Jižní říše', 'vyhnanec ze Severních pustin']) }),
  knight: () => ({ text: 'mladý rytíř bez dědictví' }),
};

export function ensureMilitary(state) {
  if (!state.military) {
    state.military = { generals: [], candidates: [], candYear: null, nextId: 1, rank: 0, renown: 0, war: null, wins: 0 };
  }
  return state.military;
}

export function maxGenerals(state) {
  if (state.scenario === 'panovnik') return 3;
  if (state.scenario !== 'slechtic') return 0;
  const m = ensureMilitary(state);
  return Math.min(3, 1 + (state.ruler.statusTier >= 4 ? 1 : 0) + (m.rank >= 2 ? 1 : 0));
}

function newGeneral(state, kind) {
  const m = ensureMilitary(state);
  const g = Math.random() < 0.15 ? 'female' : 'male';
  const houses = (state.houses && state.houses.length ? state.houses : NOBLE_HOUSES).map((h) => h.id);
  const origin = kind === 'house' && houses.length ? ORIGINS.house(pickRandom(houses)) : ORIGINS[kind]();
  let skill = { zoldnerr: randInt(4, 7), commoner: randInt(3, 6), foreign: randInt(4, 8), knight: randInt(2, 4), house: randInt(3, 7) }[kind];
  let trait = pickRandom(Object.keys(GENERAL_TRAITS));
  if (kind === 'zoldnerr' && Math.random() < 0.5) trait = 'uplatny';
  if (trait === 'zkuseny') skill = Math.min(9, skill + 1);
  const loyalty = clamp({ zoldnerr: 40, commoner: 70, foreign: 50, knight: 65, house: 55 }[kind] + randInt(-10, 10));
  return {
    id: m.nextId++, name: randomName(g), gender: g, age: kind === 'knight' ? randInt(19, 25) : randInt(28, 54),
    skill, loyalty, trait, origin: origin.text, house: origin.house || null, kind,
    wage: 1 + Math.floor(skill / 4), wins: 0, losses: 0, lead: false,
  };
}

/** Three candidates offered each year (and whenever the list is empty). */
export function refreshCandidates(state, force = false) {
  const m = ensureMilitary(state);
  if (!maxGenerals(state)) return;
  if (!force && m.candYear === state.year && m.candidates.length) return;
  const kinds = ['zoldnerr', 'commoner', 'foreign', 'knight', 'house', 'house'];
  m.candidates = [];
  while (m.candidates.length < 3) {
    const k = pickRandom(kinds);
    if (m.candidates.some((c) => c.kind === k) && k !== 'house') continue;
    m.candidates.push(newGeneral(state, k));
  }
  m.candYear = state.year;
}

export function hireCost(g) {
  return 4 + g.skill * 2;
}

export function hireGeneral(state, id) {
  const m = ensureMilitary(state);
  const g = m.candidates.find((c) => c.id === id);
  if (!g) return { error: 'Ten už odjel.' };
  if (m.generals.length >= maxGenerals(state)) return { error: `Víc než ${maxGenerals(state)} vojevůdce si teď nemůžeš dovolit.` };
  const cost = hireCost(g);
  if (state.resources.gold < cost) return { error: `Na naverbování potřebuješ ${cost} zlata.` };
  state.resources.gold = clamp(state.resources.gold - cost);
  m.candidates = m.candidates.filter((c) => c.id !== id);
  if (!m.generals.length) g.lead = true;
  m.generals.push(g);
  // a house is pleased when one of its own is trusted with command
  const h = g.house && state.houses && state.houses.find((x) => x.id === g.house);
  if (h) h.attitude = clamp(h.attitude + 4);
  state.chronicle.push(makeChronicleEntry(state, `${g.name} (${g.origin}) ${g.gender === 'female' ? 'přijala' : 'přijal'} velení ve vojsku rodu ${state.dynastyName}.`));
  return { message: `${g.name} je ${g.gender === 'female' ? 'tvou vojevůdkyní' : 'tvým vojevůdcem'}.` };
}

export function dismissGeneral(state, id) {
  const m = ensureMilitary(state);
  const g = m.generals.find((c) => c.id === id);
  if (!g) return { error: 'Takového vojevůdce nemáš.' };
  m.generals = m.generals.filter((c) => c.id !== id);
  if (g.lead && m.generals.length) m.generals[0].lead = true;
  const h = g.house && state.houses && state.houses.find((x) => x.id === g.house);
  if (h) h.attitude = clamp(h.attitude - 6);
  return { message: `${g.name} ${g.gender === 'female' ? 'odjela' : 'odjel'} z tábora.` };
}

export function setLead(state, id) {
  const m = ensureMilitary(state);
  if (!m.generals.some((g) => g.id === id)) return null;
  for (const g of m.generals) g.lead = g.id === id;
  return { message: 'Vrchní velení změněno.' };
}

export function leadGeneral(state) {
  const m = state.military;
  if (!m || !m.generals.length) return null;
  return m.generals.find((g) => g.lead) || m.generals[0];
}

/** What a general adds to a battle roll. */
export function generalBonus(state, choice) {
  const g = leadGeneral(state);
  if (!g) return 0;
  let bonus = g.skill * 0.012 + (GENERAL_TRAITS[g.trait]?.chance || 0);
  if (g.trait === 'lstivy' && choice.traitKey !== 'intelligence') bonus -= 0.03;
  if (g.loyalty < 30) bonus -= 0.05; // a sulking commander does what he is told and no more
  return bonus;
}

/** Banner perks in battle. */
export function pactBattleBonus(state) {
  if (state.pact === 'orlove') return 0.08;
  if (state.pact === 'rudi') return 0.05;
  if (state.pact === 'crown' && (state.military?.rank || 0) >= 1) return 0.03;
  return 0;
}

/** After a battle roll: the lead general learns, or pays for it. */
export function afterBattle(state, won, notes) {
  const g = leadGeneral(state);
  const m = ensureMilitary(state);
  if (won) m.wins += 1;
  if (state.noble && state.noble.path === 'general') {
    m.renown = Math.min(100, m.renown + (won ? 10 : -4));
    notes.push({ text: `Sláva vojevůdce ${won ? '+10' : '−4'}`, tone: won ? 'pos' : 'neg' });
  }
  if (!g) return;
  if (won) {
    g.wins += 1;
    g.loyalty = clamp(g.loyalty + 5);
    if (Math.random() < 0.4 && g.skill < 10) {
      g.skill += 1;
      notes.push({ text: `${g.name}: umění války +1`, tone: 'pos' });
    }
    if (g.trait === 'krutý') {
      const p = state.provinces.find((x) => !x.lost && (!x.owner || x.owner === 'player'));
      if (p) p.unrest = clamp(p.unrest + 4);
    }
  } else {
    g.losses += 1;
    g.loyalty = clamp(g.loyalty - 5);
    if (g.trait === 'odvazny') state.resources.army = clamp(state.resources.army - 3);
    if (g.trait === 'opatrny') state.resources.army = clamp(state.resources.army + 3);
    if (Math.random() < (g.trait === 'odvazny' ? 0.2 : 0.1)) {
      m.generals = m.generals.filter((x) => x.id !== g.id);
      if (m.generals.length) m.generals[0].lead = true;
      const text = `${g.name} ${g.gender === 'female' ? 'padla' : 'padl'} v bitvě.`;
      notes.push({ text, tone: 'neg' });
      state.chronicle.push(makeChronicleEntry(state, text));
    }
  }
}

/** Every season: wages, recruits, age, and a bribable general may desert. Returns { wages, news }. */
export function processMilitary(state) {
  const m = ensureMilitary(state);
  const news = [];
  let wages = 0;
  for (const g of [...m.generals]) {
    wages += g.wage;
    if (g.trait === 'oblibeny' && state.resources.army < 70 && state.turn % 2 === 0) state.resources.army = clamp(state.resources.army + 1);
    if (g.trait === 'uplatny' && state.resources.gold < 8 && g.loyalty < 45 && Math.random() < 0.25) {
      m.generals = m.generals.filter((x) => x.id !== g.id);
      if (g.lead && m.generals.length) m.generals[0].lead = true;
      state.resources.army = clamp(state.resources.army - 5);
      const text = `${g.name} ${g.gender === 'female' ? 'zběhla' : 'zběhl'} s částí vojska k tomu, kdo platí líp.`;
      news.push(text);
      state.chronicle.push(makeChronicleEntry(state, text));
    }
  }
  if (state.pact === 'rudi' && state.resources.army < 60 && state.turn % 2 === 1) state.resources.army = clamp(state.resources.army + 1);
  if (state.seasonIndex === 0) {
    for (const g of [...m.generals]) {
      g.age += 1;
      if (g.age > 60 && Math.random() < (g.age - 58) * 0.04) {
        m.generals = m.generals.filter((x) => x.id !== g.id);
        if (g.lead && m.generals.length) m.generals[0].lead = true;
        const text = `${g.name}, ${g.gender === 'female' ? 'stará vojevůdkyně' : 'starý vojevůdce'}, ${g.gender === 'female' ? 'složila' : 'složil'} velení a ${g.gender === 'female' ? 'odešla' : 'odešel'} na odpočinek.`;
        news.push(text);
        state.chronicle.push(makeChronicleEntry(state, text));
      }
    }
    refreshCandidates(state);
  }
  return { wages, news };
}

// ---------- the noble's career ----------

export const RANKS = [
  null,
  { male: 'Hejtman korouhve', female: 'Hejtmanka korouhve' },
  { male: 'Zemský hejtman', female: 'Zemská hejtmanka' },
  { male: 'Maršálek království', female: 'Maršálka království' },
];

export function rankTitle(state, rank = ensureMilitary(state).rank) {
  const r = RANKS[rank];
  return r ? r[state.ruler.gender === 'female' ? 'female' : 'male'] : null;
}

export const PATHS = {
  general: { label: 'Meč koruny', text: 'Sloužit králi jako vojevůdce: hejtman, zemský hejtman, nakonec maršálek království.' },
  magnate: { label: 'Pán země', text: 'Shromáždit panství, až bude rod {dynastyName} nejmocnější v zemi.' },
  crown: { label: 'Cesta ke koruně', text: 'Nároky, sňatky a spiknutí. Koruna, nebo popraviště.' },
};

/** The player's house's power, comparable to the other houses' (0–100). */
export function playerPower(state) {
  const lands = state.provinces.filter((p) => p.owner === 'player' && !p.lost);
  const r = state.resources;
  return clamp(14 + lands.length * 12 + r.army / 4 + r.gold / 8 + r.prestige / 6 + (state.ruler.statusTier >= 4 ? 6 : 0));
}

/** All houses (and the player's) by power, mightiest first. */
export function powerRanking(state) {
  const list = (state.houses || []).map((h) => ({ id: h.id, name: houseDef(h.id).short, power: h.power, player: false }));
  list.push({ id: 'player', name: `rod ${state.dynastyName}`, power: playerPower(state), player: true });
  return list.sort((a, b) => b.power - a.power);
}

export const MAGNATE_LANDS = 5;
export const MAGNATE_SEASONS = 12;

/** Seasons in a row the house has been the mightiest with enough land (the magnate's win). */
export function updateMagnate(state) {
  if (!state.noble || state.noble.path !== 'magnate') return null;
  const lands = state.provinces.filter((p) => p.owner === 'player' && !p.lost).length;
  const top = powerRanking(state)[0];
  const m = ensureMilitary(state);
  m.magnateStreak = lands >= MAGNATE_LANDS && top.player ? (m.magnateStreak || 0) + 1 : 0;
  // the other houses will not watch a new power rise: once, they band together
  if (m.magnateStreak === 4 && !state.flags.coalition_faced && !state.pendingEvent) state.pendingEvent = 'm_koalice';
  return m.magnateStreak;
}

/** A land changes hands: gainProvince / loseProvince branch effects. */
export function transferProvince(state, provId, toPlayer, notes) {
  const p = state.provinces.find((x) => x.id === provId);
  if (!p) return;
  if (toPlayer) {
    const from = p.owner;
    if (from === 'player') return;
    const h = (state.houses || []).find((x) => x.id === from);
    if (h) {
      h.power = clamp(h.power - 15);
      h.attitude = clamp(h.attitude - 20);
      h.ally = false;
    }
    p.owner = 'player';
    p.loyalty = clamp(Math.min(p.loyalty, 50));
    p.unrest = clamp(p.unrest + 8);
    notes.push({ text: `Nové panství: ${regionName(provId)}`, tone: 'pos' });
  } else {
    if (p.owner !== 'player') return;
    const ownCount = state.provinces.filter((x) => x.owner === 'player').length;
    if (ownCount <= 1) return; // the home estate is lost only through the old endings
    const seatOf = NOBLE_HOUSES.find((h) => h.seat === provId);
    p.owner = seatOf ? seatOf.id : 'crown';
    const h = seatOf && (state.houses || []).find((x) => x.id === seatOf.id);
    if (h) h.power = clamp(h.power + 10);
    notes.push({ text: `Ztracené panství: ${regionName(provId)}`, tone: 'neg' });
  }
}

/** A land the magnate could reach: the weakest house's seat (never the crown's lands). */
export function weakestHouse(state, minAttitude = -1, maxAttitude = 101) {
  const list = (state.houses || [])
    .filter((h) => {
      const seat = state.provinces.find((p) => p.id === houseDef(h.id).seat);
      return seat && seat.owner === h.id && h.attitude >= minAttitude && h.attitude <= maxAttitude;
    })
    .sort((a, b) => a.power - b.power);
  return list.length ? list[0].id : null;
}

// ---------- the banner pact ----------

/** True when the house has risen high enough to choose a banner. */
export function pactReady(state) {
  if (state.scenario !== 'slechtic' || state.pact) return false;
  const lands = state.provinces.filter((p) => p.owner === 'player').length;
  return state.ruler.statusTier >= 4 || (state.military?.rank || 0) >= 2 || lands >= 2;
}

/** The banners to choose from: every house and the crown. */
export function pactChoices(state) {
  const list = (state.houses || []).map((h) => {
    const def = houseDef(h.id);
    return {
      id: h.id, name: def.name, short: def.short, land: regionName(def.seat), banner: def.banner, perk: def.perk,
      motto: def.motto, rival: houseDef(def.rival).short, attitude: h.attitude, head: h.head,
    };
  });
  list.unshift({
    id: 'crown', name: 'Koruna', short: 'Koruna', land: 'Vlčí Úděl a Stříbrná Kotlina', banner: null, crown: true,
    perk: 'Královská služba: královský důchod, přízeň neklesá tak rychle a vojevůdcům koruny se daří.',
    motto: 'Jeden trůn, jedna země.', rival: 'všechny rody trochu', attitude: state.resources.favor,
  });
  return list;
}

/** Choosing a banner. Returns notes. */
export function choosePact(state, id) {
  const notes = [];
  state.pact = id;
  state.pactSince = state.turn;
  if (id === 'crown') {
    state.resources.favor = clamp(state.resources.favor + 12);
    for (const h of state.houses || []) h.attitude = clamp(h.attitude - 4);
    notes.push({ text: 'Spojenectví s korunou', tone: 'pos' }, { text: 'Přízeň krále +12', tone: 'pos' }, { text: 'Všechny rody: vztah −4', tone: 'neg' });
    state.chronicle.push(makeChronicleEntry(state, `Rod ${state.dynastyName} vztyčil korouhev vedle královské. Kdo stojí proti koruně, stojí proti němu.`));
    return notes;
  }
  const def = houseDef(id);
  const h = state.houses.find((x) => x.id === id);
  h.ally = true;
  h.attitude = clamp(h.attitude + 15);
  notes.push({ text: `Spojenectví: ${def.short}`, tone: 'pos' }, { text: `${def.short}: vztah +15`, tone: 'pos' });
  const rival = state.houses.find((x) => x.id === def.rival);
  if (rival) {
    rival.attitude = clamp(rival.attitude - 15);
    rival.ally = false;
    notes.push({ text: `${houseDef(rival.id).short}: vztah −15`, tone: 'neg' });
  }
  state.chronicle.push(makeChronicleEntry(state, `Rod ${state.dynastyName} vztyčil svou korouhev vedle korouhve rodu ${def.name}. ${def.motto}`));
  return notes;
}

/** Yearly gifts of a pact for the ledger: { gold, food }. */
export function pactIncome(state) {
  const out = { gold: 0, food: 0 };
  if (state.pact === 'crown') out.gold = 1;
  if (state.pact === 'brana') out.food = 1;
  return out;
}

/** Once a year: the pact's slower gifts (secrets, fame, the king's patience). */
export function yearlyPact(state) {
  if (!state.pact || !state.noble) return;
  const r = state.resources;
  if (state.pact === 'sokolove' || state.pact === 'blatni') state.noble.secrets += 1;
  if (state.pact === 'vinoreci') r.prestige = clamp(r.prestige + 2);
  if (state.pact === 'crown' && r.favor < 50) r.favor = clamp(r.favor + 3);
  const ally = state.houses && state.houses.find((h) => h.id === state.pact);
  // an ally neglected for too long walks away
  if (ally && ally.attitude < 30) {
    ally.ally = false;
    state.chronicle.push(makeChronicleEntry(state, `Rod ${houseDef(ally.id).name} stáhl svou korouhev. Spojenectví skončilo.`));
    state.pact = null;
    state.pactBroken = (state.pactBroken || 0) + 1;
  }
}

export function pactName(state) {
  if (!state.pact) return null;
  return state.pact === 'crown' ? 'Koruna' : houseDef(state.pact).short;
}

/** military / career branch effects. */
export function applyMilitaryEffects(state, branch, notes) {
  const fx = branch.career;
  if (fx) {
    const m = ensureMilitary(state);
    if (fx.path && state.noble) {
      state.noble.path = fx.path;
      notes.push({ text: `Cesta rodu: ${PATHS[fx.path].label}`, tone: 'pos' });
    }
    if (fx.rank !== undefined) {
      const next = fx.rank === '+1' ? m.rank + 1 : fx.rank === '-1' ? m.rank - 1 : fx.rank;
      m.rank = Math.max(0, Math.min(3, next));
      if (m.rank) notes.push({ text: `Hodnost: ${rankTitle(state)}`, tone: fx.rank === '-1' ? 'neg' : 'pos' });
      else notes.push({ text: 'Bez hodnosti', tone: 'neg' });
    }
    if (fx.renown) {
      m.renown = clamp(m.renown + fx.renown);
      notes.push({ text: `Sláva vojevůdce ${fx.renown > 0 ? '+' : ''}${fx.renown}`, tone: fx.renown > 0 ? 'pos' : 'neg' });
    }
    if (fx.war === 'start') {
      m.war = { stage: 0, score: 0, since: state.turn };
      notes.push({ text: 'Válka s Východními markami', tone: 'neg' });
    }
    if (fx.warScore !== undefined) {
      if (m.war) {
        m.war.score += fx.warScore;
        m.war.stage += 1;
      }
    }
    if (fx.war === 'end') m.war = null;
    if (fx.freeGeneral) {
      refreshCandidates(state, true);
      const g = m.candidates[0];
      if (g && m.generals.length < maxGenerals(state) + 1) {
        m.candidates = m.candidates.slice(1);
        if (!m.generals.length) g.lead = true;
        m.generals.push(g);
        notes.push({ text: `Nový vojevůdce: ${g.name}`, tone: 'pos' });
      }
    }
  }
  if (branch.gainProvince) {
    const id = branch.gainProvince === 'target' ? houseDef(state.eventContext?.house)?.seat : branch.gainProvince;
    if (id) transferProvince(state, id, true, notes);
  }
  if (branch.loseProvince) {
    const own = state.provinces.filter((p) => p.owner === 'player' && !p.lost);
    const lose = branch.loseProvince === 'newest' ? own.filter((p) => p.id !== 'pobrezni-mark').at(-1) : own.find((p) => p.id === branch.loseProvince);
    if (lose) transferProvince(state, lose.id, false, notes);
  }
  if (branch.declinePact) state.flags.pact_declined = state.turn;
  if (branch.pact === 'break' && state.pact) {
    const h = state.houses && state.houses.find((x) => x.id === state.pact);
    if (h) { h.ally = false; h.attitude = clamp(h.attitude - 20); }
    notes.push({ text: `Konec spojenectví: ${pactName(state)}`, tone: 'neg' });
    state.pact = null;
  }
  if (branch.pact === 'choose') {
    state.pact = null;
    state.pendingEvent = 'k_korouhve';
  }
  if (branch.generalLoyalty) {
    const g = leadGeneral(state);
    if (g) {
      g.loyalty = clamp(g.loyalty + branch.generalLoyalty);
      notes.push({ text: `${g.name}: věrnost ${branch.generalLoyalty > 0 ? '+' : ''}${branch.generalLoyalty}`, tone: branch.generalLoyalty > 0 ? 'pos' : 'neg' });
    }
  }
  if (branch.loseGeneral) {
    const g = leadGeneral(state);
    if (g) {
      const m = ensureMilitary(state);
      m.generals = m.generals.filter((x) => x.id !== g.id);
      if (m.generals.length) m.generals[0].lead = true;
      notes.push({ text: `Odchází: ${g.name}`, tone: 'neg' });
    }
  }
}

/** Text tokens: {general.name}, {general.trait}, {rank.title}, {pact.name}, {pact.short}, {pact.head}, {pact.land}, {rival.short}. */
export function militaryTokens(state) {
  const out = {};
  const g = leadGeneral(state);
  out['general.name'] = g ? g.name : 'tvůj nejstarší rytíř';
  out['general.trait'] = g ? GENERAL_TRAITS[g.trait].label.toLowerCase() : '';
  out['rank.title'] = (rankTitle(state) || '').toLowerCase();
  out['rank.Title'] = rankTitle(state) || '';
  if (state.pact && state.pact !== 'crown') {
    const def = houseDef(state.pact);
    const h = state.houses.find((x) => x.id === state.pact);
    Object.assign(out, {
      'pact.name': def.name, 'pact.short': def.short, 'pact.land': regionName(def.seat),
      'pact.head': h ? h.head.name : '', 'pact.headTitle': h && h.head.gender === 'female' ? 'paní' : 'pán',
      'rival.short': houseDef(def.rival).short, 'rival.name': houseDef(def.rival).name,
    });
  } else if (state.pact === 'crown') {
    Object.assign(out, { 'pact.name': 'koruna', 'pact.short': 'Koruna', 'pact.land': 'Vlčí Úděl', 'pact.head': state.king ? state.king.name : '', 'pact.headTitle': 'král', 'rival.short': 'rody', 'rival.name': 'velké rody' });
  }
  return out;
}

export function generalGenderOf(state) {
  const g = leadGeneral(state);
  return g ? g.gender : 'male';
}
