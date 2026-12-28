import { For, Show, createSignal } from 'solid-js';
import type { JSX } from '@solidjs/web';

export interface BarItem {
  id: string;
  label: JSX.Element;
  /** Value and share, already formatted. */
  amountText: JSX.Element;
  /** Bar length from 0 to 1. */
  ratio: number;
  color?: string;
  /** Names a tone of the stylesheet for the row and its sub bars. */
  tone?: string;
  /** Makes the whole row a button. */
  onSelect?: () => void;
  current?: boolean;
  detail?: JSX.Element;
  /** A smaller bar per account inside a bank. */
  sub?: Array<{ label: string; amountText: JSX.Element; ratio: number }>;
}

/** A refund can make a value zero or negative, which draws no bar. */
const barWidth = (ratio: number) => ratio > 0 ? `${Math.min(100, Math.max(1, ratio * 100))}%` : '0';

/** Horizontal bars with a name and a value on every row; the bar is drawn under the text so long names never collide with it. */
export function BarList(props: { label: string; items: BarItem[]; limit: number; moreLabel: string; lessLabel: string }) {
  const [expanded, setExpanded] = createSignal(false);
  const shown = () => expanded() ? props.items : props.items.slice(0, props.limit);
  const body = (item: BarItem) => <>
    <span class="bar-head"><span class="bar-name">{item.label}</span><span class="bar-value">{item.amountText}</span></span>
    <span class="bar-track" aria-hidden="true"><span class="bar-fill" style={{ width: barWidth(item.ratio), ...(item.color ? { background: item.color } : {}) }} /></span>
    <Show when={item.detail}><span class="bar-detail">{item.detail}</span></Show>
  </>;
  return <>
    <ul class="bar-list" aria-label={props.label}>
      <For each={shown()} keyed={(item) => item.id}>{(item) => <li data-tone={item().tone}>
        <Show when={item().onSelect} fallback={<div class="bar-row">{body(item())}</div>}>
          <button type="button" class="bar-row bar-button" aria-current={item().current ? 'true' : undefined} onClick={() => item().onSelect?.()}>{body(item())}</button>
        </Show>
        <Show when={item().sub?.length}>
          <ul class="bar-sub">
            <For each={item().sub}>{(sub) => <li><span class="bar-head"><span class="bar-name">{sub.label}</span><span class="bar-value">{sub.amountText}</span></span><span class="bar-track" aria-hidden="true"><span class="bar-fill" style={{ width: barWidth(sub.ratio), ...(item().color ? { background: item().color } : {}) }} /></span></li>}</For>
          </ul>
        </Show>
      </li>}</For>
    </ul>
    <Show when={props.items.length > props.limit}>
      <button type="button" class="more-button" aria-expanded={expanded() ? 'true' : 'false'} onClick={() => setExpanded(!expanded())}>{expanded() ? props.lessLabel : props.moreLabel}</button>
    </Show>
  </>;
}
