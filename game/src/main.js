// Browser shell: renders the pure world (world.js) as coloured ASCII and
// turns key presses into turns. ?seed=N picks the run; ?shot=start|play|return|end
// stages the four screenshot scenes from real game states.
import { newGame, act, regionOf, threatened, turnThePass, GEAR, W, H } from './world.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? '5';
const shot = params.get('shot');
let s = newGame(seed);
document.getElementById('seed').value = seed;

const $ = (id) => document.getElementById(id);
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function stage(name) {
  const p = s.player;
  if (name === 'play') {
    // An ordinary encounter, mid-decision: a wolf has committed to its lunge.
    p.region = 4; p.x = 9; p.y = 6; p.hp = 9; p.pack = ['rope', 'lantern', 'ration'];
    s.regions[4].visited = true; s.regions[1].visited = true; s.regions[3].visited = true;
    const r = regionOf(s);
    r.grid[6][9] = '.'; r.grid[6][10] = '.';
    r.foes = [{ kind: 'wolf', x: 10, y: 6, hp: 3, dmg: 2, glyph: 'g', name: 'Wolf', scared: 0,
                intent: { x: 9, y: 6, verb: 'LUNGE' } },
              { kind: 'wraith', x: 14, y: 3, hp: 2, dmg: 2, glyph: 'w', name: 'Wraith', scared: 0, intent: null }];
    s.turn = 37;
    s.log = ['Region 5/9 — The Long Saddle.', 'The wolf crouches. Its LUNGE lands on your tile next turn — choose.'];
  } else if (name === 'return') {
    p.region = 7; p.x = 9; p.y = 8; p.hp = 8; p.pack = ['cloak', 'crampon', 'ration', 'horn'];
    s.regions.forEach(r => { r.visited = r.idx !== 2; });
    s.phase = 'return'; s.turn = 84;
    regionOf(s).grid[8][9] = '.';
    turnThePass(s);
    s.log = ['Quest settled. Now walk home to the shrine (S, region 1).',
             'THE PASS TURNS: storm, rockfall ^, ice =, fresh wolves. Your cloak & crampons answer it.'];
  } else if (name === 'end') {
    p.region = 0; p.x = s.home.x; p.y = s.home.y; p.hp = 6;
    p.pack = ['cloak', 'ration']; s.phase = 'won'; s.turn = 121; s.kills = 5; s.gearUsed = 9;
    s.regions.forEach(r => { r.visited = true; });
    s.log = ['Home. The shrine bell rings once, and the mountain lets you go.'];
  }
}
if (shot) stage(shot);

const TILE_CLASS = { '#': 'wall', T: 'tree', '.': 'floor', '+': 'gate', '~': 'hazard', '^': 'hazard',
                     '=': 'ice', S: 'home', '?': 'sign', '*': 'quest', '%': 'quest', B: 'quest' };

function render() {
  const r = regionOf(s), p = s.player, threat = threatened(s);
  const itemAt = new Map(r.items.map(i => [i.x + ',' + i.y, i]));
  const foeAt = new Map(r.foes.filter(f => f.hp > 0).map(f => [f.x + ',' + f.y, f]));
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = x + ',' + y;
      let ch = r.grid[y][x], cls = TILE_CLASS[ch] ?? 'floor';
      if (itemAt.has(k)) { ch = GEAR[itemAt.get(k).gear].glyph; cls = 'gear'; }
      if (foeAt.has(k)) { ch = foeAt.get(k).glyph; cls = 'foe'; }
      if (threat.has(k)) cls = 'threat';
      if (x === p.x && y === p.y) { ch = '@'; cls = threat.has(k) ? 'threat' : 'me'; }
      html += `<span class="${cls}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  $('map').innerHTML = html;

  $('where').textContent = `REGION ${r.idx + 1} / 9 — ${r.name.toUpperCase()} · SEED ${s.seed} · TURN ${s.turn}`;
  $('hp').textContent = `HP ${'♥'.repeat(Math.max(0, p.hp))}${'·'.repeat(Math.max(0, p.maxHp - p.hp))} ${p.hp}/${p.maxHp}` +
    (s.phase === 'return' ? ' · STORM: −1 HP / 6 turns' : '');
  $('quest').textContent = (s.phase === 'out' ? 'QUEST: ' : s.phase === 'return' ? 'QUEST SETTLED — GET HOME TO S: ' : 'QUEST: ') +
    s.quest.label + ` (region ${s.questRegion + 1})`;
  $('clue').textContent = 'CLUE: ' + s.clue;
  $('pack').innerHTML = p.pack.length
    ? p.pack.map(g => `<li><b>${GEAR[g].glyph} ${GEAR[g].name}</b> — ${GEAR[g].use}</li>`).join('')
    : '<li>(empty — gear on the ground is green; walk over it)</li>';

  // The tactical-choice card: shown whenever a foe has telegraphed a strike.
  const incoming = r.foes.find(f => f.hp > 0 && f.intent);
  const choice = $('choice');
  if (incoming && s.phase !== 'won' && s.phase !== 'dead') {
    const dmg = incoming.dmg;
    choice.style.display = 'block';
    choice.innerHTML = `<h2>ENCOUNTER — ${incoming.name.toUpperCase()} WILL ${incoming.intent.verb} ONTO THE RED TILE</h2><ul>
      <li><b>Step aside</b> — the ${incoming.intent.verb.toLowerCase()} misses; the foe ends exposed beside you</li>
      <li><b>B brace</b> — take ${Math.max(0, dmg - 2)} instead of ${dmg}, hold your ground</li>
      <li><b>Attack</b> (move into it) — deal ${1 + (p.pack.includes('pick') ? 1 : 0)}, but the ${incoming.intent.verb.toLowerCase()} still lands for ${dmg}</li>
      ${p.pack.includes('horn') ? '<li><b>F horn</b> — scatter beasts for 3 turns, spend the turn</li>' : ''}
      ${p.pack.includes('ration') ? `<li><b>E eat</b> — +4 HP now, still take ${dmg}</li>` : ''}
      </ul>`;
  } else choice.style.display = 'none';

  let mini = '';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const i = row * 3 + col;
      const ch = i === p.region ? '@' : i === s.questRegion ? '★' : i === 0 ? 'S' : String(i + 1);
      const cls = i === p.region ? 'here' : i === s.questRegion ? 'goal' : s.regions[i].visited ? 'seen' : 'unseen';
      mini += `<span class="${cls}">${ch}</span> `;
    }
    mini += '\n';
  }
  $('minimap').innerHTML = mini;
  $('log').innerHTML = s.log.map(m => `<div>${esc(m)}</div>`).join('');

  const banner = $('banner');
  if (shot === 'start') { banner.style.display = 'block';
    banner.textContent = 'Cross 9 regions. Follow the true clue. Carry the right gear. Come home through the turned pass.'; }
  else if (s.phase === 'return') { banner.style.display = 'block'; banner.className = 'turned';
    banner.textContent = '⚠ THE PASS HAS TURNED — storm, rockfall, ice and wolves on the way home.'; }
  else banner.style.display = 'none';

  const end = $('endcard');
  if (s.phase === 'won' || s.phase === 'dead') {
    end.style.display = 'block';
    end.className = s.phase === 'dead' ? 'dead' : '';
    end.innerHTML = s.phase === 'won'
      ? `<h2>★ YOU CAME HOME ★</h2><div>${esc(s.quest.label)} — settled. ${s.turn} turns · ${s.kills} foes felled · gear used ${s.gearUsed}× · seed ${esc(s.seed)}</div><div>Press R to run seed ${esc(s.seed)} again, or enter a new seed above.</div>`
      : `<h2>☠ THE PASS KEEPS YOU ☠</h2><div>Died on turn ${s.turn} in region ${r.idx + 1} (${esc(r.name)}), seed ${esc(s.seed)}. Death ends the run — press R to try the same seed again.</div>`;
  } else end.style.display = 'none';
}

const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
               w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (KEYS[k]) { e.preventDefault(); act(s, { type: 'move', dx: KEYS[k][0], dy: KEYS[k][1] }); }
  else if (k === '.' || k === ' ') { e.preventDefault(); act(s, { type: 'wait' }); }
  else if (k === 'b') act(s, { type: 'brace' });
  else if (k === 'e') act(s, { type: 'eat' });
  else if (k === 'f') act(s, { type: 'horn' });
  else if (k === 'x') act(s, { type: 'drop' });
  else if (k === 'r') { s = newGame(seed); }
  else return;
  render();
});
$('seedbox').addEventListener('submit', (e) => {
  e.preventDefault();
  location.search = '?seed=' + encodeURIComponent($('seed').value.trim() || '5');
});
render();
