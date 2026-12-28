import { For, Show, createMemo } from 'solid-js';
import { Card } from '@plunz/storybook';
import type { FinanceStore } from '../finance-store';
import { flowSteps, layoutFlow, type FlowNode, type FlowStep } from '../insights';
import { formatPercent } from '../insights-format';
import { BarList, type BarItem } from './BarList';
import { groups } from '../transactions';
import '../styles/insights.css';

const tones: Record<FlowNode['kind'], string> = {
  income: 'green', incomeOther: 'green', reserveOut: 'teal', investedOut: 'blue', refunds: 'gray', deficit: 'red', pool: 'gray',
  group: 'orange', reserve: 'teal', invested: 'blue', left: 'gray', category: 'orange', categoryOther: 'orange',
};
const width = 780, marginLeft = 140, marginRight = 160;

/**
 * Where the money came from and where it went: a Sankey diagram in plain SVG with a table of the same flows, or on phones
 * the same figures as three stacked steps of bars, which need no table.
 */
export function FlowChart(props: { store: FinanceStore }) {
  const s = () => props.store;
  const flow = () => s().insights.flow();
  const label = (node: FlowNode) => {
    switch (node.kind) {
      case 'income': case 'category': return node.name || s().t('uncategorized');
      case 'incomeOther': case 'categoryOther': return s().t('flowOther');
      case 'reserveOut': return s().t('flowReserveOut');
      case 'investedOut': return s().t('flowInvestedOut');
      case 'refunds': return s().t('flowRefunds');
      case 'deficit': return s().t('flowDeficit');
      case 'pool': return flow()!.nodes.every((item) => item.col !== 0 || item.kind === 'income' || item.kind === 'incomeOther') ? s().t('entries') : s().t('flowTotal');
      case 'group': { const known = groups.find((group) => group.value === node.name); return known ? s().t(known.label) : node.name; }
      case 'reserve': return s().t('groupReserve');
      case 'invested': return s().t('invested');
      case 'left': return s().t('flowLeft');
    }
  };
  const height = () => Math.max(240, Math.max(...[0, 1, 2, 3].map((col) => flow()!.nodes.filter((node) => node.col === col).length)) * 34);
  const names = createMemo(() => new Map((flow()?.nodes ?? []).map((node) => [node.id, label(node)])));
  // Everything the SVG draws is worked out here so the loops below only read plain values.
  const diagram = createMemo(() => {
    const current = flow();
    if (!current || s().narrow()) return null;
    const laid = layoutFlow(current, width - marginLeft - marginRight, height(), 10, 12);
    const kinds = new Map(current.nodes.map((node) => [node.id, node.kind]));
    const lastX = Math.max(...laid.nodes.map((node) => node.x));
    return {
      links: laid.links.map((link) => {
        const source = kinds.get(link.source)!, target = kinds.get(link.target)!;
        return { ...link, tone: tones[source === 'pool' ? target : source], title: `${names().get(link.source)} → ${names().get(link.target)}: ${s().number(link.value)}` };
      }),
      nodes: laid.nodes.map((node) => {
        const name = label(node) ?? '';
        return { ...node, tone: tones[node.kind], title: `${name}: ${s().number(node.value)}`, text: `${name.length > 17 ? `${name.slice(0, 16)}…` : name} ${s().number(node.value)}`, left: node.x === 0, last: node.x === lastX };
      }),
    };
  });
  // Every bar measures against the pool, so lengths compare from one step to the next.
  const amountText = (step: FlowStep) => `${s().number(step.value)} · ${formatPercent(s().locale(), step.share)}`;
  const item = (step: FlowStep): BarItem => ({
    id: step.node.id, label: label(step.node), amountText: amountText(step), ratio: step.share, tone: tones[step.node.kind],
    sub: step.children.map((child) => ({ label: label(child.node) ?? '', amountText: amountText(child), ratio: child.share })),
  });
  const stacked = createMemo(() => {
    const current = flow();
    if (!current || !s().narrow()) return null;
    const { pool, sources, uses } = flowSteps(current);
    return { total: { name: label(pool), amount: s().number(pool.value) }, sources: sources.map(item), uses: uses.map(item) };
  });
  const step = (title: () => string, items: () => BarItem[]) => <section class="flow-step">
    <span class="flow-rail" aria-hidden="true" />
    <h3>{title()}</h3>
    <BarList label={title()} items={items()} limit={Infinity} moreLabel="" lessLabel="" />
  </section>;
  return <Card class="insight-card flow-card">
    <div class="section-title"><div><p class="eyebrow">{s().t('insightsEyebrow')}</p><h2>{s().t('flowTitle')}</h2></div></div>
    <Show when={diagram()} fallback={<Show when={stacked()} fallback={<p class="empty-row">{s().t('noFlow')}</p>}>
      {(steps) => <div class="flow-steps">
        {step(() => s().t('flowCameIn'), () => steps().sources)}
        <div class="flow-step flow-total"><span class="flow-rail" aria-hidden="true" /><p><span>{steps().total.name}</span><strong>{steps().total.amount}</strong></p></div>
        {step(() => s().t('flowWentTo'), () => steps().uses)}
      </div>}
    </Show>}>
      {(laid) => <>
        <div class="flow-scroll" tabindex="0" role="group" aria-label={s().t('flowTitle')}>
          <svg class="flow-svg" viewBox={`0 0 ${width} ${height() + 12}`} width={width} height={height() + 12} role="img" aria-label={s().t('flowTitle')}>
            <g transform={`translate(${marginLeft} 0)`}>
              <For each={laid().links}>{(link) => <path class="flow-link" data-tone={link.tone} d={link.path} stroke-width={link.width}><title>{link.title}</title></path>}</For>
              <For each={laid().nodes}>{(node) => <g class="flow-node" data-tone={node.tone}>
                <rect x={node.x} y={node.y} width={10} height={node.height} rx="2" />
                <text x={node.left ? node.x - 6 : node.x + 16} y={node.y + node.height / 2} dy=".35em" text-anchor={node.left ? 'end' : 'start'}>{node.text}<title>{node.title}</title></text>
              </g>}</For>
            </g>
          </svg>
        </div>
        <details class="alt-table">
          <summary>{s().t('showTable')}</summary>
          <div class="alt-scroll"><table><thead><tr><th>{s().t('flowFrom')}</th><th>{s().t('flowTo')}</th><th>{s().t('amount')}</th></tr></thead>
            <tbody><For each={flow()!.links}>{(link) => <tr><td>{names().get(link.source)}</td><td>{names().get(link.target)}</td><td>{s().number(link.value)}</td></tr>}</For></tbody></table></div>
        </details>
      </>}
    </Show>
  </Card>;
}
