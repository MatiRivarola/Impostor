import React, { useEffect, useRef } from 'react';
import { Minus, Plus, X } from 'lucide-react';

export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Cerrar">
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Stepper({
  label,
  min,
  max,
  value,
  set,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  set: (n: number) => void;
}) {
  return (
    <div className="stepper">
      <button aria-label={'Disminuir ' + label} disabled={value <= min} onClick={() => set(value - 1)}>
        <Minus size={18} />
      </button>
      <strong key={value}>{value}</strong>
      <button aria-label={'Aumentar ' + label} disabled={value >= max} onClick={() => set(value + 1)}>
        <Plus size={18} />
      </button>
    </div>
  );
}

export function Options<T extends string | number | boolean>({
  label,
  choices,
  value,
  set,
}: {
  label: string;
  choices: [T, string][];
  value: T;
  set: (t: T) => void;
}) {
  return (
    <div className="option">
      <strong>{label}</strong>
      <div className="choices">
        {choices.map(([id, name]) => (
          <button key={name} aria-pressed={id === value} onClick={() => set(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
