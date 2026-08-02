"use client";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

type TicketStubProps = {
  children: ReactNode;
  stubLabel?: string;
  serial?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  details?: ReactNode;
};

export default function TicketStub({
  children,
  stubLabel = "ADMIT",
  serial,
  open = false,
  onOpenChange,
  className = "",
  details,
}: TicketStubProps) {
  const interactive = Boolean(onOpenChange);
  const reduceMotion = useReducedMotion();

  return (
    <motion.article
      className={`ticket-stub ${open ? "is-open" : ""} ${className}`.trim()}
      initial={false}
      whileHover={
        interactive && !open && !reduceMotion
          ? { y: -4, rotateX: 2, rotateY: -1.5 }
          : undefined
      }
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
      style={{ transformPerspective: 900 }}
    >
      <button
        type="button"
        className="ticket-stub__main"
        onClick={() => onOpenChange?.(!open)}
        disabled={!interactive}
        aria-expanded={interactive ? open : undefined}
      >
        <div className="ticket-stub__body">{children}</div>
        <div className="ticket-stub__perforation" aria-hidden="true">
          <span className="ticket-stub__perforation-line" />
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="ticket-stub__hole" />
          ))}
        </div>
        <div className="ticket-stub__stub" aria-hidden="true">
          <span className="ticket-stub__stub-label">{stubLabel}</span>
          {serial ? <span className="ticket-stub__serial">{serial}</span> : null}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {open && details ? (
          <motion.div
            className="ticket-stub__details"
            initial={{ height: 0, opacity: 0, rotateX: -12 }}
            animate={{ height: "auto", opacity: 1, rotateX: 0 }}
            exit={{ height: 0, opacity: 0, rotateX: -8 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="ticket-stub__tear" aria-hidden="true" />
            <div className="ticket-stub__details-inner">{details}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.article>
  );
}
