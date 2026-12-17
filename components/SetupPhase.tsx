import React, { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Undo2,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  Gamepad2,
  Ghost,
  Layers,
  Play,
  Plus,
  SlidersHorizontal,
  Users,
  VenetianMask,
  X,
  Zap,
} from 'lucide-react';
import { THEMES } from '../constants';
import {
  active,
  availableChallenges,
  balance,
  challenges,
  clean,
  currentGroup,
  defaults,
  group,
  hasUndercover,
  maxHidden,
  maxSpies,
  member,
  modes,
  normalize,
  problem,
  selectedChallenges,
  updateGroup,
  type Group,
  type Member,
  type Rules,
  type Session,
} from '../services/localGame';
import { challengeIcons } from './challengeIcons';
import { Face, ModeArt } from './Art';
import { Modal, Options, Stepper } from './Controls';

type Props = { session: Session; save: (s: Session) => void; play: () => void };
export function SetupPhase({ session: s, save, play }: Props) {
  const [modal, open] = useState<'seats' | 'groups' | 'themes' | 'challenges' | 'options' | null>(null);
  const [newName, setNewName] = useState('');
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const g = currentGroup(s),
    players = active(g),
    n = players.length,
    r = s.rules;
  const inactive = g.members.filter((p) => !p.active);
  const update = (patch: Partial<Rules>) => save({ ...s, rules: balance({ ...r, ...patch }, n) });
  const change = (members: Member[]) => save(updateGroup(s, { ...g, members }));
  const edit = (id: string, patch: Partial<Member>) =>
    change(g.members.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const remove = (p: Member) => {
    if (!clean(p.name) && !p.points) change(g.members.filter((item) => item.id !== p.id));
    else edit(p.id, { active: false });
  };
  const close = () => {
    open(null);
    setNewName('');
  };
  const select = (next: Group, groups = s.groups) => {
    save({ ...s, groups, current: next.id, rules: balance(r, active(next).length) });
    close();
  };
  const add = () => {
    let i = 1;
    while (g.members.some((p) => normalize(p.name) === 'jugador ' + i)) i++;
    const p = member('Jugador ' + i, g.members.length);
    flushSync(() => change([...g.members, p]));
    inputs.current.get(p.id)?.focus();
  };
  const error = problem(g, r);
  const available = availableChallenges(r);
  const selected = selectedChallenges(r);
  const classic = r.mode === 'classic';
  const selection = classic ? r.classicChallenges : r.chaosChallenges;
  const setSelection = (ids: number[]) =>
    update(classic ? { classicChallenges: ids } : { chaosChallenges: ids });
  const toggleChallenge = (id: number) => {
    if (!selection.includes(id)) setSelection([...selection, id]);
    else if (classic && selected.length === 1) setSelection([]);
    else setSelection(selection.filter((i) => i !== id));
  };
  const allSelected = selected.length === available.length;
  const challengeSummary =
    !selection.length && classic
      ? 'Desactivados'
      : selected.length === 1
        ? challenges[selected[0]].name
        : selected.length + ' de ' + available.length;
  const minRounds = Math.max(2, r.impostors);
  const limits = [minRounds, minRounds + 1, Math.max(r.rounds || 0, minRounds + 2)];
  const title = clean(newName);
  const unique = title && !s.groups.some((item) => normalize(item.name) === normalize(title));
  const theme =
    r.themes.length === THEMES.length
      ? 'Todas'
      : r.themes.length > 1
        ? r.themes.length + ' temáticas'
        : THEMES.find((t) => t.id === r.themes[0])?.label;
  return (
    <main className="setup enter">
      <section className="panel roster">
        <header>
          <h2>
            <Users />
            Jugadores <small className="count">{n}</small>
          </h2>
          <button className="group-name" onClick={() => open('groups')}>
            <span>{g.name}</span>
            <ChevronDown size={16} />
          </button>
        </header>
        <div className="list">
          {players.map((p, i) => (
            <div className="player" key={p.id}>
              <button
                className="avatar"
                title="Cambiar personaje"
                aria-label={'Cambiar personaje de ' + p.name}
                onClick={() => edit(p.id, { avatar: (p.avatar + 1) % 8 })}
              >
                <Face key={p.avatar} number={p.avatar} />
              </button>
              <input
                aria-label={'Nombre del jugador ' + (i + 1)}
                ref={(el) => {
                  if (el) inputs.current.set(p.id, el);
                  else inputs.current.delete(p.id);
                }}
                value={p.name}
                maxLength={32}
                autoComplete="off"
                placeholder={'Jugador ' + (i + 1)}
                onFocus={(e) => e.target.select()}
                onChange={(e) => edit(p.id, { name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (players[i + 1]) inputs.current.get(players[i + 1].id)?.focus();
                    else add();
                  }
                }}
                aria-invalid={
                  !clean(p.name) ||
                  g.members.some(
                    (a) =>
                      a.id !== p.id && (a.active || a.points > 0) && normalize(a.name) === normalize(p.name),
                  )
                }
              />
              <button className="remove" aria-label={'Quitar a ' + p.name} onClick={() => remove(p)}>
                <X size={19} />
              </button>
            </div>
          ))}
        </div>
        <button className="add" onClick={add}>
          <Plus size={20} />
          Agregar jugador
        </button>
        {n > 1 && (
          <button className="muted-link seat-link" onClick={() => open('seats')}>
            <ArrowUpDown size={16} />
            Orden de la mesa
          </button>
        )}
        {inactive.length > 0 && (
          <button className="muted-link" onClick={() => open('groups')}>
            Recuperar jugadores ({inactive.length})
          </button>
        )}
      </section>
      <section className="panel rules">
        <header>
          <h2>
            <Gamepad2 />
            Modo de juego
          </h2>
        </header>
        <div className="modes">
          {(Object.keys(modes) as Rules['mode'][]).map((id) => (
            <button aria-pressed={id === r.mode} key={id} onClick={() => update({ mode: id })}>
              {id === r.mode && (
                <i>
                  <Check size={12} strokeWidth={4} />
                </i>
              )}
              <ModeArt mode={id} />
              {modes[id].name}
            </button>
          ))}
        </div>
        <p className="description" key={r.mode}>
          {modes[r.mode].description}
        </p>
        <button className="setting" onClick={() => open('challenges')}>
          <Zap />
          <strong>Desafíos</strong>
          <span>{challengeSummary}</span>
          <ChevronRight />
        </button>
        <div className="setting">
          <Ghost />
          <strong>
            Impostores
            {n === 5 ? (
              <small>Mejor 1. Con 2, un error y ganan los impostores.</small>
            ) : r.impostors === maxSpies(n) ? (
              <small>Otro a partir de {2 * r.impostors + 3} jugadores</small>
            ) : null}
          </strong>
          <Stepper
            label="impostores"
            value={r.impostors}
            max={maxSpies(n)}
            min={1}
            set={(impostors) => update({ impostors })}
          />
        </div>
        {hasUndercover(r.mode) && (
          <div className="setting">
            <VenetianMask />
            <strong>
              Encubiertos
              {r.undercover === maxHidden(n, r.impostors) && (
                <small>Otro a partir de {2 * r.undercover + 3 + r.impostors} jugadores</small>
              )}
            </strong>
            <Stepper
              label="encubiertos"
              value={r.undercover}
              max={maxHidden(n, r.impostors)}
              min={1}
              set={(undercover) => update({ undercover })}
            />
          </div>
        )}
        <button className="setting" onClick={() => open('themes')}>
          <Layers />
          <strong>Temáticas</strong>
          <span>{theme}</span>
          <ChevronRight />
        </button>
        <button className="setting" onClick={() => open('options')}>
          <SlidersHorizontal />
          <strong>Más opciones</strong>
          <span>
            {r.seconds ? r.seconds / 60 + ' min' : 'Sin reloj'} · {r.secret ? 'Voto secreto' : 'Voto público'}
          </span>
          <ChevronRight />
        </button>
      </section>
      <div className="start">
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={!!error} onClick={play}>
          <Play fill="currentColor" size={22} />
          Empezar partida
        </button>
      </div>
      {modal === 'seats' && (
        <SeatOrder
          players={players}
          close={close}
          confirm={(ordered) => {
            let next = 0;
            change(g.members.map((p) => (p.active ? ordered[next++] : p)));
            close();
          }}
        />
      )}
      {modal === 'challenges' && (
        <Modal title={'Desafíos en ' + modes[r.mode].name} close={close}>
          <p>
            {classic ? 'Podés jugar sin desafíos.' : 'Elegí al menos uno.'} Se sortean sin repetir hasta que
            salgan todos los elegidos.
          </p>
          <div className="challenge-actions">
            <strong aria-live="polite">
              {selected.length} de {available.length}
            </strong>
            <button
              className="text"
              disabled={classic && allSelected}
              onClick={() => setSelection(allSelected ? [available[0]] : defaults.chaosChallenges)}
            >
              {!classic && allSelected ? 'Dejar solo ' + challenges[available[0]].name : 'Elegir todos'}
            </button>
            {classic && (
              <button className="text" disabled={!selection.length} onClick={() => setSelection([])}>
                Desactivar
              </button>
            )}
          </div>
          <div className="challenge-options">
            {[...available, ...defaults.chaosChallenges.filter((i) => !available.includes(i))].map((i) => {
              const c = challenges[i];
              const Icon = challengeIcons[c.individual];
              const on = selected.includes(i);
              const locked = !available.includes(i);
              return (
                <button
                  key={c.individual}
                  className="line"
                  aria-pressed={on}
                  disabled={locked || (!classic && on && selected.length === 1)}
                  onClick={() => toggleChallenge(i)}
                >
                  <Icon size={20} />
                  <strong>
                    {c.name}
                    <small>{locked ? 'Requiere un límite de tiempo' : c.action}</small>
                  </strong>
                  {on && <Check size={18} />}
                </button>
              );
            })}
          </div>
          <button
            className="primary"
            disabled={!selected.length && (!classic || !!selection.length)}
            onClick={close}
          >
            Listo
          </button>
        </Modal>
      )}
      {modal === 'themes' && (
        <Modal title="Temáticas" close={close}>
          <p>Combiná las que quieras. Sorteamos una palabra por partida.</p>
          <button
            className="text"
            onClick={() =>
              update({ themes: r.themes.length === THEMES.length ? [THEMES[0].id] : THEMES.map((t) => t.id) })
            }
          >
            {r.themes.length === THEMES.length ? 'Volver a la primera' : 'Elegir todas'}
          </button>
          <div className="themes">
            {THEMES.map((t) => {
              const on = r.themes.includes(t.id);
              return (
                <button
                  key={t.id}
                  aria-pressed={on}
                  disabled={on && r.themes.length === 1}
                  onClick={() =>
                    update({ themes: on ? r.themes.filter((id) => id !== t.id) : [...r.themes, t.id] })
                  }
                >
                  <span>{t.emoji}</span>
                  {t.label}
                  {on && <Check size={16} />}
                </button>
              );
            })}
          </div>
          <button className="primary" onClick={close}>
            Listo
          </button>
        </Modal>
      )}
      {modal === 'options' && (
        <Modal title="Más opciones" close={close}>
          <Options
            label="Tiempo de debate"
            choices={[
              [60, '1 min'],
              [180, '3 min'],
              [300, '5 min'],
              [0, 'Libre'],
            ]}
            value={r.seconds || 0}
            set={(v) => update({ seconds: v || null })}
          />
          <Options
            label="Límite de rondas"
            choices={[...limits.map((value) => [value, String(value)] as [number, string]), [0, 'Libre']]}
            value={r.rounds || 0}
            set={(v) => update({ rounds: v || null })}
          />
          <p>Si queda algún impostor al terminar la última ronda, gana su equipo.</p>
          <Options
            label="Votación"
            choices={[
              [true, 'Secreta'],
              [false, 'Pública'],
            ]}
            value={r.secret}
            set={(secret) => update({ secret })}
          />
          <p>
            {r.secret
              ? 'Pasen el celu para votar. Solo se muestran los totales. Si empatan, señalen a la vez entre los más votados.'
              : 'A la cuenta de tres, señalen a la vez. Marquen en el celu a quien recibió más votos.'}
          </p>
          <button className="primary" onClick={close}>
            Listo
          </button>
        </Modal>
      )}
      {modal === 'groups' && (
        <Modal title="Mis grupos" close={close}>
          <p>Cada grupo guarda sus jugadores y su propio ranking en este dispositivo.</p>
          {s.groups.map((item) => (
            <button
              key={item.id}
              className="line"
              aria-pressed={item.id === g.id}
              onClick={() => select(item)}
            >
              <Users size={20} />
              <strong>{item.name}</strong>
              {active(item).length}
              {item.id === g.id && <Check size={18} />}
            </button>
          ))}
          <input
            className="field"
            aria-label="Nombre del grupo"
            value={newName}
            placeholder="Nombre del grupo"
            maxLength={30}
            onChange={(e) => setNewName(e.target.value)}
          />
          {title && !unique && <p role="alert">Ese nombre ya está en uso.</p>}
          <div className="choices">
            <button
              disabled={!unique}
              onClick={() => {
                save(updateGroup(s, { ...g, name: title }));
                close();
              }}
            >
              Renombrar actual
            </button>
            <button
              disabled={!unique}
              onClick={() => {
                const next = group(title);
                select(next, [...s.groups, next]);
              }}
            >
              Crear grupo
            </button>
          </div>
          {inactive.length > 0 && (
            <>
              <h3>En pausa</h3>
              <p>Tocá un nombre para que vuelva a jugar con sus puntos.</p>
              {inactive.map((p) => (
                <button className="line" key={p.id} onClick={() => edit(p.id, { active: true })}>
                  <Face number={p.avatar} />
                  <strong>{p.name || 'Sin nombre'}</strong>
                  <Plus />
                </button>
              ))}
            </>
          )}
        </Modal>
      )}
    </main>
  );
}

function SeatOrder({ players, close, confirm }: {
  players: Member[];
  close: () => void;
  confirm: (ordered: Member[]) => void;
}) {
  const [picked, setPicked] = useState<Member[]>([]);
  const remaining = players.filter((p) => !picked.includes(p));
  const ordered = [...picked, ...remaining];
  const complete = remaining.length <= 1;

  return (
    <Modal title="Orden de la mesa" close={close}>
      <p>Tocá a cualquiera y seguí hacia su derecha. El juego sortea quién da la primera pista.</p>
      <div className="seat-status">
        <strong aria-live="polite">
          {complete ? 'Vuelta completa' : picked.length ? 'Elegí el puesto ' + (picked.length + 1) : 'Orden actual'}
        </strong>
        <button disabled={!picked.length} onClick={() => setPicked(picked.slice(0, -1))}>
          <Undo2 size={18} /> Deshacer
        </button>
      </div>
      <div className="seat-grid">
        {players.map((p, i) => {
          const position = ordered.indexOf(p) + 1;
          const fixed = complete || picked.includes(p);
          return (
            <button
              key={p.id}
              disabled={fixed}
              aria-label={`${p.name.trim() || 'Jugador ' + (i + 1)}, puesto ${position}`}
              onClick={() => setPicked([...picked, p])}
            >
              <span>{position}</span>
              <Face number={p.avatar} />
              <strong>{p.name.trim() || 'Jugador ' + (i + 1)}</strong>
            </button>
          );
        })}
      </div>
      <button className="primary" onClick={() => picked.length ? confirm(ordered) : close()}>
        {picked.length ? 'Guardar orden' : 'Listo'}
      </button>
    </Modal>
  );
}
