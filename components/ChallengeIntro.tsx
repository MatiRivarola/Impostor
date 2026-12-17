import React from 'react';
import { AudioLines, Hand, Megaphone, MessageCircle, Music, Music2, Pencil, Sparkle } from 'lucide-react';
import { challenges, type Match } from '../services/localGame';
import { Face, ModeArt } from './Art';
import { challengeIcons } from './challengeIcons';
import './challenge.css';

type Challenge = (typeof challenges)[number];
type Participant = Match['players'][number];

function Illustration({ avatar, challenge }: { avatar?: number; challenge?: Challenge }) {
  const action = challenge?.individual;
  const Icon = action ? challengeIcons[action] : MessageCircle;
  return (
    <div className="scene" aria-hidden="true">
      <Sparkle className="spark spark-a" fill="currentColor" />
      <Sparkle className="spark spark-b" fill="currentColor" />
      {avatar !== undefined ? (
        <div className="actor">
          <Face number={avatar} singing={action === 'sing' || action === 'sound'} />
        </div>
      ) : (
        <div className="group-icon">
          <Icon strokeWidth={2.5} />
        </div>
      )}
      {action === 'sing' && (
        <>
          <Music className="note note-a" />
          <Music2 className="note note-b" />
          <Music className="note note-c" />
          <div className="microphone">
            <ModeArt mode="sing" />
          </div>
        </>
      )}
      {action === 'mime' && (
        <>
          <Hand className="palm palm-a" />
          <Hand className="palm palm-b" />
        </>
      )}
      {action === 'sketch' && (
        <div className="doodle">
          <svg viewBox="0 0 90 46">
            <path
              d="M7 39 Q11 6 22 21 T41 18 T58 21 T79 10"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <Pencil />
        </div>
      )}
      {action === 'ad' && <Megaphone className="speaker" />}
      {action === 'sound' && (
        <>
          <AudioLines className="waves waves-a" />
          <AudioLines className="waves waves-b" />
        </>
      )}
      {(!action || !['sing', 'mime', 'sketch', 'ad', 'sound'].includes(action)) && avatar !== undefined && (
        <div className="bubbles">
          {Array.from({ length: action === 'confession' ? 3 : 1 }, (_, i) => (
            <Icon key={i} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ChallengeIntro({
  challenge,
  player,
  turn,
}: {
  challenge?: Challenge;
  player?: Participant;
  turn?: number;
}) {
  const action = challenge?.action ?? challenge?.name ?? 'dar la primera pista';
  return (
    <section className="intro" aria-label="Consigna de la ronda" aria-live="polite">
      <div className="cue">{player ? 'Turno ' + turn : 'Desafío grupal'}</div>
      <Illustration avatar={player?.avatar} challenge={challenge} />
      <h2>
        <span className="who">{player?.name ?? 'Todo el grupo'}</span>{' '}
        {player && <span className="must">tiene que</span>}{' '}
        <strong className={'verb' + (action.length > 10 ? ' longer' : '')}>{action}</strong>
      </h2>
      <p>{challenge?.rule ?? 'Después, sigan por turnos sin decir la palabra.'}</p>
    </section>
  );
}
