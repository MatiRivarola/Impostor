import type { GameMode, Role } from '../types.ts';
import { MIN_PLAYERS, THEMES, WORD_LISTS } from '../constants.ts';

export interface Member {
  id: string;
  name: string;
  avatar: number;
  active: boolean;
  points: number;
  timesImpostor: number;
}
export interface Group {
  id: string;
  name: string;
  members: Member[];
  rotations?: Partial<Record<GameMode, { players: string[]; challenges: number[] }>>;
}
export interface Rules {
  mode: GameMode;
  impostors: number;
  undercover: number;
  themes: string[];
  classicChallenges: number[];
  chaosChallenges: number[];
  rounds: number | null;
  seconds: number | null;
  secret: boolean;
}
export const modes = {
  classic: {
    name: 'Clásico',
    description: 'Todos reciben la misma palabra, salvo los impostores. Los desafíos son opcionales.',
  },
  chaos: {
    name: 'Caos',
    description: 'Hay encubiertos con otra palabra. En cada ronda, alguien distinto recibe un desafío.',
  },
};
export const hasUndercover = (mode: GameMode) => mode === 'chaos';
// Indices are stored in saved matches. Append new challenges at the end.
export const challenges = [
  {
    name: 'Mímica',
    individual: 'mime',
    action: 'hacer mímica',
    rule: 'Solo con gestos, sin hablar ni hacer sonidos.',
  },
  {
    name: 'Una palabra',
    individual: 'word',
    action: 'decir una palabra',
    rule: 'Usá una sola palabra para tu pista. El resto habla como siempre.',
  },
  {
    name: 'Confesionario',
    individual: 'confession',
    action: 'dar tres pistas',
    rule: 'Dalas seguidas antes de pasar el turno.',
  },
  {
    name: 'Relámpago',
    individual: 'flash',
    timer: 'half',
    action: 'dar una pista al instante',
    rule: 'Respondé apenas llegue tu turno. El grupo tiene la mitad del tiempo para debatir.',
  },
  {
    name: 'Sin reloj',
    individual: 'untimed',
    timer: 'off',
    action: 'cerrar el debate',
    rule: 'No hay reloj. Cuando el grupo esté de acuerdo, avisá que es hora de votar.',
  },
  {
    name: 'Dibujo',
    individual: 'sketch',
    action: 'dibujar',
    rule: 'Dibujá tu pista en el celu, sin letras ni números.',
  },
  {
    name: 'Vendedor',
    individual: 'ad',
    action: 'vender la idea',
    rule: 'Hacé una publicidad sin nombrar la palabra.',
  },
  {
    name: 'Sonidos',
    individual: 'sound',
    action: 'hacer un sonido',
    rule: 'Imitá un sonido relacionado, sin hablar.',
  },
  {
    name: 'Canto',
    individual: 'sing',
    action: 'cantar',
    rule: 'Cantá tu pista con la melodía que quieras, sin decir la palabra.',
  },
  {
    name: 'Pregunta',
    individual: 'question',
    action: 'hacer una pregunta',
    rule: 'Formulá tu pista como una pregunta. Nadie tiene que contestarla.',
  },
  {
    name: 'Rima',
    individual: 'rhyme',
    action: 'inventar una rima',
    rule: 'Armá dos versos cortitos que rimen y escondé tu pista entre ellos.',
  },
  {
    name: 'Pista al revés',
    individual: 'opposite',
    action: 'decir lo contrario',
    rule: 'Pensá en una característica de la palabra y describí lo opuesto.',
  },
];
export const defaults: Rules = {
  mode: 'classic',
  impostors: 1,
  undercover: 0,
  themes: ['argentina'],
  classicChallenges: [],
  chaosChallenges: challenges.map((_, i) => i),
  rounds: null,
  seconds: null,
  secret: false,
};

export function availableChallenges(r: Rules) {
  return defaults.chaosChallenges.filter((i) => r.seconds !== null || !challenges[i].timer);
}

export function selectedChallenges(r: Rules) {
  const selection = r.mode === 'classic' ? r.classicChallenges : r.chaosChallenges;
  return availableChallenges(r).filter((i) => selection.includes(i));
}

type Phase = 'deal' | 'ready' | 'debate' | 'vote' | 'tally' | 'out' | 'result';
type WinReason = 'caught' | 'parity' | 'limit' | 'guess';
export interface Match {
  id: string;
  players: (Member & { role: Role; dead: boolean })[];
  word: string;
  fake: string;
  theme: string;
  phase: Phase;
  index: number;
  round: number;
  starter: string;
  clockwise: boolean;
  challenge: number | null;
  performer?: string;
  duration: number | null;
  deadline: number | null;
  remaining: number | null;
  votes: Record<string, number>;
  victim?: string;
  reason?: WinReason;
}
export interface Session {
  groups: Group[];
  current: string;
  rules: Rules;
  used: Record<string, string[]>;
  match: Match | null;
}

export const uid = () => Math.random().toString(36).slice(2);
export const member = (name: string, avatar: number): Member => ({
  id: uid(),
  name,
  avatar,
  active: true,
  points: 0,
  timesImpostor: 0,
});
export const group = (name: string): Group => ({
  id: uid(),
  name,
  members: Array.from({ length: 4 }, (_, i) => member('Jugador ' + (i + 1), i)),
});
export const clean = (value: string) => value.trim().replace(/\s+/g, ' ');
export const normalize = (value: string) =>
  clean(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0301\u0308]/g, '');
export const currentGroup = (s: Session) => s.groups.find((g) => g.id === s.current)!;
export const active = (g: Group) => g.members.filter((m) => m.active);
export const maxSpies = (n: number) => Math.max(1, Math.floor((n - 1) / 2));
export const maxHidden = (n: number, spies: number) => Math.max(1, Math.floor((n - spies - 1) / 2));

export function balance(rules: Rules, n: number): Rules {
  const impostors = Math.min(Math.max(1, rules.impostors), maxSpies(n));
  const undercover = !hasUndercover(rules.mode)
    ? 0
    : Math.min(maxHidden(n, impostors), Math.max(1, rules.undercover));
  return {
    ...rules,
    impostors,
    undercover,
    rounds: rules.rounds === null ? null : Math.max(impostors, rules.rounds),
  };
}
export function updateGroup(s: Session, g: Group): Session {
  return {
    ...s,
    groups: s.groups.map((item) => (item.id === g.id ? g : item)),
    rules: balance(s.rules, active(g).length),
  };
}
export function problem(g: Group, r: Rules) {
  const players = active(g);
  if (players.length < MIN_PLAYERS) return 'Necesitás al menos 3 jugadores.';
  if (players.length < 4 && hasUndercover(r.mode))
    return modes[r.mode].name + ' necesita 4 jugadores. Sumá uno o elegí Clásico.';
  if (players.some((m) => !clean(m.name))) return 'Completá los nombres para jugar.';
  if (new Set(players.map((m) => normalize(m.name))).size < players.length)
    return 'Hay nombres repetidos en el grupo.';
  const paused = g.members.find(
    (other) =>
      !other.active && other.points > 0 && players.some((m) => normalize(m.name) === normalize(other.name)),
  );
  if (paused) return paused.name + ' ya tiene puntos. Recuperalo desde el grupo o usá otro nombre.';
  if (!r.themes.some((id) => THEMES.some((t) => t.id === id))) return 'Elegí una temática.';
  if ((r.mode === 'chaos' || r.classicChallenges.length) && !selectedChallenges(r).length)
    return 'Elegí al menos un desafío disponible para el tiempo de debate.';
}

function dealWords(s: Session) {
  const pool = s.rules.themes.flatMap((id) => WORD_LISTS[id].map((pair) => ({ id, ...pair })));
  const used = { ...s.used };
  let choices = pool.filter((item) => !used[item.id]?.includes(item.normal));
  if (!choices.length) {
    choices = pool.filter((item) => used[item.id]?.at(-1) !== item.normal);
    if (!choices.length) choices = pool;
    for (const id of s.rules.themes) used[id] = [];
  }
  // Avoid repeating a clue shared by two themes on a rematch.
  const previous = [s.match?.word, s.match?.fake];
  const fresh = choices.filter(
    (pair) => !previous.includes(pair.normal) && !previous.includes(pair.undercover),
  );
  const pair = randomItem(fresh.length ? fresh : choices);
  const pick = Math.random() < 0.5 ? pair : { id: pair.id, normal: pair.undercover, undercover: pair.normal };
  used[pair.id] = [...(used[pair.id] || []), pair.normal];
  return { pick, used };
}
export const living = (m: Match) => m.players.filter((p) => !p.dead);
function randomItem<T>(items: T[], random = Math.random): T {
  return items[Math.floor(random() * items.length)];
}

// Names are seated in list order, each person to the right of the previous one.
export function turnOrder(m: Match) {
  const seated = living(m);
  if (!m.clockwise) seated.reverse();
  const first = seated.findIndex((p) => p.id === m.starter);
  return [...seated.slice(first), ...seated.slice(0, first)];
}

export function drawStart(players: Match['players'], previous?: string, random = Math.random) {
  const clockwise = random() < 0.5;
  const seated = players.filter((p) => !p.dead);
  if (!clockwise) seated.reverse();
  // Draw the bucket first so a larger table doesn't change the 20/80 split.
  // Before parity, every circle has both a pair of non-spies and a non-spy next to a spy.
  const second = random() < 0.2;
  const eligible = seated.filter(
    (p, i) => p.role !== 'impostor' && (seated[(i + 1) % seated.length].role === 'impostor') === second,
  );
  const rotated = eligible.filter((p) => p.id !== previous);
  const starter = randomItem(rotated.length ? rotated : eligible, random).id;
  return { starter, clockwise };
}

export function start(s: Session): Session {
  const g = currentGroup(s);
  const players: Match['players'] = active(g).map((p) => ({
    ...p,
    name: clean(p.name),
    role: 'citizen',
    dead: false,
  }));
  const rules = balance(s.rules, players.length);
  if (problem(g, rules)) return s;
  const pool = [...players];
  // Weighted draws without replacement keep experienced players eligible.
  for (let i = 0; i < rules.impostors + rules.undercover; i++) {
    const spy = i < rules.impostors;
    const weights = pool.map((p) => (spy ? 1 / (p.timesImpostor + 1) : 1));
    let ticket = Math.random() * weights.reduce((a, b) => a + b, 0);
    const index = weights.findIndex((w) => (ticket -= w) <= 0);
    pool.splice(index, 1)[0].role = spy ? 'impostor' : 'undercover';
  }
  const { pick, used } = dealWords(s);
  const match: Match = {
    id: uid(),
    players,
    word: pick.normal,
    fake: pick.undercover,
    theme: pick.id,
    phase: 'deal',
    index: 0,
    round: 1,
    ...drawStart(players, s.match?.starter),
    challenge: null,
    duration: null,
    deadline: null,
    remaining: null,
    votes: {},
  };
  const members = g.members.map((p) =>
    players.some((a) => a.id === p.id && a.role === 'impostor')
      ? { ...p, timesImpostor: p.timesImpostor + 1 }
      : p,
  );
  return updateGroup({ ...s, match, used, rules }, { ...g, members });
}

function prepare(s: Session, m: Match): Session {
  const r = s.rules;
  let challenge: number | null = null;
  let performer: string | undefined;
  let { starter, clockwise } = m;
  let groups = s.groups;
  const options = selectedChallenges(r);
  if (options.length) {
    // Keep both rotations across rematches. Only enabled challenges count toward this cycle.
    const g = currentGroup(s);
    const rotation = g.rotations?.[r.mode];
    const used = rotation?.challenges ?? [];
    const unseen = options.filter((id) => !used.includes(id));
    const freshCycle = !unseen.length;
    const choices = freshCycle && options.length > 1 ? options.filter((id) => id !== used.at(-1)) : options;
    challenge = randomItem(freshCycle ? choices : unseen);
    const usedChallenges = freshCycle ? [challenge] : [...used, challenge];

    const history = rotation?.players ?? [];
    const alive = living(m);
    const pending = alive.filter((p) => !history.includes(p.id));
    const pool = pending.length ? pending : alive.filter((p) => p.id !== history.at(-1));
    const later = pool.filter((p) => p.id !== starter);
    performer = randomItem(later.length ? later : pool).id;
    // If only the starter is waiting, walk back from the next non-spy.
    // This keeps a spoken clue first and preserves whether a spy was drawn second.
    if (performer === starter) {
      starter = turnOrder(m)
        .slice(1)
        .find((p) => p.role !== 'impostor')!.id;
      clockwise = !clockwise;
    }
    const players = pending.length ? [...history, performer] : [performer];
    const rotations = { ...g.rotations, [r.mode]: { players, challenges: usedChallenges } };
    groups = groups.map((item) => (item.id === g.id ? { ...g, rotations } : item));
  }
  const timer = challenge === null ? undefined : challenges[challenge].timer;
  const duration = timer === 'off' ? null : timer === 'half' ? r.seconds! / 2 : r.seconds;
  const match: Match = {
    ...m,
    starter,
    clockwise,
    phase: 'ready',
    index: 0,
    challenge,
    performer,
    duration,
    remaining: duration,
    deadline: null,
    votes: {},
    victim: undefined,
  };
  return { ...s, groups, match };
}

export function tally(m: Match) {
  const rows = living(m)
    .map((p) => ({ ...p, count: m.votes[p.id] || 0 }))
    .sort((a, b) => b.count - a.count);
  return { rows, leaders: rows.filter((p) => p.count === rows[0].count) };
}
export function award(player: Match['players'][number], reason: WinReason, victim?: string) {
  const won = (reason === 'caught') === (player.role !== 'impostor');
  if (!won) return { points: 0, detail: 'Sin puntos' };
  if (reason === 'guess' && player.id === victim)
    return { points: 175, detail: '100 victoria + 75 última bala' };
  if (player.dead) return { points: 100, detail: '100 victoria de equipo' };
  if (player.role === 'citizen') return { points: 125, detail: '100 victoria + 25 por seguir en juego' };
  return { points: 150, detail: '100 victoria + 50 por seguir en juego' };
}
function finish(s: Session, m: Match, reason: WinReason): Session {
  const g = currentGroup(s);
  const members = g.members.map((p) => {
    const player = m.players.find((a) => a.id === p.id);
    return player ? { ...p, points: p.points + award(player, reason, m.victim).points } : p;
  });
  return updateGroup({ ...s, match: { ...m, phase: 'result', reason } }, { ...g, members });
}
export function afterElimination(s: Session, m: Match): Session {
  const alive = living(m);
  const spies = alive.filter((p) => p.role === 'impostor').length;
  if (!spies) return finish(s, m, 'caught');
  if (spies * 2 >= alive.length) return finish(s, m, 'parity');
  if (s.rules.rounds !== null && m.round >= s.rules.rounds) return finish(s, m, 'limit');
  return { ...s, match: { ...m, phase: 'out' } };
}
export type Action =
  { type: 'next' | 'vote' | 'redraw' } | { type: 'clock'; now: number } | { type: 'choose'; id: string };

export function advance(s: Session, action: Action): Session {
  const m = s.match;
  if (!m || m.phase === 'result') return s;
  const patch = (fields: Partial<Match>) => ({ ...s, match: { ...m, ...fields } });
  const alive = living(m);
  switch (action.type) {
    case 'redraw': {
      if (m.phase !== 'deal') break;
      const { pick, used } = dealWords(s);
      return {
        ...s,
        used,
        match: { ...m, id: uid(), index: 0, word: pick.normal, fake: pick.undercover, theme: pick.id },
      };
    }
    case 'next':
      if (m.phase === 'deal')
        return m.index + 1 < m.players.length ? patch({ index: m.index + 1 }) : prepare(s, m);
      if (m.phase === 'out') {
        return prepare(s, { ...m, round: m.round + 1, ...drawStart(m.players, m.starter) });
      }
      break;
    case 'clock':
      if (m.phase !== 'ready' && m.phase !== 'debate') break;
      if (m.deadline !== null) {
        if (action.now >= m.deadline) return patch({ phase: 'vote', deadline: null });
        return patch({ deadline: null, remaining: (m.deadline - action.now) / 1000 });
      }
      return patch({
        phase: 'debate',
        deadline: m.remaining === null ? null : action.now + m.remaining * 1000,
      });
    case 'vote':
      if (m.phase === 'debate') return patch({ phase: 'vote', deadline: null });
      break;
    case 'choose': {
      const target = alive.find((p) => p.id === action.id);
      if (!target) break;
      if (m.phase === 'vote' && s.rules.secret) {
        if (alive[m.index]?.id === target.id) break;
        const votes = { ...m.votes, [target.id]: (m.votes[target.id] || 0) + 1 };
        const index = m.index + 1;
        return patch({ votes, index, phase: index === alive.length ? 'tally' : 'vote' });
      }
      if (m.phase === 'tally') {
        if (!tally(m).leaders.some((p) => p.id === target.id)) break;
      } else if (m.phase !== 'vote') break;
      const players = m.players.map((p) => (p.id === target.id ? { ...p, dead: true } : p));
      const result = { ...m, players, victim: target.id, votes: {}, index: 0 };
      return afterElimination(s, result);
    }
  }
  return s;
}
