// Economy, generals, the noble's road and the banners (js/events_economy.js, js/events_path.js):
// node tools/sim/test_path.mjs
// every event, every choice, success and failure, for both genders, in a world where each event
// can fire (a lead general, a pact, a loan, a hard time): no unresolved tokens, no NaN, no exceptions,
// no broken invariants (army == troops, gold not NaN, career rank within bounds).
const root = new URL('../../js/', import.meta.url).href;
const S = await import(root + 'state.js');
const E = await import(root + 'engine.js');
const P = await import(root + 'events_path.js');
const EC = await import(root + 'events_economy.js');
const C = await import(root + 'career.js');
const EN = await import(root + 'economy.js');

function world(scenario, gender, path) {
  const st = S.createNewGame('Bořek', 'Vlčí', gender, scenario === 'sedlak' ? 'sedlak' : 'slechtic');
  if (scenario === 'slechtic' || scenario === 'panovnik') {
    if (st.scenario === 'sedlak') S.promote(st, 'ennobled');
  }
  if (scenario === 'panovnik') S.crownNoble(st);
  st.turn = 60; st.year = 15; st.seasonIndex = 0;
  st.resources.gold = 200; st.resources.army = 60; st.resources.food = 80;
  if (st.heir) { st.heir.age = 18; st.heir.alive = true; }
  if (st.king) st.king.age = 50;
  (st.houses || []).forEach((h) => { h.power = 60; h.attitude = 40; });
  EN.ensureEconomy(st);
  C.ensureGenerals(st);
  if (scenario !== 'sedlak') {
    C.refreshCandidates(st, true);
    const g = st.generals.candidates[0];
    if (g) { st.resources.gold += 50; C.hireGeneral(st, g.id); C.setLead(st, g.id); }
    st.resources.gold = 200;
    EN.takeLoan(st, 'banka', 30);
  }
  if (scenario === 'slechtic') {
    st.noble.path = path;
    Object.assign(C.careerOf(st), { rank: 2, renown: 40, war: path === 'general' ? { stage: 3, score: 2, since: 0 } : null });
    st.pact = 'brana';
  }
  st.situationCtx = { key: 'neuroda', prov: null };
  return st;
}

let problems = 0, checked = 0, skipped = [];
const bad = (m) => { problems++; if (problems < 40) console.log('PROBLEM', m); };
const orig = Math.random;
const events = [...P.PATH_EVENTS, ...EC.ECONOMY_EVENTS];
for (const e of events) {
  const scenarios = e.scenarios || [e.scenario];
  for (const sc of scenarios) {
    const paths = sc === 'slechtic' ? ['general', 'magnate', null] : [null];
    for (const path of paths) for (const gender of ['male', 'female']) {
      const base = world(sc, gender, path);
      base.pendingEvent = e.id;
      const probe = structuredClone(base);
      let picked;
      try { picked = E.pickNextEvent(probe); } catch (err) { bad(`${e.id}/${sc}: pick ${err.message}`); continue; }
      if (!picked || picked.id !== e.id) { skipped.push(`${e.id}/${sc}/${path}`); continue; }
      checked++;
      const txt = E.interpolate(probe, e.title + ' ' + e.text);
      if (/[{}]|undefined|NaN/.test(txt)) bad(`${e.id}/${sc}/${gender}: text ${txt.match(/.{0,30}([{}]|undefined|NaN).{0,30}/)[0]}`);
      e.choices.forEach((c, i) => {
        if (c.requires && !c.requires(probe)) return;
        const lab = E.interpolate(probe, c.label);
        if (/[{}]|undefined/.test(lab)) bad(`${e.id}/${sc}: label ${lab}`);
        for (const r of [0.01, 0.99]) {
          const st = structuredClone(base);
          st.pendingEvent = e.id;
          Math.random = () => r;
          let out;
          try {
            const ev2 = E.pickNextEvent(st);
            out = E.resolveChoice(st, ev2, i);
          } catch (err) { Math.random = orig; bad(`${e.id}/${sc}/${path}/c${i}/r${r}: ${err.stack.split('\n').slice(0, 3).join(' | ')}`); continue; }
          Math.random = orig;
          const all = [out.text || '', ...(st.chronicle.slice(-2).map((x) => x.text)), ...(out.notes || []).map((n) => n.text)].join(' ');
          if (/[{}]|undefined|NaN/.test(all)) bad(`${e.id}/${sc}/${path}/c${i}/r${r}: ${all.match(/.{0,30}([{}]|undefined|NaN).{0,30}/)[0]}`);
          for (const [k, v] of Object.entries(st.resources)) if (typeof v === 'number' && !Number.isFinite(v)) bad(`${e.id}/c${i}: resource ${k}=${v}`);
          if (st.troops && typeof st.troops === 'object') {
            const sum = Object.values(st.troops).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
            if (sc !== 'sedlak' && Math.abs(sum - st.resources.army) > 0 && Object.values(st.troops).every((x) => typeof x === 'number')) bad(`${e.id}/c${i}: army ${st.resources.army} != troops ${sum}`);
          }
          if (st.scenario === 'slechtic') {
            const rk = C.careerOf(st).rank;
            if (!(rk >= 0 && rk < C.RANKS.length)) bad(`${e.id}/c${i}: rank ${rk}`);
          }
        }
      });
    }
  }
}
console.log('events:', events.length, 'raised+checked:', checked, 'not raised (requires unmet in the test world):', skipped.length, 'problems:', problems);
if (skipped.length) console.log('  not raised:', [...new Set(skipped.map((s) => s.split('/')[0]))].join(', '));
process.exit(problems ? 1 : 0);
