import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Eye,
  LockKeyhole,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Vote,
} from 'lucide-react';
import { themeLabel } from '../constants';
import {
  advance,
  currentGroup,
  living,
  modes,
  award,
  tally,
  type Action,
  type Match,
  type Session,
} from '../services/localGame';
import { PrivateCard, RoundPath, Recall, Sketchpad } from './RoundTools';
import { Modal } from './Controls';
import { Face, ModeArt } from './Art';
import type { useSound } from '../hooks/useSound';

type Sound = ReturnType<typeof useSound>['playSound'];
type Props = {
  session: Session;
  save: (s: Session) => void;
  replay: () => void;
  setup: () => void;
  playSound: Sound;
};
const roles = { citizen: 'Ciudadano', undercover: 'Encubierto', impostor: 'Impostor' };

function Debate({ m, act, sound }: { m: Match; act: (a: Action) => void; sound: Sound }) {
  const [tool, setTool] = useState<{ kind: 'recall' | 'draw'; resume: boolean } | null>(null);
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil(m.deadline === null ? m.remaining! : (m.deadline - now) / 1000));
  useEffect(() => {
    if (m.deadline === null) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [m.deadline]);
  useEffect(() => {
    if (m.deadline === null) return;
    if (seconds === 0) {
      sound('timer_end');
      act({ type: 'vote' });
    } else if (seconds <= 5) sound('timer_tick');
  }, [seconds, m.deadline]);
  const clock = () => {
    const time = Date.now();
    setNow(time);
    act({ type: 'clock', now: time });
  };
  const openTool = (kind: 'recall' | 'draw') => {
    const resume = m.deadline !== null;
    if (resume) clock();
    setTool({ kind, resume });
  };
  const closeTool = () => {
    if (tool?.resume && m.deadline === null) clock();
    setTool(null);
  };
  const free = m.duration === null;
  return (
    <>
      <RoundPath m={m} draw={() => openTool('draw')} />
      <div className="timer-controls">
        <div
          className={'clock' + (!free && seconds <= 10 ? ' urgent' : '')}
          style={{ '--progress': free ? '100%' : (seconds / m.duration!) * 100 + '%' } as React.CSSProperties}
        >
          <span>{free ? '∞' : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')}</span>
          <small>{free ? 'Sin reloj' : m.deadline === null ? 'En pausa' : 'Debate'}</small>
        </div>
        {!free && (
          <button className="secondary" onClick={clock}>
            {m.deadline === null ? (
              <>
                <Play />
                Reanudar
              </>
            ) : (
              <>
                <Pause />
                Pausar
              </>
            )}
          </button>
        )}
      </div>
      <button className="secondary recall" onClick={() => openTool('recall')}>
        <Eye size={20} />
        Consultar carta
      </button>
      {tool?.kind === 'recall' && <Recall m={m} close={closeTool} />}
      {tool?.kind === 'draw' && <Sketchpad close={closeTool} />}
      <button className="primary" onClick={() => act({ type: 'vote' })}>
        <Vote />
        Ir a votar
      </button>
    </>
  );
}

function Ballot({ m, secret, act }: { m: Match; secret: boolean; act: (a: Action) => void }) {
  const [selected, select] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const hide = () => {
      if (secret && m.phase === 'vote') {
        setOpen(false);
        select('');
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [secret, m.phase]);
  const alive = living(m);
  const voter = alive[m.index];
  const counting = m.phase === 'tally';
  const { rows, leaders } = tally(m);
  const tied = counting && leaders.length > 1;
  const privateVote = secret && !counting;
  if (privateVote && !open)
    return (
      <>
        <span className="tag">
          Voto secreto · {m.index + 1} de {alive.length}
        </span>
        <Face number={voter.avatar} />
        <p>Pasale el celu a</p>
        <h2>{voter.name}</h2>
        <button className="primary" onClick={() => setOpen(true)}>
          <LockKeyhole />
          Votar en secreto
        </button>
      </>
    );
  const id = counting && !tied ? leaders[0].id : selected;
  const candidates = counting ? rows : alive.filter((p) => !privateVote || p.id !== voter.id);
  return (
    <>
      <span className="tag">{privateVote ? voter.name : counting ? 'Recuento' : 'Voto público'}</span>
      <h2>
        {tied
          ? '¡Empate!'
          : counting
            ? 'Así votaron'
            : privateVote
              ? '¿De quién sospechás?'
              : '¿A quién mandan al frente?'}
      </h2>
      {!secret && <p>A la cuenta de tres, señalen a la vez. Marquen a quien recibió más votos.</p>}
      {tied && <p>A la cuenta de tres, señalen a la vez entre los más votados.</p>}
      {candidates.map((p) => (
        <button
          className="line"
          key={p.id}
          aria-pressed={p.id === id}
          disabled={counting && (!tied || !leaders.some((a) => a.id === p.id))}
          onClick={() => select(p.id)}
        >
          <Face number={p.avatar} />
          <strong>{p.name}</strong>
          {counting && <b>{m.votes[p.id] === 1 ? '1 voto' : (m.votes[p.id] || 0) + ' votos'}</b>}
          {id === p.id && <Check size={19} />}
        </button>
      ))}
      <button className="primary" disabled={!id} onClick={() => act({ type: 'choose', id })}>
        {privateVote ? 'Confirmar voto' : counting && !tied ? 'Revelar rol' : 'Confirmar eliminación'}
        <ArrowRight />
      </button>
    </>
  );
}

export function EliminationReveal({ m, playSound, done }: { m: Match; playSound: Sound; done: () => void }) {
  const victim = m.players.find((p) => p.id === m.victim)!;
  const [stage, setStage] = useState<'name' | 'pause' | 'role'>('name');
  const spy = victim.role === 'impostor';
  useEffect(() => {
    const pause = window.setTimeout(() => setStage('pause'), 700);
    const role = window.setTimeout(() => {
      setStage('role');
      playSound(spy ? 'elimination_success' : 'elimination_danger');
    }, 1400);
    const end = window.setTimeout(() => {
      if (m.phase === 'result') playSound(m.reason === 'caught' ? 'victory' : 'defeat');
      done();
    }, 2450);
    return () => {
      clearTimeout(pause);
      clearTimeout(role);
      clearTimeout(end);
    };
  }, [m.phase, m.reason, spy, playSound, done]);
  return (
    <main className="game enter">
      <section className="panel stage verdict" role="status" aria-atomic="true">
        <span className="tag">La mesa decidió eliminar a</span>
        <Face number={victim.avatar} />
        <h2>{victim.name}</h2>
        <div className="verdict-role">
          {stage === 'name' ? (
            <span aria-hidden="true">•••</span>
          ) : stage === 'pause' ? (
            <span className="enter">Era…</span>
          ) : (
            <strong className={spy ? 'pink' : 'lime'}>¡{roles[victim.role]}!</strong>
          )}
        </div>
      </section>
    </main>
  );
}

function Result({
  m,
  session,
  replay,
  setup,
}: {
  m: Match;
  session: Session;
  replay: () => void;
  setup: () => void;
}) {
  const win = m.reason === 'caught';
  const victim = m.players.find((p) => p.id === m.victim)!;
  const solo = m.players.filter((p) => p.role === 'impostor').length === 1;
  const reasons = {
    caught: solo ? '¡Lo pescaron!' : '¡Los pescaron a todos!',
    parity: '¡Le erraron feo! Los impostores igualaron al resto de la mesa.',
    limit: 'Se acabaron las rondas y todavía quedan impostores en juego.',
    guess: victim.name + ' adivinó la palabra en la última bala.',
  };
  return (
    <>
      <div className="result-art">
        <ModeArt mode={win ? 'classic' : 'impostor'} />
      </div>
      <h2>
        {win
          ? '¡Ganaron los ciudadanos!'
          : solo
            ? '¡Ganó el impostor!'
            : '¡Ganaron los impostores!'}
      </h2>
      <p>
        {m.reason !== 'guess' && (
          <>
            Salió {victim.name} ({roles[victim.role].toLowerCase()}).{' '}
          </>
        )}
        {reasons[m.reason!]}
      </p>
      <div className="words">
        <div>
          <small>Palabra secreta</small>
          <strong>{m.word}</strong>
        </div>
        {m.players.some((p) => p.role === 'undercover') && (
          <div>
            <small>Encubiertos</small>
            <strong>{m.fake}</strong>
          </div>
        )}
      </div>
      <button className="primary" onClick={replay}>
        <RotateCcw />
        Revancha
      </button>
      <div className="summary">
        <small>Jugador y rol</small>
        <small>Partida / Total</small>
      </div>
      {m.players.map((p) => {
        const total = currentGroup(session).members.find((member) => member.id === p.id)!.points;
        const delta = total - p.points;
        const breakdown = award(p, m.reason!, m.victim);
        return (
          <div key={p.id} className="line">
            <Face number={p.avatar} />
            <strong>
              {p.name}
              <small>
                {roles[p.role]}
                {p.dead ? ' · Fuera' : ''}
              </small>
              {delta > 0 && breakdown.points === delta && (
                <small className="breakdown">{breakdown.detail}</small>
              )}
            </strong>
            <b className={delta ? 'lime' : ''}>+{delta}</b>
            <b>{total}</b>
          </div>
        );
      })}
      <button className="secondary" onClick={setup}>
        Volver a configurar
      </button>
    </>
  );
}

export function LocalMatch({ session: s, save, replay, setup, playSound }: Props) {
  const m = s.match!;
  const [show, reveal] = useState(false);
  const [redraw, confirmRedraw] = useState(false);
  useEffect(() => {
    const hide = () => reveal(false);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('blur', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('blur', hide);
    };
  }, []);
  const p = m.players[m.index];
  const victim = m.players.find((a) => a.id === m.victim);

  const act = (a: Action) => {
    const next = advance(s, a);
    if (next === s) return;
    const phase = next.match!.phase;
    if (a.type === 'choose' && (phase === 'vote' || phase === 'tally')) playSound('vote_confirm');
    else if (phase === 'ready' && next.match!.challenge !== null) playSound('round_event');
    save(next);
  };
  return (
    <main className="game enter">
      <div className="summary">
        <strong>{modes[s.rules.mode].name}</strong>
        <strong>
          {m.phase === 'deal'
            ? 'Reparto'
            : `Ronda ${m.round}${s.rules.rounds ? ' de ' + s.rules.rounds : ''}`}
        </strong>
      </div>
      <section className="panel stage">
        {m.phase === 'deal' && (
          <>
            <span className="tag">
              Jugador {m.index + 1} de {m.players.length}
            </span>
            <div className="progress">
              <div style={{ width: ((m.index + 1) / m.players.length) * 100 + '%' }} />
            </div>
            {!show ? (
              <div className="card enter">
                <Face number={p.avatar} />
                <p>Pasale el celu a</p>
                <h2>{p.name}</h2>
                <p>Que nadie más mire la pantalla.</p>
                <button
                  className="primary"
                  onClick={() => {
                    playSound('card_flip');
                    reveal(true);
                  }}
                >
                  <Eye />
                  Ver mi carta
                </button>
              </div>
            ) : (
              <>
                <PrivateCard m={m} player={p} hide={() => act({ type: 'next' })} label="Ocultar y seguir" />
                <button
                  className="text"
                  onClick={() => {
                    reveal(false);
                    confirmRedraw(true);
                  }}
                >
                  Cambiar palabra
                </button>
              </>
            )}
          </>
        )}
        {redraw && (
          <Modal title="¿Cambiar palabra?" close={() => confirmRedraw(false)}>
            <p>
              Si alguien no conoce la palabra, se elige otro par. Todos vuelven a mirar su carta. Los roles y
              los puntos se mantienen.
            </p>
            <button className="primary" onClick={() => act({ type: 'redraw' })}>
              Cambiar y repartir
            </button>
            <button className="secondary" onClick={() => confirmRedraw(false)}>
              Cancelar
            </button>
          </Modal>
        )}
        {(m.phase === 'ready' || m.phase === 'debate') && (
          <>
            <span className="tag">{themeLabel(m.theme)}</span>
            {m.phase === 'ready' ? (
              <>
                <RoundPath m={m} />
                <button className="primary" onClick={() => act({ type: 'clock', now: Date.now() })}>
                  <Timer />
                  Empezar debate
                </button>
              </>
            ) : (
              <Debate m={m} act={act} sound={playSound} />
            )}
          </>
        )}
        {(m.phase === 'vote' || m.phase === 'tally') && <Ballot m={m} secret={s.rules.secret} act={act} />}
        {m.phase === 'out' && (
          <>
            <Face number={victim!.avatar} />
            <span className="tag">{victim!.role === 'impostor' ? '¡Lo pescaron!' : '¡Le erraron feo!'}</span>
            <h2>
              {victim!.name} era {roles[victim!.role].toLowerCase()}
            </h2>
            <p>
              Siguen jugando {living(m).length} personas. Impostores en juego:{' '}
              {living(m).filter((a) => a.role === 'impostor').length}.
            </p>
            <button className="primary" onClick={() => act({ type: 'next' })}>
              Siguiente ronda
              <ChevronRight />
            </button>
          </>
        )}
        {m.phase === 'result' && <Result m={m} session={s} replay={replay} setup={setup} />}
      </section>
    </main>
  );
}
