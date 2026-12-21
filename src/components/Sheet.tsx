import { createEffect, createUniqueId, onSettled } from 'solid-js';
import type { JSX } from '@solidjs/web';

export interface SheetProps {
  open: boolean;
  title: string;
  closeLabel: string;
  /** Called whenever the sheet closes: close button, Escape, backdrop or `open` turning false. Must be idempotent. */
  onClose: () => void;
  children?: JSX.Element;
  /** Pinned under the scrolling body, above the safe area. */
  footer?: JSX.Element;
}

/**
 * A modal bottom sheet on the native dialog element: focus is trapped by the browser, the first field
 * takes focus on open, and the sheet rides above the on-screen keyboard through the visual viewport.
 */
export function Sheet(props: SheetProps) {
  const titleId = createUniqueId();
  let dialog!: HTMLDialogElement;
  createEffect(() => props.open, (open) => {
    if (open && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => dialog.querySelector<HTMLElement>('.sheet-body input, .sheet-body select, .sheet-body textarea')?.focus());
    } else if (!open && dialog.open) dialog.close();
  });
  onSettled(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      dialog.style.setProperty('--sheet-kb', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
      dialog.style.setProperty('--sheet-max', `${viewport.height}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => { viewport.removeEventListener('resize', update); viewport.removeEventListener('scroll', update); };
  });
  return <dialog class="sheet" ref={(element) => { dialog = element; }} aria-labelledby={titleId} onClose={() => props.onClose()}
    onClick={(event) => { if (event.target === dialog) dialog.close(); }}>
    <div class="sheet-header">
      <h2 id={titleId}>{props.title}</h2>
      <button type="button" class="sheet-close" aria-label={props.closeLabel} onClick={() => dialog.close()}>×</button>
    </div>
    <div class="sheet-body">{props.children}</div>
    <div class="sheet-footer">{props.footer}</div>
  </dialog>;
}
