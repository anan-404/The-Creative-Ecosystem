'use client';

import { useEffect, useId, useRef, type ClipboardEventHandler, type KeyboardEventHandler, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';

interface Props {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  initialFocus?: string;
  className?: string;
  busy?: boolean;
  onPaste?: ClipboardEventHandler<HTMLDialogElement>;
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
}

export default function Dialog({ title, eyebrow, onClose, children, initialFocus, className = '', busy, onPaste, onKeyDown }: Props) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>(initialFocus || '[data-close]')?.focus();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus();
      else document.querySelector<HTMLElement>('[data-main]')?.focus();
    };
  }, [initialFocus]);
  return <dialog ref={ref} className={'dialog ' + className} aria-labelledby={titleId} onPaste={onPaste} onKeyDown={onKeyDown}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget || busy) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose();
    }}>
    <motion.div className="dialog-inner" initial={{ opacity: 0.8 }} animate={{ opacity: 1 }}>
      <header className="dialog-header">
        <div>{eyebrow && <p className="section-number">{eyebrow}</p>}<h2 id={titleId}>{title}</h2></div>
        <button type="button" className="icon-button" data-close aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={20}/></button>
      </header>
      {children}
    </motion.div>
  </dialog>;
}
