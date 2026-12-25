'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface ClientPortalProps {
  children: ReactNode;
  container?: Element | null;
}

/**
 * Renders floating UI (modals, popovers, dropdowns, tooltips) into document.body
 * via React portal so ancestor `overflow-hidden`, `transform`, or `backdrop-filter`
 * containing blocks never clip or trap `position: fixed` overlays.
 */
export function ClientPortal({ children, container }: ClientPortalProps) {
  const mounted = useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot);

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(children, container ?? document.body);
}
