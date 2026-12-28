import { Show } from 'solid-js';
import type { FinanceStore } from '../finance-store';

/** Text for assistive technology only, saying what color says to the eye. */
const Hidden = (props: { text: string }) => <span class="visually-hidden">{props.text} </span>;

/** A transaction amount without a sign. The parent carries the green or red class. */
export function DirectionAmount(props: { store: FinanceStore; value: number }) {
  return <><Hidden text={props.store.t(props.value >= 0 ? 'transferIn' : 'transferOut')} />{props.store.number(Math.abs(props.value))}</>;
}

/** Spending without a sign: when refunds exceed the purchases it is shown green. */
export function Spent(props: { store: FinanceStore; value: number }) {
  return <Show when={Math.round(props.value * 100) < 0} fallback={<>{props.store.number(Math.abs(props.value))}</>}>
    <span class="positive"><Hidden text={props.store.t('flowRefunds')} />{props.store.number(-props.value)}</span>
  </Show>;
}

/** A balance without a sign: the parent is red when it is negative. */
export function Balance(props: { store: FinanceStore; value: number }) {
  return <><Show when={Math.round(props.value * 100) < 0}><Hidden text={props.store.t('negativeValue')} /></Show>{props.store.number(Math.abs(props.value))}</>;
}
