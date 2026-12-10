// When the Mountain Calls — pure game logic (no DOM), so Node can test it headlessly.
// One @ crosses nine seeded regions (3x3), settles one quest, then walks home
// through a pass that has turned against them. Death is permanent.

export const W = 19, H = 12;               // tiles per region
export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Steps', 'Mist Hollow',
  'Scree Shelf', 'The Long Saddle', 'Icefall Gully',
  'Raven Crags', 'Sunken Chapel', 'Summit Teeth',
];
export const GEAR = {
  rope:    { glyph: 'r', name: 'Rope & pitons',  use: 'cross chasms ~ safely' },
  crampon: { glyph: 'c', name: 'Crampons',       use: 'walk ice = without slipping' },
  lantern: { glyph: 'L', name: 'Storm lantern',  use: 'wraiths cannot touch you' },
  salt:    { glyph: 'm', name: 'Ward-salt',      use: 'breaks a curse; repels wraiths' },
  horn:    { glyph: 'h', name: 'Beast-horn',     use: 'F: scatter beasts, wake the boss' },
  pick:    { glyph: 'p', name: 'Iron pick',      use: 'clear rockfall ^; +1 damage' },
  cloak:   { glyph: 'k', name: 'Storm cloak',    use: 'stops the return-storm damage' },
  ration:  { glyph: '!', name: 'Trail ration',   use: 'E: eat, heal 4 HP' },
};
const QUESTS = [
  { kind: 'relic', label: 'Recover the Star Relic', glyph: '*', need: null,
    clueVerb: 'glints', done: 'The Star Relic is yours. Now get home.' },
  { kind: 'curse', label: 'Break the Chapel Curse', glyph: '%', need: 'salt',
    clueVerb: 'whispers', done: 'The curse breaks like thin ice. Now get home.' },
  { kind: 'beast', label: 'Drive out the Pass Beast', glyph: 'B', need: 'horn',
    clueVerb: 'howls', done: 'The Beast flees the pass. Now get home.' },
];

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rngFrom(seedText) {
  let a = hashSeed(seedText) || 1;
  return () => { // mulberry32
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ri = (rng, n) => Math.floor(rng() * n);
const pick = (rng, arr) => arr[ri(rng, arr.length)];
const key = (x, y) => x + ',' + y;

// Carve a guaranteed walkable spine between every gate so a region is never sealed.
// Spine tiles are remembered: hazards (and the turned pass) never overwrite them,
// so a route home always exists — gear buys the shortcut, not the only way.
function carve(grid, spine, x0, y0, x1, y1, rng) {
  let x = x0, y = y0, guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 400) {
    if (grid[y][x] === '#' || grid[y][x] === 'T') grid[y][x] = '.';
    spine.add(key(x, y));
    if (x !== x1 && (y === y1 || rng() < 0.62)) x += Math.sign(x1 - x);
    else y += Math.sign(y1 - y);
  }
  if (grid[y][x] === '#' || grid[y][x] === 'T') grid[y][x] = '.';
  spine.add(key(x, y));
}

function makeRegion(rng, idx, questIdx) {
  const grid = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? '#' : (rng() < 0.16 ? '#' : rng() < 0.10 ? 'T' : '.'));
    }
    grid.push(row);
  }
  const gates = {};
  const col = idx % 3, row = Math.floor(idx / 3);
  if (col > 0) gates.W = { x: 0, y: 2 + ri(rng, H - 4) };
  if (col < 2) gates.E = { x: W - 1, y: 2 + ri(rng, H - 4) };
  if (row > 0) gates.N = { x: 2 + ri(rng, W - 4), y: 0 };
  if (row < 2) gates.S = { x: 2 + ri(rng, W - 4), y: H - 1 };
  const centre = { x: 3 + ri(rng, W - 6), y: 3 + ri(rng, H - 6) };
  const spine = new Set();
  for (const g of Object.values(gates)) { grid[g.y][g.x] = '+'; carve(grid, spine, g.x, g.y, centre.x, centre.y, rng); }
  grid[centre.y][centre.x] = '.';
  // Terrain that gear answers: chasm, ice, rockfall — placed off the carved spine
  // where possible, but a shortcut through them is often the short way.
  const terrain = idx === 0 ? [] : ['~', '=', '^', '~', '=', '^'].slice(0, 2 + ri(rng, 4));
  for (const t of terrain) {
    for (let n = 0; n < 3 + ri(rng, 5); n++) {
      const x = 1 + ri(rng, W - 2), y = 1 + ri(rng, H - 2);
      if (grid[y][x] === '.' && !spine.has(key(x, y))) grid[y][x] = t;
    }
  }
  return { idx, name: REGION_NAMES[idx], grid, gates, centre, spine, items: [], foes: [], visited: false };
}

function freeTile(rng, region, taken) {
  for (let i = 0; i < 300; i++) {
    const x = 1 + ri(rng, W - 2), y = 1 + ri(rng, H - 2);
    if (region.grid[y][x] === '.' && !taken.has(key(x, y))) { taken.add(key(x, y)); return { x, y }; }
  }
  return { ...region.centre };
}

export function newGame(seedText) {
  const seed = String(seedText ?? '1');
  const rng = rngFrom('mountain:' + seed);
  const quest = { ...pick(rng, QUESTS) };
  const questRegion = 6 + ri(rng, 3);           // far row: Raven Crags..Summit Teeth
  const regions = Array.from({ length: 9 }, (_, i) => makeRegion(rng, i, questRegion));
  const taken = regions.map(() => new Set());

  // Home shrine + clue signpost in region 1.
  const home = { region: 0, ...freeTile(rng, regions[0], taken[0]) };
  regions[0].grid[home.y][home.x] = 'S';
  const sign = freeTile(rng, regions[0], taken[0]);
  regions[0].grid[sign.y][sign.x] = '?';

  // Gear: the quest-critical piece always exists on the near side; the rest is
  // seeded so the 4-slot pack forces real choices about what to carry.
  const gearPool = ['rope', 'crampon', 'lantern', 'pick', 'cloak', 'ration', 'ration'];
  if (quest.need) gearPool.unshift(quest.need);
  gearPool.push(pick(rng, ['rope', 'lantern', 'salt', 'horn']));
  gearPool.forEach((g, i) => {
    const rIdx = i === 0 && quest.need ? 1 + ri(rng, 4) : ri(rng, 8);
    const at = freeTile(rng, regions[rIdx], taken[rIdx]);
    regions[rIdx].items.push({ gear: g, ...at });
  });

  // Ordinary foes: wolves (lunge), wraiths (drift, lantern/salt repel), trolls (slam).
  for (let i = 1; i < 9; i++) {
    const n = i === questRegion ? 1 : 1 + ri(rng, 2);
    for (let k = 0; k < n; k++) {
      const kind = pick(rng, ['wolf', 'wolf', 'wraith', 'troll']);
      const at = freeTile(rng, regions[i], taken[i]);
      regions[i].foes.push(makeFoe(kind, at.x, at.y));
    }
  }
  // Everything that matters must be reachable: carve spines to home, sign,
  // every gear drop and the quest objective.
  carve(regions[0].grid, regions[0].spine, home.x, home.y, regions[0].centre.x, regions[0].centre.y, rng);
  regions[0].grid[home.y][home.x] = 'S';
  carve(regions[0].grid, regions[0].spine, sign.x, sign.y, regions[0].centre.x, regions[0].centre.y, rng);
  regions[0].grid[sign.y][sign.x] = '?';
  for (const r of regions) for (const item of r.items)
    carve(r.grid, r.spine, item.x, item.y, r.centre.x, r.centre.y, rng);

  // Quest objective.
  const qAt = freeTile(rng, regions[questRegion], taken[questRegion]);
  carve(regions[questRegion].grid, regions[questRegion].spine, qAt.x, qAt.y,
    regions[questRegion].centre.x, regions[questRegion].centre.y, rng);
  regions[questRegion].grid[qAt.y][qAt.x] = quest.glyph;
  if (quest.kind === 'beast') regions[questRegion].foes.push(makeFoe('beast', qAt.x, qAt.y));

  const dirName = questRegion === 6 ? 'north-west' : questRegion === 7 ? 'due north' : 'north-east';
  const clue = `The signpost is weathered but true: “It ${quest.clueVerb} in ${REGION_NAMES[questRegion]} ` +
    `(region ${questRegion + 1}, ${dirName}).` +
    (quest.need ? ` Take the ${GEAR[quest.need].name.toLowerCase()} — you will need it.”` : ' Your hands are enough.”');

  const state = {
    seed, rngState: rng, regions, quest, questRegion, clue, home,
    player: { region: 0, x: home.x, y: Math.min(H - 2, home.y + 1), hp: 12, maxHp: 12, pack: [], braced: false },
    turn: 0, phase: 'out',           // out -> return -> won | dead
    log: ['The mountain calls. Cross the pass, settle the quest, come home.'],
    kills: 0, gearUsed: 0,
  };
  if (regions[0].grid[state.player.y][state.player.x] === '#') { state.player.x = regions[0].centre.x; state.player.y = regions[0].centre.y; }
  regions[0].visited = true;
  return state;
}

function makeFoe(kind, x, y) {
  const stats = { wolf: [3, 2, 'g', 'Wolf'], wraith: [2, 2, 'w', 'Wraith'], troll: [6, 3, 'O', 'Rock troll'], beast: [9, 3, 'B', 'Pass Beast'] }[kind];
  return { kind, x, y, hp: stats[0], dmg: stats[1], glyph: stats[2], name: stats[3], intent: null, scared: 0 };
}

export const regionOf = (s) => s.regions[s.player.region];
export const has = (s, g) => s.player.pack.includes(g);
function say(s, msg) { s.log.push(msg); if (s.log.length > 7) s.log.shift(); }

// Tiles a foe threatens next turn (telegraphed, so the player can choose).
export function threatened(s) {
  const out = new Map();
  for (const f of regionOf(s).foes) if (f.intent) out.set(key(f.intent.x, f.intent.y), f);
  return out;
}

function foeTurn(s) {
  const r = regionOf(s), p = s.player;
  for (const f of r.foes) {
    if (f.hp <= 0) continue;
    // Resolve last turn's telegraphed strike.
    if (f.intent && f.intent.x === p.x && f.intent.y === p.y) {
      let dmg = f.dmg;
      if (p.braced) dmg = Math.max(0, dmg - 2);
      if (f.kind === 'wraith' && (has(s, 'lantern') || has(s, 'salt'))) dmg = 0;
      if (dmg > 0) { p.hp -= dmg; say(s, `${f.name} hits you for ${dmg}${p.braced ? ' (braced)' : ''}.`); }
      else say(s, `${f.name}'s strike glances off.`);
    }
    f.intent = null;
    if (f.scared > 0) { f.scared--; continue; }
    const dx = Math.sign(p.x - f.x), dy = Math.sign(p.y - f.y);
    const dist = Math.abs(p.x - f.x) + Math.abs(p.y - f.y);
    if (dist === 1) { f.intent = { x: p.x, y: p.y, verb: f.kind === 'wolf' ? 'LUNGE' : f.kind === 'troll' ? 'SLAM' : 'STRIKE' }; continue; }
    if (dist <= 6) { // step toward the player if the tile is open
      const tries = Math.abs(p.x - f.x) > Math.abs(p.y - f.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [mx, my] of tries) {
        const nx = f.x + mx, ny = f.y + my;
        if (nx === p.x && ny === p.y) continue;
        if ('.+?S'.includes(r.grid[ny]?.[nx] ?? '#') && !r.foes.some(o => o !== f && o.hp > 0 && o.x === nx && o.y === ny)) { f.x = nx; f.y = ny; break; }
      }
      if (Math.abs(p.x - f.x) + Math.abs(p.y - f.y) === 1)
        f.intent = { x: p.x, y: p.y, verb: f.kind === 'wolf' ? 'LUNGE' : f.kind === 'troll' ? 'SLAM' : 'STRIKE' };
    }
  }
  r.foes = r.foes.filter(f => f.hp > 0);
  if (p.hp <= 0 && s.phase !== 'won') { s.phase = 'dead'; say(s, 'The pass keeps you. Death ends the run.'); }
}

function completeQuest(s) {
  s.phase = 'return';
  say(s, s.quest.done);
  turnThePass(s);
}

// The return journey: storm, rockfall on gates, ice spreads, fresh wolves —
// but a carved spine always remains, so home is hard, never impossible.
export function turnThePass(s) {
  const rng = rngFrom('return:' + s.seed);
  for (const r of s.regions) {
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (r.grid[y][x] === '.' && !r.spine.has(key(x, y)) && rng() < 0.09) r.grid[y][x] = pick(rng, ['=', '^', '~']);
    }
    if (r.idx !== s.player.region && r.idx > 0 && rng() < 0.8) {
      const at = freeTile(rng, r, new Set());
      r.foes.push(makeFoe(pick(rng, ['wolf', 'wolf', 'wraith']), at.x, at.y));
    }
  }
  say(s, 'THE PASS TURNS: storm rises, rockfall and ice choke the old paths, wolves hunt the way home.');
}

const DIRS = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };

// One keyboard turn. action: {type:'move',dx,dy} | {type:'wait'} | {type:'brace'}
// | {type:'eat'} | {type:'horn'} | {type:'drop'}
export function act(s, action) {
  if (s.phase === 'won' || s.phase === 'dead') return s;
  const p = s.player, r = regionOf(s);
  p.braced = false;
  let spent = true;

  if (action.type === 'brace') { p.braced = true; say(s, 'You brace behind your pack. Next hit −2.'); }
  else if (action.type === 'wait') say(s, 'You wait, watching the foe commit.');
  else if (action.type === 'eat') {
    const i = p.pack.indexOf('ration');
    if (i < 0) { say(s, 'No ration in your pack.'); spent = false; }
    else { p.pack.splice(i, 1); p.hp = Math.min(p.maxHp, p.hp + 4); s.gearUsed++; say(s, 'You eat. +4 HP.'); }
  } else if (action.type === 'horn') {
    if (!has(s, 'horn')) { say(s, 'You carry no beast-horn.'); spent = false; }
    else {
      s.gearUsed++;
      let n = 0;
      for (const f of r.foes) if (f.kind === 'wolf' || f.kind === 'beast') { f.scared = 3; f.intent = null; n++; }
      say(s, n ? `The horn rolls off the crags — ${n} beast(s) scatter for 3 turns.` : 'The horn echoes. Nothing answers.');
    }
  } else if (action.type === 'drop') {
    const g = p.pack.pop();
    if (!g) { say(s, 'Your pack is empty.'); spent = false; }
    else { r.items.push({ gear: g, x: p.x, y: p.y }); say(s, `Dropped the ${GEAR[g].name.toLowerCase()} here.`); }
  } else if (action.type === 'move') {
    const nx = p.x + action.dx, ny = p.y + action.dy;
    const foe = r.foes.find(f => f.hp > 0 && f.x === nx && f.y === ny);
    if (foe) { // bump-attack: a choice, not an accident — the foe's intent stays live
      const dmg = 1 + (has(s, 'pick') ? 1 : 0);
      foe.hp -= dmg;
      say(s, `You strike the ${foe.name} for ${dmg} (its ${foe.intent?.verb ?? 'attack'} still comes).`);
      if (foe.hp <= 0) {
        s.kills++; say(s, `The ${foe.name} falls.`);
        if (foe.kind === 'beast' && s.quest.kind === 'beast') completeQuest(s);
      }
    } else {
      const tile = r.grid[ny]?.[nx] ?? '#';
      if (tile === '#' || tile === 'T') { say(s, tile === 'T' ? 'Pines block the way.' : 'Solid rock.'); spent = false; }
      else if (tile === '~' && !has(s, 'rope')) { p.hp -= 2; say(s, 'You scramble the chasm bare-handed. −2 HP. (Rope would make this free.)'); p.x = nx; p.y = ny; }
      else if (tile === '=' && !has(s, 'crampon')) { p.hp -= 1; say(s, 'You slip on the ice. −1 HP. (Crampons would make this free.)'); p.x = nx; p.y = ny; }
      else if (tile === '^' && !has(s, 'pick')) { say(s, 'Rockfall chokes this tile. An iron pick could clear it.'); spent = false; }
      else {
        if (tile === '~') { s.gearUsed++; say(s, 'Rope fixed, you cross the chasm safely.'); }
        if (tile === '=') { s.gearUsed++; say(s, 'Crampons bite; the ice is a road.'); }
        if (tile === '^') { r.grid[ny][nx] = '.'; s.gearUsed++; say(s, 'You pick through the rockfall and clear it.'); }
        p.x = nx; p.y = ny;
        if (tile === '+') crossGate(s, nx, ny);
        else onTile(s, tile);
      }
    }
  }
  if (!spent) return s;
  s.turn++;
  if (s.phase === 'return' && s.turn % 6 === 0) { // storm tax on the way home
    const dmg = has(s, 'cloak') ? 0 : 1;
    if (dmg) { p.hp -= dmg; say(s, 'The storm worries at you. −1 HP. (A storm cloak would stop this.)'); }
    else say(s, 'Your storm cloak sheds the weather.');
  }
  foeTurn(s);
  if (p.hp <= 0 && s.phase !== 'won') s.phase = 'dead';
  return s;
}

function crossGate(s, x, y) {
  const p = s.player, r = regionOf(s);
  const dir = Object.entries(r.gates).find(([, g]) => g.x === x && g.y === y)?.[0];
  if (!dir) return;
  const [dx, dy] = DIRS[dir];
  const next = s.regions[p.region + dx + dy * 3];
  const back = { N: 'S', S: 'N', W: 'E', E: 'W' }[dir];
  const gate = next.gates[back];
  p.region = next.idx; p.x = gate.x; p.y = gate.y;
  // step one tile inward so the player is not standing on the gate itself
  const [ix, iy] = DIRS[back]; p.x += ix; p.y += iy;
  if (next.grid[p.y][p.x] === '#') next.grid[p.y][p.x] = '.';
  next.visited = true;
  say(s, `Region ${next.idx + 1}/9 — ${next.name}${s.phase === 'return' ? ' (the pass has turned)' : ''}.`);
}

function onTile(s, tile) {
  const p = s.player, r = regionOf(s);
  if (tile === '?') say(s, s.clue);
  const itemIdx = r.items.findIndex(i => i.x === p.x && i.y === p.y);
  if (itemIdx >= 0) {
    const item = r.items[itemIdx];
    if (p.pack.length >= 4) say(s, `Here: ${GEAR[item.gear].name} (${GEAR[item.gear].use}). Pack full (4) — X drops your last item.`);
    else { p.pack.push(item.gear); r.items.splice(itemIdx, 1); say(s, `Took the ${GEAR[item.gear].name.toLowerCase()} — ${GEAR[item.gear].use}. Pack ${p.pack.length}/4.`); }
  }
  if (s.phase === 'out' && p.region === s.questRegion) {
    if (tile === '*' && s.quest.kind === 'relic') { r.grid[p.y][p.x] = '.'; completeQuest(s); }
    if (tile === '%' && s.quest.kind === 'curse') {
      if (has(s, 'salt')) { r.grid[p.y][p.x] = '.'; s.gearUsed++; completeQuest(s); }
      else { p.hp -= 2; say(s, 'The curse lashes you. −2 HP. Ward-salt would break it.'); }
    }
  }
  if (s.phase === 'return' && tile === 'S' && p.region === 0) {
    s.phase = 'won';
    say(s, 'Home. The shrine bell rings once, and the mountain lets you go.');
  }
}

// Deterministic fingerprint for tests: same seed -> identical world.
export function fingerprint(s) {
  return JSON.stringify({
    q: s.quest.kind, qr: s.questRegion, clue: s.clue,
    grids: s.regions.map(r => r.grid.map(row => row.join('')).join('/')),
    items: s.regions.map(r => r.items.map(i => i.gear + '@' + i.x + ',' + i.y)),
    foes: s.regions.map(r => r.foes.map(f => f.kind + '@' + f.x + ',' + f.y)),
  });
}
