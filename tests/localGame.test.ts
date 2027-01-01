import { loadSession, sessionKey } from '../services/session.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  active,
  advance,
  balance,
  currentGroup,
  defaults,
  group,
  living,
  member,
  modes,
  normalize,
  award,
  challenges,
  drawStart,
  turnOrder,
  hasUndercover,
  problem,
  impostorWeight,
  start,
  tally,
  updateGroup,
  type Rules,
  type Session,
} from '../services/localGame.ts';
import { THEMES, WORD_LISTS, themeLabel } from '../constants.ts';

function session(n = 4, rules: Partial<Rules> = {}): Session {
  const g = group('Equipo');
  g.members = Array.from({ length: n }, (_, i) => member('Jugador ' + (i + 1), i));
  return {
    current: g.id,
    groups: [g],
    match: null,
    rules: { ...defaults, ...rules },
    used: {},
  };
}
function deal(s: Session) {
  let state = start(s);
  const n = state.match!.players.length;
  for (let i = 0; i < n; i++) state = advance(state, { type: 'next' });
  assert.equal(state.match!.phase, 'ready');
  return state;
}
function ready(n = 4, rules: Partial<Rules> = {}) {
  return deal(session(n, rules));
}
function vote(s: Session) {
  const debate = advance(s, { type: 'clock', now: 1000 });
  return advance(debate, { type: 'vote' });
}
const choose = (s: Session, id: string) => advance(s, { type: 'choose', id });
const next = (s: Session) => advance(s, { type: 'next' });

test('New games use public votes and unlimited debate, without overriding saved preferences', () => {
  const fresh = loadSession({ getItem: () => null });
  assert.equal(fresh.rules.secret, false);
  assert.equal(fresh.rules.seconds, null);
  assert.equal(advance(ready(), { type: 'clock', now: 1000 }).match!.deadline, null);
  const old = session(5, { mode: 'chaos', seconds: 180, secret: true });
  const restored = loadSession({
    getItem: () => JSON.stringify(old, (key, value) => (key === 'chaosChallenges' ? undefined : value)),
  });
  assert.deepEqual(restored.rules, old.rules);
  const legacy = loadSession({
    getItem: (key) => (key === 'impostor_setup_useSecretVoting' ? 'true' : null),
  });
  assert.equal(legacy.rules.secret, true);
  assert.equal(legacy.rules.seconds, null);
});

test('Every Chaos challenge works alone, assigns a player and respects its timer', () => {
  for (const [id, challenge] of challenges.entries()) {
    const rules = { mode: 'chaos' as const, seconds: 60, chaosChallenges: [id] };
    const s = ready(6, rules);
    const victim = s.match!.players.find((p) => p.role === 'citizen')!;
    const second = next(choose(vote(s), victim.id));
    for (const { match: m } of [s, second]) {
      assert.equal(m!.challenge, id);
      assert.equal(m!.duration, challenge.timer === 'half' ? 30 : challenge.timer === 'off' ? null : 60);
      assert.ok(
        turnOrder(m!)
          .slice(1)
          .some((p) => p.id === m!.performer),
      );
    }
    assert.notEqual(s.match!.performer, second.match!.performer);
    if (challenge.timer) assert.equal(start(session(4, { ...rules, seconds: null })).match, null);
  }
  assert.equal(start(session(4, { mode: 'chaos', chaosChallenges: [] })).match, null);
});

test('Chaos draws every selected challenge once per cycle across rounds, reloads and rematches', () => {
  const ids = [0, 2, 5, 8];
  let s = ready(5, { mode: 'chaos', chaosChallenges: ids });
  const other = group('Otro grupo');
  s.groups.push(other);
  let last: number | null = null;
  for (let cycle = 0; cycle < 3; cycle++) {
    const seen = new Set<number>();
    for (let i = 0; i < ids.length; i++) {
      const m = s.match!;
      assert.equal(m.phase, 'ready');
      assert.notEqual(m.challenge, last);
      seen.add(m.challenge!);
      last = m.challenge;
      const victim = living(m).find((p) => p.role !== 'impostor')!;
      s = choose(vote(s), victim.id);
      s = loadSession({ getItem: () => JSON.stringify(s) });
      s = s.match!.phase === 'result' ? deal(s) : next(s);
    }
    assert.deepEqual(seen, new Set(ids));
  }
  assert.equal(s.groups[1].rotations, undefined);
});

test('Chaos keeps played challenges when changing the selection and ignores unavailable timers', () => {
  let s = ready(4, { mode: 'chaos', chaosChallenges: [0] });
  // Older saves only recorded the current challenge in the match.
  delete currentGroup(s).rotations;
  s = loadSession({ getItem: () => JSON.stringify(s) });
  assert.deepEqual(currentGroup(s).rotations?.chaos?.challenges, [0]);
  const rounds = [
    { seconds: null, chaosChallenges: [0, 3, 8], expected: 8 },
    { seconds: 60, chaosChallenges: [0, 3, 8], expected: 3 },
    { seconds: null, chaosChallenges: [0, 3], expected: 0 },
  ];
  for (const { seconds, chaosChallenges, expected } of rounds) {
    const spy = living(s.match!).find((p) => p.role === 'impostor')!;
    s = choose(vote(s), spy.id);
    s = deal({ ...s, rules: { ...s.rules, seconds, chaosChallenges } });
    assert.equal(s.match!.challenge, expected);
  }
});

test('Chaos rotates through surviving players, even after loading and starting another cycle', () => {
  let s = ready(10, { mode: 'chaos', chaosChallenges: [0, 3, 4, 8] });
  const seen = new Set<string>();
  let previous: number | null = null;
  let last: string | undefined;
  let cycles = 0;
  while (s.match!.phase === 'ready') {
    const m = s.match!;
    assert.ok(m.challenge === 0 || m.challenge === 8);
    assert.notEqual(previous, m.challenge);
    previous = m.challenge;
    const alive = living(m);
    if (alive.every((p) => seen.has(p.id))) {
      seen.clear();
      cycles++;
    }
    assert.ok(m.performer && !seen.has(m.performer));
    assert.notEqual(last, m.performer);
    assert.ok(
      turnOrder(m)
        .slice(1)
        .some((p) => p.id === m.performer),
    );
    seen.add(m.performer);
    last = m.performer;
    const citizens = alive.filter((p) => p.role !== 'impostor');
    const out = citizens.find((p) => !seen.has(p.id)) ?? citizens[0];
    s = choose(vote(s), out.id);
    s = next(loadSession({ getItem: () => JSON.stringify(s) }));
  }
  assert.ok(cycles >= 1);
  assert.equal(s.match!.reason, 'parity');
});

test('A group completes its Chaos rotation across rematches, including a pending starter', () => {
  let s = session(4, { mode: 'chaos', chaosChallenges: [2] });
  s.groups.push(group('Otro grupo'));
  const performers = new Set<string>();
  for (let round = 0; round < 4; round++) {
    s = start(s);
    const m = s.match!;
    if (round === 3) {
      const pending = m.players.find((p) => !performers.has(p.id))!;
      m.starter = pending.id;
    }
    for (let i = 0; i < 4; i++) s = next(s);
    assert.notEqual(s.match!.starter, s.match!.performer);
    assert.equal(s.match!.clockwise, m.clockwise);
    if (round === 3) assert.equal(s.match!.performer, m.starter);
    performers.add(s.match!.performer!);
    const spy = s.match!.players.find((p) => p.role === 'impostor')!;
    s = choose(vote(s), spy.id);
    assert.equal(s.match!.reason, 'caught');
  }
  assert.equal(performers.size, 4);
  assert.equal(s.groups[1].rotations, undefined);
});

test('Only active, distinct names are playable and renaming preserves points', () => {
  const s = session();
  const g = currentGroup(s);
  g.members[0].points = 123;
  g.members[0].name = '  Máti   Pérez ';
  g.members[1].name = 'mati Pérez';
  assert.ok(problem(g, s.rules));
  assert.equal(start(s).match, null);
  g.members[1].active = false;
  const started = start(s);
  assert.equal(started.match!.players.length, 3);
  assert.equal(started.match!.players[0].name, 'Máti Pérez');
  assert.equal(started.match!.players[0].points, 123);
  assert.equal(started.match!.players[0].id, g.members[0].id);
  assert.equal(start(session(2)).match, null);
  assert.equal(start(session(3, { mode: 'chaos' })).match, null);
  assert.deepEqual(Object.keys(modes), ['classic', 'chaos']);
});

test('The host can never start at parity or without a majority word among clue holders', () => {
  for (const mode of ['classic', 'chaos'] as const) {
    for (let n = hasUndercover(mode) ? 4 : 3; n < 24; n++) {
      const s = start(session(n, { mode, impostors: 100, undercover: 99, rounds: 2 }));
      const { impostors, undercover, rounds } = s.rules;
      assert.ok(impostors * 2 < n);
      assert.ok(n - impostors - undercover > undercover);
      assert.ok(rounds! >= impostors);
      assert.equal(undercover === 0, !hasUndercover(mode));
      assert.equal(s.match!.players.filter((p) => p.role === 'impostor').length, impostors);
      assert.equal(s.match!.players.filter((p) => p.role === 'undercover').length, undercover);
    }
  }
  assert.equal(balance({ ...defaults, impostors: 0 }, 4).impostors, 1);
});

test('Classic starts without challenges and Chaos never re-enables a disabled timer', () => {
  assert.equal(ready(4).match!.challenge, null);
  const s = ready(6, { mode: 'chaos', seconds: null });
  assert.notEqual(s.match!.challenge, null);
  assert.equal(s.match!.duration, null);
  const victim = s.match!.players.find((p) => p.role === 'citizen')!;
  const second = next(choose(vote(s), victim.id));
  assert.equal(second.match!.round, 2);
  assert.notEqual(second.match!.challenge, s.match!.challenge);
  assert.notEqual(second.match!.starter, victim.id);
  assert.equal(second.match!.duration, null);
});

test('Pause and resume respect the absolute deadline, including after serialization', () => {
  let s = advance(ready(4, { seconds: 60 }), { type: 'clock', now: 1000 });
  assert.equal(s.match!.deadline, 61000);
  s = advance(s, { type: 'clock', now: 2500 });
  assert.equal(s.match!.remaining, 58.5);
  s = advance(JSON.parse(JSON.stringify(s)), { type: 'clock', now: 6000 });
  assert.equal(s.match!.deadline, 64500);
  assert.equal(advance(s, { type: 'clock', now: 64501 }).match!.phase, 'vote');
});

test('No self votes, no voter history, no random elimination in a tie', () => {
  let s = vote(ready(4, { secret: true }));
  const [a, b, c] = s.match!.players;
  assert.equal(choose(s, a.id), s);
  for (const p of [b, a, b, a]) s = choose(s, p.id);
  assert.equal(s.match!.phase, 'tally');
  assert.deepEqual(s.match!.votes, { [b.id]: 2, [a.id]: 2 });
  assert.deepEqual(
    tally(s.match!).leaders.map((p) => p.id),
    [a.id, b.id],
  );
  assert.equal(choose(s, c.id), s);
  assert.equal(choose(s, a.id).match!.victim, a.id);
});

test('Several impostors win as soon as they equal the rest of the group', () => {
  const s = vote(ready(5, { impostors: 2 }));
  const result = choose(s, s.match!.players.find((p) => p.role === 'citizen')!.id);
  assert.equal(result.match!.reason, 'parity');
  assert.equal(
    currentGroup(result).members.reduce((sum, p) => sum + p.points, 0),
    300,
  );
});

test('Eliminating every impostor ends the game immediately in both modes', () => {
  for (const mode of ['classic', 'chaos'] as const) {
    let s = vote(ready(6, { mode, impostors: 2, rounds: 2 }));
    const [a, b] = s.match!.players.filter((p) => p.role === 'impostor');
    s = choose(s, a.id);
    assert.equal(s.match!.phase, 'out');
    s = vote(next(s));
    assert.equal(choose(s, a.id), s);
    s = choose(s, b.id);
    assert.equal(s.match!.victim, b.id);
    assert.equal(s.match!.reason, 'caught');
  }
});

test('Final round resolves once, before another debate', () => {
  let s = vote(ready(7, { mode: 'chaos', impostors: 2, rounds: 2 }));
  s = choose(s, s.match!.players.find((p) => p.role === 'citizen')!.id);
  s = vote(next(s));
  s = choose(s, living(s.match!).find((p) => p.role === 'impostor')!.id);
  assert.equal(s.match!.reason, 'limit');
  assert.equal(next(s), s);
});

test('Scoring is idempotent, limited to the active group, and persists through replay', () => {
  const s = vote(ready(4, { mode: 'chaos', themes: ['cordoba'], rounds: 3 }));
  s.groups.push(group('Otro grupo'));
  const winner = choose(s, s.match!.players.find((p) => p.role === 'impostor')!.id);
  assert.equal(winner.match!.reason, 'caught');
  assert.equal(choose(winner, winner.match!.victim!), winner);
  const base = s.match!.players[0];
  assert.equal(award({ ...base, role: 'undercover', dead: true }, 'caught').points, 100);
  assert.equal(award({ ...base, role: 'undercover', dead: false }, 'caught').points, 150);
  assert.equal(award({ ...base, role: 'citizen', dead: true }, 'caught').points, 100);
  assert.equal(award({ ...base, role: 'citizen', dead: false }, 'caught').points, 125);
  assert.equal(award({ ...base, role: 'impostor', dead: true }, 'caught').points, 0);
  assert.equal(award({ ...base, role: 'impostor', dead: true }, 'guess', base.id).points, 175);
  assert.equal(award({ ...base, role: 'impostor', dead: true }, 'guess', 'another').points, 100);
  const replay = start(winner);
  assert.deepEqual(replay.rules, s.rules);
  assert.notEqual(replay.match!.word, winner.match!.word);
  assert.equal(
    replay.match!.players.reduce((sum, p) => sum + p.points, 0),
    400,
  );
  assert.ok(replay.groups[1].members.every((p) => p.points === 0));
  const g = currentGroup(replay);
  const edited = updateGroup(replay, { ...g, members: g.members.map((p) => ({ ...p, active: false })) });
  assert.equal(active(currentGroup(edited)).length, 0);
});

test('An exhausted word pool starts a fresh cycle without erasing unrelated themes', () => {
  const s = session();
  s.used = { argentina: WORD_LISTS.argentina.map((w) => w.normal), cordoba: ['Otro'] };
  const fresh = start(s);
  assert.notEqual(fresh.match!.word, s.used.argentina.at(-1));
  assert.equal(fresh.used.argentina.length, 1);
  assert.ok([fresh.match!.word, fresh.match!.fake].includes(fresh.used.argentina[0]));
  assert.deepEqual(fresh.used.cordoba, ['Otro']);
});

test('Existing points are imported without adding absent players to the lineup', () => {
  const data = new Map([
    ['impostor_game_state', JSON.stringify({ players: [{ name: 'Lu' }, { name: 'Ana' }, { name: 'Max' }] })],
    ['impostor_scores', JSON.stringify({ Lu: 250, Pedro: 100 })],
    ['impostor_setup_useSecretVoting', 'false'],
    ['impostor_setup_selectedThemes', '["futbol"]'],
  ]);
  const store = { getItem: (key: string) => data.get(key) ?? null };
  const s = loadSession(store);
  assert.deepEqual(
    active(currentGroup(s)).map((p) => p.name),
    ['Lu', 'Ana', 'Max'],
  );
  assert.equal(currentGroup(s).members.find((p) => p.name === 'Pedro')!.points, 100);
  assert.equal(active(currentGroup(s))[0].points, 250);
  assert.deepEqual(s.rules.themes, ['futbol']);
  assert.equal(s.rules.secret, false);
  const playing = vote(next(next(next(start(s)))));
  data.set(sessionKey, JSON.stringify(playing));
  assert.deepEqual(loadSession(store), JSON.parse(JSON.stringify(playing)));
});

test('Themes and decks match, with short, unique cards even when mixing every theme', () => {
  assert.deepEqual(THEMES.map((theme) => theme.id).sort(), Object.keys(WORD_LISTS).sort());
  assert.ok(WORD_LISTS.argentina.length >= 100);
  assert.ok(WORD_LISTS.cordoba.length >= 100);
  const seen = new Set<string>();
  for (const theme of THEMES) {
    const deck = WORD_LISTS[theme.id];
    assert.ok(deck.length >= 40);
    for (const { normal, undercover } of deck) {
      for (const word of [normal, undercover]) {
        assert.ok(word.trim());
        assert.equal(word, word.trim().replace(/\s+/g, ' '));
        assert.ok(word.length <= 25, word);
        assert.ok(!seen.has(normalize(word)), theme.id + ' duplicate ' + word);
        seen.add(normalize(word));
      }
    }
  }
});

test('Mixed decks exhaust every pair once in either direction in Classic and Chaos', () => {
  for (const mode of ['classic', 'chaos'] as const) {
    const themes = THEMES.map((theme) => theme.id);
    let s = session(4, { themes, mode });
    const key = (id: string, a: string, b: string) => id + ':' + [a, b].sort().join('|');
    const remaining = new Set(
      themes.flatMap((id) => WORD_LISTS[id].map((pair) => key(id, pair.normal, pair.undercover))),
    );
    while (remaining.size) {
      s = start(s);
      const { theme, word, fake } = s.match!;
      assert.ok(remaining.delete(key(theme, word, fake)), theme + ' ' + word + ' / ' + fake);
    }
  }
});

test('Retiring themes preserves dealt cards and scores, with a playable next deal', () => {
  for (const theme of ['historia', 'religion']) {
    const old = ready(4, { themes: ['argentina'] });
    currentGroup(old).members[0].points = 250;
    Object.assign(old.match!, { theme, word: 'Antes', fake: 'Después' });
    old.rules.themes = [theme];
    const restored = loadSession({ getItem: () => JSON.stringify(old) });
    assert.deepEqual(restored.groups, old.groups);
    assert.deepEqual(restored.match, JSON.parse(JSON.stringify(old.match)));
    assert.ok(themeLabel(restored.match!.theme));
    assert.deepEqual(restored.rules.themes, defaults.themes);
    assert.equal(start(restored).match!.theme, 'argentina');
  }
});

test('Both save formats keep active themes when the selection includes retired ones', () => {
  const themes = ['religion', 'cordoba', 'historia', 'cordoba'];
  const old = session(4, { themes });
  const saved = loadSession({ getItem: () => JSON.stringify(old) });
  const legacy = loadSession({
    getItem: (key) => key === 'impostor_setup_selectedThemes' ? JSON.stringify(themes) : null,
  });
  for (const restored of [saved, legacy]) {
    assert.deepEqual(restored.rules.themes, ['cordoba']);
    assert.equal(advance(start(restored), { type: 'redraw' }).match!.theme, 'cordoba');
  }
});

test('Every seat can open in either direction regardless of roles, including the final three', () => {
  for (let n = 3; n <= 8; n++) {
    const m = ready(n).match!;
    for (let mask = 1; mask < 1 << n; mask++) {
      const players = m.players.map((p, i) => ({
        ...p,
        role: mask & (1 << i) ? ('impostor' as const) : ('citizen' as const),
      }));
      if (players.filter((p) => p.role === 'impostor').length * 2 >= n) continue;
      for (const clockwise of [true, false]) {
        const counts = Array(n).fill(0);
        for (let ticket = 0; ticket < n * 10; ticket++) {
          const draws = [clockwise ? 0.1 : 0.9, (ticket + 0.5) / (n * 10)];
          const start = drawStart(players, undefined, () => draws.shift()!);
          assert.equal(start.clockwise, clockwise);
          const order = turnOrder({ ...m, players, ...start });
          const index = players.findIndex((p) => p.id === order[0].id);
          counts[index]++;
          assert.equal(order[1], players[(index + (clockwise ? 1 : -1) + n) % n]);
        }
        assert.deepEqual(counts, Array(n).fill(10));
      }
    }
  }
});

test('The opening draw skips the last starter and eliminated players', () => {
  const { players } = ready(4).match!;
  players[1].dead = true;
  for (const [ticket, expected] of [[0, 2], [0.499, 2], [0.5, 3], [0.999, 3]]) {
    assert.equal(drawStart(players, players[0].id, () => ticket).starter, players[expected].id);
  }
});

test('Personal challenges wait for a spoken clue and skip eliminated players next round', () => {
  for (const mode of ['mime', 'sketch', 'sing'] as const) {
    const rules = { classicChallenges: [challenges.findIndex((c) => c.individual === mode)] };
    assert.equal(ready(3, rules).match!.players.length, 3);
    let s = ready(7, rules);
    for (let round = 1; round <= 4; round++) {
      const m = s.match!;
      assert.equal(m.round, round);
      const order = turnOrder(m);
      assert.equal(order.length, 8 - round);
      assert.equal(challenges[m.challenge!].individual, mode);
      assert.ok(order.slice(1).some((p) => p.id === m.performer));
      const out = order.find((p) => p.role === 'citizen')!;
      s = next(choose(vote(s), out.id));
      assert.ok(!turnOrder(s.match!).some((p) => p.id === out.id));
    }
  }
});

test('Changing an unfamiliar word resets the deal without changing players, scores or roles', () => {
  const s = next(start(session(5, { mode: 'chaos' })));
  const updated = advance(s, { type: 'redraw' });
  assert.equal(updated.match!.index, 0);
  assert.notEqual(updated.match!.word, s.match!.word);
  assert.notEqual(updated.match!.fake, s.match!.fake);
  assert.deepEqual(updated.match!.players, s.match!.players);
  assert.deepEqual(updated.groups, s.groups);
  const debate = ready();
  assert.equal(advance(debate, { type: 'redraw' }), debate);
});

test('Reload preserves an impostor opening the debate and restores missing performers', () => {
  const s = ready(4, { mode: 'chaos' });
  s.match!.starter = s.match!.players.find((p) => p.role === 'impostor')!.id;
  s.match!.challenge = 0;
  delete s.match!.performer;
  const restored = loadSession({ getItem: () => JSON.stringify(s) });
  assert.equal(turnOrder(restored.match!)[0].role, 'impostor');
  assert.equal(restored.match!.starter, s.match!.starter);
  assert.notEqual(restored.match!.performer, restored.match!.starter);
  assert.deepEqual(restored.groups, s.groups);
});

test('The new challenges rotate independently by mode without giving Classic undercover players', () => {
  const ids = ['question', 'rhyme', 'opposite'].map((id) => challenges.findIndex((c) => c.individual === id));
  assert.ok(ids.every((i) => i >= 0));
  let s = session(4, { classicChallenges: ids, chaosChallenges: ids });
  for (let round = 0; round < 3; round++) {
    for (const mode of ['classic', 'chaos'] as const) {
      s = deal({ ...s, rules: { ...s.rules, mode } });
      const m = s.match!;
      assert.equal(
        m.players.some((p) => p.role === 'undercover'),
        mode === 'chaos',
      );
      assert.ok(ids.includes(m.challenge!));
      const rotation = currentGroup(s).rotations![mode]!;
      assert.equal(new Set(rotation.players).size, round + 1);
      assert.equal(new Set(rotation.challenges).size, round + 1);
      s = choose(vote(s), m.players.find((p) => p.role === 'impostor')!.id);
      s = loadSession({ getItem: () => JSON.stringify(s) });
    }
  }
  s = deal({ ...s, rules: { ...s.rules, mode: 'classic', classicChallenges: [] } });
  assert.equal(s.match!.challenge, null);
  assert.equal(s.match!.performer, undefined);
  assert.deepEqual(s.rules.chaosChallenges, ids);
});

test('An old full selection includes the new challenges without overriding later choices', () => {
  const original = session(4, { mode: 'chaos', chaosChallenges: defaults.chaosChallenges.slice(0, 9) });
  const saved = JSON.stringify(original, (key, value) => (key === 'classicChallenges' ? undefined : value));
  const migrated = loadSession({ getItem: () => saved });
  assert.deepEqual(migrated.rules.chaosChallenges, defaults.chaosChallenges);
  assert.deepEqual(loadSession({ getItem: () => JSON.stringify(original) }).rules, original.rules);
});

test('Saved personal modes become Classic with the corresponding challenge, keeping Chaos history', () => {
  for (const mode of ['mime', 'sing', 'sketch']) {
    const old = session(4, { chaosChallenges: [0, 1] });
    const id = currentGroup(old).members[0].id;
    const saved = {
      ...old,
      rules: { ...old.rules, mode, classicChallenges: undefined },
      groups: [{ ...currentGroup(old), chaosTurns: [id], usedChallenges: [1] }],
    };
    const s = loadSession({ getItem: () => JSON.stringify(saved) });
    assert.equal(s.rules.mode, 'classic');
    assert.deepEqual(currentGroup(s).rotations!.chaos, { players: [id], challenges: [1] });
    assert.equal(challenges[deal(s).match!.challenge!].individual, mode);
    assert.equal(deal({ ...s, rules: { ...s.rules, mode: 'chaos' } }).match!.challenge, 0);
  }
});

test('A pending Hardcore elimination migrates to Chaos without awarding points twice', () => {
  const old = ready(5, { mode: 'chaos' });
  const spy = old.match!.players.find((p) => p.role === 'impostor')!;
  spy.dead = true;
  const saved = {
    ...old,
    rules: { ...old.rules, mode: 'hardcore' },
    match: { ...old.match, phase: 'bullet', victim: spy.id, challenge: null, performer: undefined },
  };
  const s = loadSession({ getItem: () => JSON.stringify(saved) });
  assert.equal(s.rules.mode, 'chaos');
  assert.equal(s.match!.reason, 'caught');
  assert.deepEqual(loadSession({ getItem: () => JSON.stringify(s) }).groups, s.groups);
});

test('Impostor odds depend on games since the last turn and never rule anyone out', () => {
  const p = member('Ana', 0);
  const weights = [0, 1, 5, 10, 50].map((n) => impostorWeight({ ...p, gamesSinceImpostor: n }, 10));
  assert.deepEqual(weights, [1, 4, 36, 121, 121]);
  assert.equal(impostorWeight(p, 10), 121);
});

test('Large groups rotate impostors, including across reloads and with newcomers', () => {
  const games = 600;
  for (const impostors of [1, 2, 3]) {
    let s = session(10, { impostors });
    s.groups[0].members.slice(0, 4).forEach((p) => Object.assign(p, { timesImpostor: 12 }));
    const counts = new Map<string, number>();
    let repeats = 0;
    let previous: string[] = [];
    for (let i = 0; i < games; i++) {
      s = start(JSON.parse(JSON.stringify(s)));
      const spies = s.match!.players.filter((p) => p.role === 'impostor').map((p) => p.id);
      assert.equal(spies.length, impostors);
      if (spies.some((id) => previous.includes(id))) repeats++;
      for (const id of spies) counts.set(id, (counts.get(id) || 0) + 1);
      for (const p of currentGroup(s).members) assert.equal(p.gamesSinceImpostor === 0, spies.includes(p.id));
      previous = spies;
    }
    const expected = (games * impostors) / 10;
    assert.equal(counts.size, 10);
    for (const count of counts.values()) assert.ok(Math.abs(count - expected) < expected * 0.35);
    assert.ok(repeats / games < 0.25);
  }
});

test('Paused members keep their place in the impostor rotation', () => {
  const s = session(5);
  Object.assign(s.groups[0].members[4], { active: false, gamesSinceImpostor: 3 });
  assert.equal(currentGroup(start(s)).members[4].gamesSinceImpostor, 3);
});
