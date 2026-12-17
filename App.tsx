import React, { useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { CircleHelp, Settings2, Trophy, Vibrate, Volume2 } from 'lucide-react';
import { SetupPhase } from './components/SetupPhase';
import { EliminationReveal, LocalMatch } from './components/LocalMatch';
import { Face, Logo } from './components/Art';
import { Modal } from './components/Controls';
import { ReloadPrompt } from './components/ReloadPrompt';
import { useSound } from './hooks/useSound';
import { currentGroup, start, updateGroup } from './services/localGame';
import { loadSession, sessionKey } from './services/session';

function Scoring() {
  return (
    <>
      <h3>Puntos por partida</h3>
      <p>Cada integrante del equipo ganador suma 100 puntos, incluso si salió. El otro equipo suma 0.</p>
      <p>
        Quienes sigan en juego suman un extra. Los ciudadanos reciben 25 puntos más y los encubiertos e
        impostores, 50.
      </p>
    </>
  );
}
export default function App() {
  const [s, save] = useState(() => loadSession());
  const [revealing, setRevealing] = useState(false);
  const finishReveal = useCallback(() => setRevealing(false), []);
  const [failed, setFailed] = useState(false);
  const [modal, open] = useState<'help' | 'settings' | 'scores' | 'reset' | 'quit' | 'restart' | null>(null);
  const sound = useSound();
  const g = currentGroup(s);
  const m = s.match;
  const active = m && m.phase !== 'result';
  const ranking = [...g.members].filter((p) => p.active || p.points).sort((a, b) => b.points - a.points);
  const close = () => open(null);
  const setup = () => {
    close();
    save({ ...s, match: null });
  };
  const play = () => {
    close();
    sound.playSound('card_flip');
    save(start(s));
  };
  const step = m ? [m.id, m.phase, m.index, m.round].join('-') : 'setup';
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => {
    try {
      localStorage.setItem(sessionKey, JSON.stringify(s));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [s]);
  return (
    <div className="shell">
      <nav inert={revealing}>
        <button className="tool" aria-label="Cómo jugar" onClick={() => open('help')}>
          <CircleHelp />
          <span>Cómo jugar</span>
        </button>
        <button className="tool trophy" aria-label="Puntajes" onClick={() => open('scores')}>
          <Trophy />
          <span>Puntajes</span>
        </button>
        <button className="tool" aria-label="Ajustes" onClick={() => open('settings')}>
          <Settings2 />
        </button>
      </nav>
      {failed && <p role="alert">No se pudo guardar la partida en este dispositivo.</p>}
      {!m ? (
        <>
          <Logo />
          <SetupPhase session={s} save={save} play={play} />
        </>
      ) : revealing ? (
        <EliminationReveal m={m} playSound={sound.playSound} done={finishReveal} />
      ) : (
        <LocalMatch
          key={step}
          session={s}
          save={(next) => {
            // Save the vote and points immediately. Only the reveal is temporary.
            if (next.match?.phase === 'out' || next.match?.phase === 'result') {
              sound.playSound('suspense');
              setRevealing(true);
            }
            save(next);
          }}
          setup={setup}
          replay={play}
          playSound={sound.playSound}
        />
      )}
      {modal === 'help' && (
        <Modal title="Cómo jugar" close={close}>
          <h3>1. Armen el grupo</h3>
          <p>
            Toquen cada nombre para editarlo y cada personaje para cambiarlo. En «Orden de la mesa», carguen a
            cada persona a la derecha de la anterior. Clásico se juega desde 3 personas y Caos desde 4.
          </p>
          <h3>2. Pasen el celu</h3>
          <p>
            Cada persona mira su carta en secreto. Los ciudadanos comparten una palabra. Los impostores no
            reciben ninguna y tienen que disimular. Cualquiera puede arrancar. Si sos impostor y te toca
            abrir, improvisá con la temática que aparece en pantalla.
          </p>
          <p>
            En Caos, los encubiertos reciben una palabra distinta sin saberlo. Juegan con los ciudadanos.
          </p>
          <h3>3. Sigan el orden de la mesa</h3>
          <p>
            En Clásico pueden activar desafíos. En Caos siempre hay uno por ronda. Se sortean sin repetir
            hasta que salgan todos los elegidos. Cada ronda le toca a alguien distinto hasta que pasen
            todos los que siguen en juego. Cada modo conserva ambas rotaciones para la revancha.
          </p>
          <p>
            Quien recibe el desafío sigue la consigna y el resto da pistas habladas. Si se olvidan la
            carta, toquen «Consultar carta» y pásenle el celu a quien la necesita. El reloj se pausa
            mientras consultan una carta o usan la pizarra.
          </p>
          <h3>4. Den pistas y voten</h3>
          <p>
            Den pistas por turnos sin decir la palabra. Desde la segunda ronda, no vale repetir pistas.
            En voto público, a la cuenta de tres señalen a la vez. En secreto, pásense el celu para
            votar. Quien sale ya no vota. Si empatan, vuelvan a señalar entre los más votados.
          </p>
          <h3>5. Descubran a los impostores</h3>
          <p>
            Los ciudadanos ganan si eliminan a todos los impostores. Los impostores ganan si igualan al resto
            o llegan al final del límite de rondas.
          </p>
          <Scoring />
        </Modal>
      )}
      {modal === 'settings' && (
        <Modal title="Ajustes" close={close}>
          <button
            className="line"
            role="switch"
            aria-checked={sound.soundEnabled}
            onClick={sound.toggleSound}
          >
            <Volume2 />
            <strong>Sonido</strong>
            <i />
          </button>
          <button
            className="line"
            role="switch"
            aria-checked={sound.vibrationEnabled}
            onClick={sound.toggleVibration}
          >
            <Vibrate />
            <strong>Vibración</strong>
            <i />
          </button>
          {active && (
            <>
              <button className="secondary" onClick={() => open('restart')}>
                Repartir de nuevo
              </button>
              <button className="secondary" onClick={() => open('quit')}>
                Salir de la partida
              </button>
            </>
          )}
          <button className="primary" onClick={close}>
            Listo
          </button>
        </Modal>
      )}
      {modal === 'scores' && (
        <Modal title="Puntajes" close={close}>
          <h3>{g.name}</h3>
          {ranking.map((p) => (
            <div key={p.id} className="line">
              <span>#{ranking.findIndex((q) => q.points === p.points) + 1}</span>
              <Face number={p.avatar} />
              <strong>
                {p.name}
                {!p.active && <small>En pausa</small>}
              </strong>
              <b className="lime">{p.points} pts</b>
            </div>
          ))}
          <Scoring />
          {!m && (
            <button
              className="secondary"
              disabled={!ranking.some((p) => p.points)}
              onClick={() => open('reset')}
            >
              Reiniciar puntajes
            </button>
          )}
        </Modal>
      )}
      {modal === 'reset' && (
        <Modal title="¿Reiniciar puntajes?" close={close}>
          <p>Todos los jugadores de {g.name} vuelven a cero, incluso los que están en pausa.</p>
          <button
            className="primary"
            onClick={() => {
              save(updateGroup(s, { ...g, members: g.members.map((p) => ({ ...p, points: 0 })) }));
              open('scores');
            }}
          >
            Sí, reiniciar
          </button>
          <button className="secondary" onClick={close}>
            Cancelar
          </button>
        </Modal>
      )}
      {(modal === 'quit' || modal === 'restart') && (
        <Modal title={modal === 'quit' ? '¿Salir de la partida?' : '¿Repartir de nuevo?'} close={close}>
          <p>Se pierde la partida actual. Se conservan los puntajes anteriores y el grupo.</p>
          <button className="primary" onClick={modal === 'quit' ? setup : play}>
            {modal === 'quit' ? 'Salir' : 'Repartir de nuevo'}
          </button>
          <button className="secondary" onClick={close}>
            Cancelar
          </button>
        </Modal>
      )}
      <ReloadPrompt />
      {!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && <Analytics />}
    </div>
  );
}
