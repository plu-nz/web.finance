/** A bank name in its institution color (already contrast-checked), or in the normal text color. */
export function BankName(props: { name: string; color?: string }) {
  return <span class="bank-name" style={props.color ? { color: props.color } : undefined}>{props.name || '—'}</span>;
}
