import React, { useEffect, useRef, useState } from 'react';
import { ArrowBigLeft, ArrowBigRight, Eye, EyeOff, Eraser, Pencil, Undo2, Zap } from 'lucide-react';
import { challenges, turnOrder, type Match } from '../services/localGame';
import { Face, ModeArt } from './Art';
import { Modal } from './Controls';
import { ChallengeIntro } from './ChallengeIntro';

type Participant = Match['players'][number];
export function PrivateCard({
  m,
  player,
  hide,
  label,
}: {
  m: Match;
  player: Participant;
  hide: () => void;
  label: string;
}) {
  const spy = player.role === 'impostor';
  return (
    <div className="card flip">
      <ModeArt mode={spy ? 'impostor' : 'classic'} />
      <p>{spy ? 'Tu rol' : 'Tu palabra'}</p>
      <h2 className={spy ? 'pink' : 'lime'}>
        {spy ? 'Impostor' : player.role === 'undercover' ? m.fake : m.word}
      </h2>
      <p>{spy ? 'No tenés palabra. Escuchá las pistas y disimulá.' : 'Dá pistas sin decir la palabra.'}</p>
      <button className="primary" onClick={hide}>
        <EyeOff />
        {label}
      </button>
    </div>
  );
}

export function Recall({ m, close }: { m: Match; close: () => void }) {
  const [player, select] = useState<Participant>();
  const [visible, show] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const hide = () => show(false);
    const timer = window.setTimeout(hide, 10000);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('blur', hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('blur', hide);
    };
  }, [visible]);
  return (
    <Modal title="Consultar carta" close={close}>
      {!player ? (
        <>
          <p>Elegí a quien necesita recordar su carta.</p>
          {turnOrder(m).map((p) => (
            <button className="line" key={p.id} onClick={() => select(p)}>
              <Face number={p.avatar} />
              <strong>{p.name}</strong>
              <Eye size={18} />
            </button>
          ))}
        </>
      ) : visible ? (
        <PrivateCard m={m} player={player} hide={close} label="Ocultar y volver" />
      ) : (
        <div className="card">
          <Face number={player.avatar} />
          <h2>Pasale el celu a {player.name}</h2>
          <p>Que solo mire {player.name}. La carta se oculta a los 10 segundos.</p>
          <button className="primary" onClick={() => show(true)}>
            <Eye />
            Ver mi carta
          </button>
          <button className="secondary" onClick={() => select(undefined)}>
            Cambiar jugador
          </button>
        </div>
      )}
    </Modal>
  );
}

type Point = { x: number; y: number };
function Sketchpad({ close }: { close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const pointer = useRef<number | null>(null);
  const redraw = () => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    ctx.clearRect(0, 0, el.width, el.height);
    ctx.strokeStyle = '#211633';
    ctx.lineWidth = 7;
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const stroke of strokes.current) {
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (const p of stroke) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  };
  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerId !== pointer.current) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    strokes.current.at(-1)!.push({
      x: ((e.clientX - rect.left) * el.width) / rect.width,
      y: ((e.clientY - rect.top) * el.height) / rect.height,
    });
    redraw();
  };
  return (
    <Modal title="Dibujá tu pista" close={close}>
      <p>Sin letras ni números. Mostrá el dibujo antes de cerrar.</p>
      <canvas
        width={840}
        height={700}
        ref={canvas}
        className="sketch"
        aria-label="Pizarra para dibujar"
        onPointerDown={(e) => {
          if (pointer.current !== null) return;
          pointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          strokes.current.push([]);
          draw(e);
        }}
        onPointerMove={draw}
        onLostPointerCapture={() => {
          pointer.current = null;
        }}
      />
      <div className="choices">
        <button
          onClick={() => {
            strokes.current.pop();
            redraw();
          }}
        >
          <Undo2 size={17} />
          Deshacer
        </button>
        <button
          onClick={() => {
            strokes.current = [];
            redraw();
          }}
        >
          <Eraser size={17} />
          Borrar
        </button>
      </div>
      <button className="primary" onClick={close}>
        Volver al debate
      </button>
    </Modal>
  );
}

export function RoundPath({ m }: { m: Match }) {
  const order = turnOrder(m);
  const challenge = m.challenge === null ? undefined : challenges[m.challenge];
  const performer = challenge ? order.find((p) => p.id === m.performer) : order[0];
  const ready = m.phase === 'ready';
  const [drawing, setDrawing] = useState(false);
  const Arrow = m.clockwise ? ArrowBigRight : ArrowBigLeft;
  return (
    <>
      {ready && (
        <ChallengeIntro
          challenge={challenge}
          player={performer}
          turn={performer ? order.indexOf(performer) + 1 : undefined}
        />
      )}
      <div className={'direction ' + (m.clockwise ? 'right' : 'left')}>
        <Arrow fill="currentColor" />
        <strong>Hacia la {m.clockwise ? 'derecha' : 'izquierda'}</strong>
        <Arrow fill="currentColor" />
      </div>
      <div className="route">
        {ready ? <strong>Arranca {order[0].name}</strong> : <h2>Arranca {order[0].name}</h2>}
        <ol aria-label="Orden de turnos">
          {order.map((p) => (
            <li key={p.id} className={p.id === m.performer ? 'special' : ''}>
              {p.name}
              {p.id === m.performer && <Zap size={14} />}
            </li>
          ))}
        </ol>
      </div>
      {!ready && challenge && (
        <div className="challenge">
          <strong>
            <Zap size={18} />
            <span>{performer ? performer.name + ' tiene que ' + challenge.action : challenge.name}</span>
          </strong>
          <p>{challenge.rule}</p>
          {challenge.individual === 'sketch' && m.phase === 'debate' && (
            <button className="secondary" onClick={() => setDrawing(true)}>
              <Pencil size={18} />
              Abrir pizarra
            </button>
          )}
        </div>
      )}
      {drawing && <Sketchpad close={() => setDrawing(false)} />}
    </>
  );
}
