import {
  active,
  afterElimination,
  balance,
  challenges,
  currentGroup,
  drawStart,
  turnOrder,
  defaults,
  group,
  member,
  normalize,
  type Group,
  type Rules,
  type Session,
} from './localGame.ts';
import { THEMES } from '../constants.ts';
import type { GameState, ScoreMap } from '../types';

export const sessionKey = 'impostor_local_v1';

function restoreRules(rules: Omit<Partial<Rules>, 'mode'> & { mode?: string | null }): Rules {
  const mode = rules.mode === 'chaos' || rules.mode === 'hardcore' ? 'chaos' : 'classic';
  const restored: Rules = { ...defaults, ...rules, mode };
  // Retired themes can stay on dealt cards, but can't be drawn on the next deal.
  const themes = [...new Set(restored.themes)].filter((id) => THEMES.some((theme) => theme.id === id));
  restored.themes = themes.length ? themes : defaults.themes;
  // A saved "all" selection from before Classic challenges contained the first nine IDs.
  if (
    !rules.classicChallenges &&
    defaults.chaosChallenges.slice(0, 9).every((id) => restored.chaosChallenges.includes(id))
  ) {
    restored.chaosChallenges = defaults.chaosChallenges;
  }
  if (rules.mode === 'mime' || rules.mode === 'sketch' || rules.mode === 'sing') {
    restored.classicChallenges = [challenges.findIndex((c) => c.individual === rules.mode)];
  }
  return restored;
}

function restoreRotation(g: Group & { chaosTurns?: string[]; usedChallenges?: number[] }) {
  if (!g.chaosTurns && !g.usedChallenges) return;
  g.rotations ??= {};
  g.rotations.chaos ??= { players: g.chaosTurns ?? [], challenges: g.usedChallenges ?? [] };
  delete g.chaosTurns;
  delete g.usedChallenges;
}

export function loadSession(storage?: Pick<Storage, 'getItem'>): Session {
  const g = group('Mi grupo');
  const initial: Session = { groups: [g], current: g.id, rules: defaults, used: {}, match: null };
  try {
    const store = storage ?? localStorage;
    const saved = store.getItem(sessionKey);
    if (saved) {
      const session: Session = JSON.parse(saved);
      if (session.groups?.some((item) => item.id === session.current) && session.rules?.themes?.length) {
        session.rules = restoreRules(session.rules);
        session.groups.forEach(restoreRotation);
        const match = session.match;
        // A pending elimination from the retired mode now follows the normal win conditions.
        if (match && String(match.phase) === 'bullet') return afterElimination(session, match);
        if (match && ['ready', 'deal', 'debate'].includes(match.phase)) {
          // A saved game from the previous release may have picked an impostor to start.
          if (turnOrder(match)[0]?.role === 'impostor') Object.assign(match, drawStart(match.players));
          if (match.challenge !== null && !match.performer) {
            match.performer =
              challenges[match.challenge]?.individual === 'confession'
                ? match.starter
                : turnOrder(match)[1].id;
          }
        }
        if (match?.challenge != null) {
          const group = currentGroup(session);
          group.rotations ??= {};
          group.rotations[session.rules.mode] ??= {
            players: match.performer ? [match.performer] : [],
            challenges: [match.challenge],
          };
        }
        return session;
      }
    }
    // Import the last lineup separately from old rankings. Never resume an ambiguous old elimination.
    const old: GameState = JSON.parse(store.getItem('impostor_game_state') || 'null');
    const scores: ScoreMap = JSON.parse(store.getItem('impostor_scores') || '{}');
    const history: ScoreMap = JSON.parse(store.getItem('impostor_history') || '{}');
    const lineup = old?.players?.map((p) => p.name) || [];
    if (lineup.length || Object.keys(scores).length) {
      g.members = Array.from(new Set([...lineup, ...Object.keys(scores)])).map((name, i) => ({
        ...member(name, i),
        active: lineup.includes(name),
        points: Number(scores[name]) || 0,
        timesImpostor: Number(history[name]) || 0,
      }));
      if (!lineup.length) {
        const reserved = new Set(g.members.map((m) => normalize(m.name)));
        for (let i = 1; active(g).length < 4; i++) {
          if (!reserved.has('jugador ' + i)) g.members.push(member('Jugador ' + i, g.members.length));
        }
      }
    }
    const setting = (key: string) => store.getItem('impostor_setup_' + key);
    const mode = setting('useGameModes') === 'false' ? 'classic' : setting('gameMode');
    const themes = JSON.parse(setting('selectedThemes') || '[]');
    const rounds = Number(setting('roundLimit'));
    initial.rules = balance(
      {
        ...restoreRules({ mode, themes }),
        secret: setting('useSecretVoting') === 'true',
        rounds: [2, 3].includes(rounds) ? rounds : null,
        impostors: parseInt(setting('impostorCount') || '1') || 1,
      },
      active(g).length,
    );
    initial.used = JSON.parse(store.getItem('impostor_used_words_v2') || '{}') || {};
  } catch {
    /* A damaged legacy entry should not prevent a fresh game. */
  }
  return initial;
}
