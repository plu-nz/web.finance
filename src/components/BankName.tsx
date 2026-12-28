import { Show } from 'solid-js';
import { accountName } from '../account-name';
import type { Transaction } from '../sheets';

/** A bank or account name in its own color (already contrast-checked), or in the normal text color. */
export function BankName(props: { name: string; color?: string }) {
  return <span class="bank-name" style={props.color ? { color: props.color } : undefined}>{props.name || '—'}</span>;
}

/** The one name a transaction row shows for its account. */
export function AccountName(props: { row: Transaction }) {
  return <BankName name={accountName(props.row).name} color={accountName(props.row).color} />;
}

/** "Bank · account label", for the dialog; the label takes the account color when there is one. */
export function BankAccount(props: { row: Transaction }) {
  return <><BankName name={props.row.account} color={props.row.color} />
    <Show when={props.row.accountLabel}>{(label) => <>{' · '}<span style={props.row.accountColor ? { color: props.row.accountColor } : undefined}>{label()}</span></>}</Show></>;
}
