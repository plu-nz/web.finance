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

/** The views of the Overview analysis area, in tab order; the first is the default. */
export const analysisViews = ['monthly', 'categories', 'banks', 'daily', 'destinations', 'flow'] as const;
export type AnalysisView = typeof analysisViews[number];
/** The tab a key moves to: arrows wrap around, Home and End jump to the ends. Undefined for any other key. */
export function nextView(current: AnalysisView, key: string): AnalysisView | undefined {
  const index = analysisViews.indexOf(current), size = analysisViews.length;
  if (key === 'ArrowLeft') return analysisViews[(index - 1 + size) % size];
  if (key === 'ArrowRight') return analysisViews[(index + 1) % size];
  if (key === 'Home') return analysisViews[0];
  if (key === 'End') return analysisViews[size - 1];
  return undefined;
}
