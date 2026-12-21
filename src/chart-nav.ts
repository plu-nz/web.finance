export type ChartKey = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';
/** Returns the month a chart key moves to, or undefined when the key does not navigate or nothing moves. */
export function nextMonth(months: string[], current: string, key: string, rtl = false): string | undefined {
  if (!months.length) return undefined;
  const index = months.indexOf(current);
  const last = months.length - 1;
  const step = rtl ? -1 : 1;
  let target: number;
  if (key === 'ArrowLeft') target = index - step;
  else if (key === 'ArrowRight') target = index + step;
  else if (key === 'Home') target = 0;
  else if (key === 'End') target = last;
  else return undefined;
  target = Math.min(last, Math.max(0, target));
  return target === index ? undefined : months[target];
}
