// A sensible noble: picks a path at the crossroads, builds, hires generals, chooses a banner.
// node tools/sim/sim_career.mjs <general|magnate|crown> [runs]
const root = new URL('../../js/', import.meta.url).href;
const { createNewGame } = await import(root + 'state.js');
const E = await import(root + 'engine.js');
const Ec = await import(root + 'economy.js');
const M = await import(root + 'military.js');
const PATH = process.argv[2] || 'general';
const runs = Number(process.argv[3] || 200);
const ends = {}, ranks = {}, milestones = {}, seen = {};
let errors = 0;
const mark = (k, t) => { (milestones[k] ||= []).push(t); };
const BATTLE = /Udeřit|Prorazit|Zteč|Postavit se|Táhnout|Pronásledovat|Nastražit|Obejít|Předstíraný|Vyhladovět/;
for (let r = 0; r < runs; r++) {
  const st = createNewGame('A', 'B', r % 2 ? 'female' : 'male', 'slechtic');
  const got = new Set();
  for (let t = 0; t < 400; t++) {
    const res = E.advanceTurn(st);
    if (res.gameOver) { ends[res.gameOver.type] = (ends[res.gameOver.type] || 0) + 1; break; }
    const e = res.event;
    seen[e.id] = (seen[e.id] || 0) + 1;
    // housekeeping a player would do
    const m = M.ensureMilitary(st);
    if (m.generals.length < M.maxGenerals(st) && m.candidates.length) {
      const best = [...m.candidates].sort((a, b) => b.skill - a.skill)[0];
      if (st.resources.gold > M.hireCost(best) + 15) M.hireGeneral(st, best.id);
    }
    for (const p of st.provinces.filter((x) => x.owner === 'player' && !x.lost)) {
      const opts = Ec.buildOptions(st, p.id).filter((o) => !o.why).sort((a, b) => a.cost - b.cost);
      const pref = opts.find((o) => ['market', 'mill', 'mine', 'church'].includes(o.key)) || opts[0];
      if (pref && st.resources.gold > pref.cost + 20) Ec.startBuilding(st, p.id, pref.key);
    }
    try {
      let out;
      const avail = e.choices.map((c, i) => [c, i]).filter(([c]) => !c.requires || c.requires(st));
      let pick = avail[Math.floor(Math.random() * avail.length)][1];
      if (e.banners) {
        const want = PATH === 'general' ? 'crown' : PATH === 'magnate' ? 'brana' : 'orlove';
        out = E.resolveBannerChoice(st, e, want);
      } else {
        if (e.id === 'n_rozcesti') pick = e.choices.findIndex((c) => c.career && c.career.path === PATH);
        else if (PATH === 'general') {
          const b = avail.find(([c]) => c.career && (c.career.rank || c.career.war === 'start')) || avail.find(([c]) => BATTLE.test(c.label));
          if (b && Math.random() < 0.8) pick = b[1];
        } else if (PATH === 'magnate') {
          const b = avail.find(([c]) => c.gainProvince);
          if (b && Math.random() < 0.8) pick = b[1];
        } else {
          const b = avail.find(([c]) => /nárok|Povstat|Udeřit/.test(c.label));
          if (b && Math.random() < 0.8) pick = b[1];
        }
        out = E.resolveChoice(st, e, pick);
      }
      if (st.noble.path && !got.has('path')) { got.add('path'); mark('path', st.turn); }
      if (st.pact && !got.has('pact')) { got.add('pact'); mark('pact', st.turn); }
      for (const k of [1, 2, 3]) if (m.rank >= k && !got.has('rank' + k)) { got.add('rank' + k); mark('rank' + k, st.turn); }
      if (m.war && !got.has('war')) { got.add('war'); mark('war', st.turn); }
      const lands = st.provinces.filter((x) => x.owner === 'player' && !x.lost).length;
      for (const k of [2, 3, 4]) if (lands >= k && !got.has('lands' + k)) { got.add('lands' + k); mark('lands' + k, st.turn); }
      const g = E.checkEndConditions(st);
      if (g) { ends[g.type] = (ends[g.type] || 0) + 1; break; }
    } catch (err) { errors++; console.log(e.id, err.stack.split('\n').slice(0, 3).join(' | ')); break; }
    if (t === 399) ends.timeout = (ends.timeout || 0) + 1;
  }
  ranks[M.ensureMilitary(st).rank] = (ranks[M.ensureMilitary(st).rank] || 0) + 1;
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
console.log(PATH, 'endings', JSON.stringify(ends), 'errors', errors);
console.log('final rank', JSON.stringify(ranks));
console.log('milestones (share, median turn):', Object.entries(milestones).map(([k, v]) => `${k} ${Math.round(v.length / runs * 100)}% @${med(v)}`).join(' | '));
const career = Object.entries(seen).filter(([k]) => /^(g_|m_|k_|n_rozcesti|v_)/.test(k)).map(([k, v]) => `${k}:${v}`).join(' ');
console.log('career events', career);
