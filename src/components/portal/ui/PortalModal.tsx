import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './tokens.css';

export interface PortalModalProps {
  open: boolean;
  onClose?: () => void;
  labelledBy?: string;
  describedBy?: string;
  ariaLabel?: string;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  variant?: 'center' | 'sheet' | 'drawer';
  maxWidthClassName?: string;
  panelClassName?: string;
  panelStyle?: React.CSSProperties;
  children: React.ReactNode;
}

const modalStack: symbol[] = [];
let savedHtmlOverflow: string | null = null;
let savedBodyOverflow: string | null = null;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true'
  );
}

export const PortalModal: React.FC<PortalModalProps> = ({
  open,
  onClose,
  labelledBy,
  describedBy,
  ariaLabel,
  closeOnBackdrop = true,
  closeOnEscape = true,
  variant = 'center',
  maxWidthClassName = 'max-w-lg',
  panelClassName = '',
  panelStyle,
  children,
}) => {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const mouseDownOnBackdropRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const closeOnEscapeRef = useRef(closeOnEscape);

  onCloseRef.current = onClose;
  closeOnEscapeRef.current = closeOnEscape;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const modalId = Symbol('portal-modal');
    if (modalStack.length === 0) {
      savedHtmlOverflow = document.documentElement.style.overflow;
      savedBodyOverflow = document.body.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    }
    modalStack.push(modalId);

    const previouslyFocused = document.activeElement as HTMLElement | null;

    const focusTimer = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const active = document.activeElement;
      if (active && panel.contains(active)) return;
      const focusables = getFocusableElements(panel);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (modalStack[modalStack.length - 1] !== modalId) return;

      if (event.key === 'Escape' && closeOnEscapeRef.current && onCloseRef.current) {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          event.preventDefault();
          panel.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !panel.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else {
          if (active === last || !panel.contains(active)) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown, true);

      const idx = modalStack.lastIndexOf(modalId);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }

      if (modalStack.length === 0) {
        document.documentElement.style.overflow = savedHtmlOverflow ?? '';
        document.body.style.overflow = savedBodyOverflow ?? '';
        savedHtmlOverflow = null;
        savedBodyOverflow = null;
      }

      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      ref={backdropRef}
      onMouseDown={(e) => {
        mouseDownOnBackdropRef.current = e.target === backdropRef.current;
      }}
      onClick={(e) => {
        if (
          closeOnBackdrop &&
          onClose &&
          mouseDownOnBackdropRef.current &&
          e.target === backdropRef.current
        ) {
          onClose();
        }
        mouseDownOnBackdropRef.current = false;
      }}
      className={`dh-portal-overlay-scope dh-portal-modal-backdrop ${
        variant === 'sheet'
          ? 'dh-portal-modal-backdrop--sheet'
          : variant === 'drawer'
            ? 'dh-portal-modal-backdrop--drawer'
            : ''
      }`}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-label={!labelledBy ? ariaLabel : undefined}
        tabIndex={-1}
        className={`dh-portal-modal-panel ${
          variant === 'sheet'
            ? 'dh-portal-modal-panel--sheet'
            : variant === 'drawer'
              ? 'dh-portal-modal-panel--drawer'
              : ''
        } ${maxWidthClassName} ${panelClassName}`}
        style={panelStyle}
      >
        {children}
      </div>
    </div>,
    document.body
  );
};
