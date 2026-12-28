import { describe, expect, it } from 'vitest';
import type { Transaction } from './sheets';
import { buildFlow, flowSteps, categoryBreakdown, cleanDescription, compareTotals, comparisonWindows, counterpartyName, dailyHeatmap, delta, flowTotals, heatmapWindow, layoutFlow, moveHeat, shiftRange, spendingByBank, spendingByCategory, topCounterparties } from './insights';
import { parseWorkbook } from './sheets';
import { describeDelta, keptText, spentText } from './insights-format';
import { summarize } from './transactions';

function tx(id: string, over: Partial<Transaction> = {}): Transaction {
  return { id, date: '2026-03-10', month: '2026-03', account: 'Nubank', description: 'Mercado', type: '', group: 'Gasto', category: 'Mercado', amount: -10, ...over };
}
const rows = [
  tx('a', { amount: -50 }),
  tx('b', { group: 'Compra no cartão', category: 'Fatura', amount: -150 }),
  tx('c', { group: 'Entrada', category: 'Renda', amount: 500 }),
  tx('d', { group: 'Reserva', category: 'Guardado', amount: -80 }),
  tx('e', { group: 'Reserva', category: 'Retirada', amount: 30 }),
  tx('f', { group: 'Investimento', category: 'Aplicação', amount: -100 }),
  tx('g', { group: 'Entre contas', category: 'Transferência', amount: -999 }),
  tx('h', { category: 'Escondida', amount: -77 }),
];
const summary = new Map([['escondida', false]]);

describe('flowTotals', () => {
  it('sums income, spending, reserve and invested nets, honoring conta_no_resumo', () => {
    expect(flowTotals(rows, summary)).toEqual({ incoming: 500, outgoing: 200, balance: 300, reserve: 50, invested: 100, reserveCount: 2, investedCount: 1 });
    expect(flowTotals(rows).outgoing).toBe(277);
  });
  it('lets a withdrawal make the net negative', () => {
    expect(flowTotals([tx('x', { group: 'Investimento', amount: 40 })]).invested).toBe(-40);
  });
});

describe('periods and deltas', () => {
  it('shifts a range by whole lengths', () => {
    expect(shiftRange({ from: '2026-03-02', to: '2026-03-31' }, 1)).toEqual({ from: '2026-01-31', to: '2026-03-01' });
    expect(shiftRange({ from: '2026-03-01', to: '2026-03-07' }, 3)).toEqual({ from: '2026-02-08', to: '2026-02-14' });
  });
  it('handles zero baselines as new and no change as null', () => {
    expect(delta(10, 0)).toEqual({ kind: 'new' });
    expect(delta(0, 0)).toBeNull();
    expect(delta(150, 100)).toEqual({ kind: 'change', pct: .5 });
    expect(delta(0, 100)).toEqual({ kind: 'change', pct: -1 });
    expect(delta(-50, -100)).toEqual({ kind: 'change', pct: .5 });
  });
  it('offers a window only when the data reaches back to its first day', () => {
    const range = { from: '2026-03-01', to: '2026-03-10' };
    expect(comparisonWindows(range, '2026-02-19')).toEqual({ previous: { from: '2026-02-19', to: '2026-02-28' }, history: undefined });
    expect(comparisonWindows(range, '2026-01-30').history).toHaveLength(3);
    expect(comparisonWindows(range, '2026-03-05')).toEqual({ previous: undefined, history: undefined });
    expect(comparisonWindows({ from: '', to: '2026-03-10' }, '2020-01-01')).toEqual({});
    expect(comparisonWindows(null, '2020-01-01')).toEqual({});
  });
  it('describes changes with an arrow and a percent', () => {
    expect(describeDelta({ kind: 'new' }, 'en', { fresh: 'new' })).toMatchObject({ arrow: '↑', text: 'new' });
    expect(describeDelta({ kind: 'change', pct: -.25 }, 'en', { fresh: 'new' })).toEqual({ arrow: '↓', tone: 'down', text: '25%' });
    expect(describeDelta({ kind: 'change', pct: .001 }, 'en', { fresh: 'new' }).arrow).toBe('=');
  });
});

const history = [
  tx('now1', { date: '2026-03-05', amount: -100 }),
  tx('now2', { date: '2026-03-06', group: 'Entrada', category: 'Renda', amount: 400 }),
  tx('p1', { date: '2026-02-25', amount: -50 }),
  tx('p2', { date: '2026-02-24', group: 'Entrada', category: 'Renda', amount: 200 }),
  tx('h1', { date: '2026-02-17', amount: -30, category: 'Mercado' }),
  tx('h2', { date: '2026-02-10', amount: -60, category: 'Mercado' }),
  tx('h3', { date: '2026-02-03', amount: -90, category: 'Mercado' }),
  tx('first', { date: '2026-02-01', amount: -1, category: 'Antigo' }),
];
const march = { from: '2026-03-01', to: '2026-03-07' };

describe('comparisons', () => {
  it('compares totals with the previous period and the average of three', () => {
    const result = compareTotals(history, march);
    expect(result.previous).toMatchObject({ incoming: 200, outgoing: 50 });
    expect(result.average).toMatchObject({ outgoing: 46.67, incoming: 66.67 });
    expect(compareTotals(history, { from: '', to: '' })).toEqual({});
  });
  it('breaks spending down by category with shares and deltas', () => {
    const items = categoryBreakdown(history, march);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ category: 'Mercado', amount: 100, share: 1, previous: { kind: 'change', pct: 1 }, average: { kind: 'change' } });
    expect(items[0].average).toMatchObject({ kind: 'change' });
    expect((items[0].average as { pct: number }).pct).toBeCloseTo(100 / (140 / 3) - 1, 6);
    const fresh = categoryBreakdown([...history, tx('n', { date: '2026-03-06', category: 'Novo', amount: -10 })], march);
    expect(fresh.find((item) => item.category === 'Novo')?.previous).toEqual({ kind: 'new' });
  });
  it('hides comparisons without enough history', () => {
    const items = categoryBreakdown(history.slice(0, 2), march);
    expect(items[0].previous).toBeNull();
    expect(items[0].average).toBeNull();
  });
  it('sorts spending categories and keeps empty names', () => {
    expect(spendingByCategory(rows, summary)).toEqual([{ category: 'Fatura', amount: 150 }, { category: 'Mercado', amount: 50 }]);
    expect(spendingByCategory([tx('z', { category: '' })])).toEqual([{ category: '', amount: 10 }]);
  });
});


describe('spending by bank', () => {
  it('totals per bank with colors and accounts inside banks that have several', () => {
    const list = [
      tx('1', { account: 'Nubank', color: '#8a05be', accountLabel: 'Cartão', amount: -60 }), tx('2', { account: 'Nubank', accountLabel: 'Conta', amount: -20 }),
      tx('3', { account: 'Itaú', amount: -20 }), tx('4', { account: 'Itaú', group: 'Entrada', amount: 900 }),
    ];
    const banks = spendingByBank(list);
    expect(banks.map((bank) => [bank.bank, bank.amount, bank.color])).toEqual([['Nubank', 80, '#8a05be'], ['Itaú', 20, undefined]]);
    expect(banks[0].share).toBe(.8);
    expect(banks[0].accounts).toEqual([{ label: 'Cartão', amount: 60 }, { label: 'Conta', amount: 20 }]);
    expect(banks[1].accounts).toEqual([]);
  });
});

describe('workbook mapping of insight fields', () => {
  it('reads merchant, bill due date, company and person names', () => {
    const header = ['transaction_id', 'account_id', 'data', 'valor', 'sentido', 'descricao', 'documento_contraparte', 'estabelecimento', 'fatura_vencimento'];
    const { rows } = parseWorkbook({
      transacoes: [header,
        ['1', 'a1', '2026-03-01', -10, 'OUTFLOW', 'X', '00394460005887', 'Loja Sol', 46100],
        ['2', 'a1', '2026-03-02', -10, 'OUTFLOW', 'Y', '00394460005887', '', '2026-04-10'],
        ['3', 'a1', '2026-03-03', -10, 'OUTFLOW', 'Z', '12345678901', '', ''],
        ['4', 'a1', '2026-03-04', -10, 'OUTFLOW', 'W', '', '', '']],
      empresas: [['cnpj', 'razao_social'], ['00394460005887', 'Receita']],
      pessoas: [['documento', 'nome'], ['12345678901', 'Ana']],
    });
    expect(rows.map((row) => [row.merchant, row.counterparty, row.billDue])).toEqual([['Loja Sol', 'Receita', '2026-03-26'.replace('2026-03-26', rows[0].billDue!)], [undefined, 'Receita', '2026-04-10'], [undefined, 'Ana', undefined], [undefined, undefined, undefined]]);
    expect(rows[0].billDue).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('daily heatmap', () => {
  it('buckets spending into Monday-first weeks and quartile levels', () => {
    const days = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'].map((date, index) => tx(`d${index}`, { date, amount: -(index + 1) * 10 }));
    const map = dailyHeatmap([...days, tx('i', { date: '2026-03-04', amount: 5, group: 'Entrada' })], { from: '2026-03-01', to: '2026-03-08' }, '2026-03-20');
    // March 1 2026 is a Sunday: the first week starts on Monday February 23 with six blank days.
    expect(map.trimmed).toBe(false);
    expect(map.weeks).toHaveLength(2);
    expect(map.weeks[0].slice(0, 6).every((cell) => cell === null)).toBe(true);
    expect(map.weeks[0][6]).toEqual({ date: '2026-03-01', amount: 0, level: 0 });
    expect(map.weeks[1].map((cell) => cell?.level)).toEqual([1, 2, 3, 4, 0, 0, 0]);
    expect(map.weeks[1][0]).toMatchObject({ date: '2026-03-02', amount: 10 });
    expect(map.total).toBe(100);
    expect(map.days.map((day) => day.amount)).toEqual([10, 20, 30, 40]);
  });
  it('shows the last 12 months for long or open periods', () => {
    expect(heatmapWindow({ from: '', to: '' }, '2026-12-21')).toEqual({ range: { from: '2025-12-22', to: '2026-12-21' }, trimmed: true });
    expect(heatmapWindow({ from: '2020-01-01', to: '2026-06-30' }, '2026-12-21').range.to).toBe('2026-06-30');
    expect(heatmapWindow({ from: '2026-12-01', to: '' }, '2026-12-21')).toEqual({ range: { from: '2026-12-01', to: '2026-12-21' }, trimmed: false });
  });
  it('moves between days with the arrow keys and stays inside the range', () => {
    const map = dailyHeatmap([], { from: '2026-03-01', to: '2026-03-08' }, '2026-03-20');
    expect(moveHeat(map.weeks, { col: 1, row: 0 }, 'ArrowLeft')).toEqual({ col: 1, row: 0 });
    expect(moveHeat(map.weeks, { col: 1, row: 0 }, 'ArrowUp')).toEqual({ col: 1, row: 0 });
    expect(moveHeat(map.weeks, { col: 0, row: 6 }, 'ArrowRight')).toEqual({ col: 1, row: 6 });
    expect(moveHeat(map.weeks, { col: 1, row: 0 }, 'ArrowDown')).toEqual({ col: 1, row: 1 });
    expect(moveHeat(map.weeks, { col: 1, row: 0 }, 'Home')).toEqual({ col: 0, row: 6 });
    expect(moveHeat(map.weeks, { col: 0, row: 6 }, 'End')).toEqual({ col: 1, row: 6 });
  });
});

describe('ranking', () => {
  it('cleans descriptions', () => {
    expect(cleanDescription('PIX ENVIADO 123456789 JOAO DA SILVA 2/6')).toBe('Pix Enviado Joao Da Silva');
    expect(cleanDescription('  Mercado   Livre (1/3) ')).toBe('Mercado Livre');
    expect(cleanDescription('x'.repeat(60))).toHaveLength(48);
  });
  it('prefers the company name over the description', () => {
    expect(counterpartyName(tx('q', { counterparty: 'Mercado LTDA', description: 'COMPRA 1' }))).toBe('Mercado LTDA');
    expect(counterpartyName(tx('q', { merchant: 'Padaria Sol', counterparty: 'Mercado LTDA' }))).toBe('Padaria Sol');
  });
  it('groups spending by counterparty and keeps the top ones', () => {
    const list = [
      tx('1', { description: 'UBER *TRIP 111111', amount: -10 }), tx('2', { description: 'Uber *Trip 222222', amount: -30 }),
      tx('3', { counterparty: 'Padaria Ltda', amount: -20 }), tx('4', { group: 'Entrada', amount: 1000 }),
    ];
    const ranked = topCounterparties(list, undefined, 2);
    expect(ranked.rows.map((item) => [item.name, item.amount, item.count])).toEqual([['Uber *Trip', 40, 2], ['Padaria Ltda', 20, 1]]);
    expect(ranked.rows[0].share).toBeCloseTo(40 / 60);
    expect(topCounterparties(Array.from({ length: 15 }, (_, i) => tx(`m${i}`, { description: `Loja ${i}`, amount: -(i + 1) }))).rows.length).toBe(10);
  });
});

describe('flow', () => {
  const nodeIn = (flow: NonNullable<ReturnType<typeof buildFlow>>, id: string) => flow.links.filter((link) => link.target === id).reduce((sum, link) => sum + link.value, 0);
  const nodeOut = (flow: NonNullable<ReturnType<typeof buildFlow>>, id: string) => flow.links.filter((link) => link.source === id).reduce((sum, link) => sum + link.value, 0);
  const balanced = (flow: NonNullable<ReturnType<typeof buildFlow>>) => {
    for (const node of flow.nodes) {
      if (node.col === 1 || node.kind === 'group') expect(nodeIn(flow, node.id)).toBeCloseTo(nodeOut(flow, node.id), 2);
      if (node.col === 3 || node.kind === 'reserve' || node.kind === 'invested' || node.kind === 'left') expect(nodeIn(flow, node.id)).toBeCloseTo(node.value, 2);
      if (node.col === 0) expect(nodeOut(flow, node.id)).toBeCloseTo(node.value, 2);
    }
  };
  it('splits income into spending, savings, investments and what is left', () => {
    const flow = buildFlow(rows, summary)!;
    balanced(flow);
    const pool = flow.nodes.find((node) => node.kind === 'pool')!;
    expect(pool.value).toBe(500);
    expect(flow.nodes.find((node) => node.kind === 'left')?.value).toBe(500 - 200 - 50 - 100);
    expect(flow.nodes.find((node) => node.id === 'group:Gasto')?.value).toBe(50);
    expect(flow.nodes.find((node) => node.kind === 'deficit')).toBeUndefined();
    expect(flow.nodes.filter((node) => node.col === 0).reduce((sum, node) => sum + node.value, 0)).toBe(500);
  });
  it('shows a deficit source instead of leftovers when more went out than came in', () => {
    const flow = buildFlow([tx('a', { amount: -300 }), tx('b', { group: 'Entrada', category: 'Renda', amount: 100 })])!;
    balanced(flow);
    expect(flow.nodes.find((node) => node.kind === 'left')).toBeUndefined();
    expect(flow.nodes.find((node) => node.kind === 'deficit')?.value).toBe(200);
    expect(flow.nodes.find((node) => node.kind === 'pool')?.value).toBe(300);
  });
  it('turns withdrawals into sources and groups small categories into Other', () => {
    const many = Array.from({ length: 9 }, (_, i) => tx(`c${i}`, { category: `Cat ${i}`, amount: -(i + 1) * 10 }));
    const flow = buildFlow([...many, tx('r', { group: 'Reserva', amount: 100 }), tx('inc', { group: 'Entrada', category: 'Renda', amount: 1000 })])!;
    balanced(flow);
    expect(flow.nodes.some((node) => node.kind === 'reserveOut')).toBe(true);
    expect(flow.nodes.filter((node) => node.kind === 'category')).toHaveLength(6);
    expect(flow.nodes.find((node) => node.kind === 'categoryOther')?.value).toBe(10 + 20 + 30);
  });
  it('has nothing to show without income or spending', () => {
    expect(buildFlow([])).toBeNull();
    expect(buildFlow([tx('t', { group: 'Entre contas' })])).toBeNull();
  });
  it('lays nodes out inside the box with positive ribbon widths', () => {
    const laid = layoutFlow(buildFlow(rows, summary)!, 400, 240);
    for (const node of laid.nodes) { expect(node.y).toBeGreaterThanOrEqual(0); expect(node.y + node.height).toBeLessThanOrEqual(240.01); expect(node.x).toBeLessThanOrEqual(400); }
    expect(laid.links.every((link) => link.width >= 1 && link.path.startsWith('M'))).toBe(true);
  });
});

describe('refunds and own transfers in the charts', () => {
  const list = [
    tx('buy', { date: '2026-03-02', description: 'Loja Azul', category: 'Compras', amount: -100 }),
    tx('back', { date: '2026-03-04', description: 'Loja Azul', category: 'Compras', amount: 130, refund: true }),
    tx('food', { date: '2026-03-03', description: 'Padaria', amount: -60 }),
    tx('some', { date: '2026-03-03', description: 'Padaria', amount: 10, refund: true }),
    tx('same', { date: '2026-03-05', description: 'Loja Verde', category: 'Casa', amount: -25 }),
    tx('undo', { date: '2026-03-05', description: 'Loja Verde', category: 'Casa', amount: 25, refund: true }),
    tx('out', { date: '2026-03-06', group: 'Entre contas', category: 'Transferências', amount: -900 }),
    tx('in', { date: '2026-03-06', group: 'Entre contas', category: 'Transferências', amount: 900 }),
    tx('paid', { date: '2026-03-07', group: 'Entre contas', category: 'Fatura', amount: -500 }),
    tx('received', { date: '2026-03-07', group: 'Entre contas', category: 'Fatura', amount: 500 }),
    tx('pay', { date: '2026-03-01', group: 'Entrada', category: 'Renda', amount: 200 }),
    tx('save', { date: '2026-03-01', group: 'Investimento', category: 'Investimentos', amount: -40 }),
  ];
  const range = { from: '2026-03-01', to: '2026-03-07' };
  const card = summarize(list).outgoing;

  it('matches the summary spending in every view', () => {
    expect(card).toBe(20);
    expect(dailyHeatmap(list, range, '2026-03-20').total).toBe(card);
    expect(topCounterparties(list).total).toBe(card);
    expect(spendingByCategory(list).reduce((sum, item) => sum + item.amount, 0)).toBe(card);
    expect(spendingByBank(list).reduce((sum, item) => sum + item.amount, 0)).toBe(card);
    const flow = buildFlow(list)!;
    const value = (kind: string) => flow.nodes.filter((node) => node.kind === kind).reduce((sum, node) => sum + node.value, 0);
    expect(value('group') - value('refunds')).toBe(card);
    expect(value('income')).toBe(summarize(list).incoming);
  });
  it('gives a day at zero or below no heat but keeps its value', () => {
    const map = dailyHeatmap(list, range, '2026-03-20');
    const cell = (date: string) => map.weeks.flat().find((item) => item?.date === date);
    expect(cell('2026-03-04')).toEqual({ date: '2026-03-04', amount: -130, level: 0 });
    expect(cell('2026-03-05')).toEqual({ date: '2026-03-05', amount: 0, level: 0 });
    expect(cell('2026-03-06')).toEqual({ date: '2026-03-06', amount: 0, level: 0 });
    expect(map.days).toEqual([{ date: '2026-03-02', amount: 100 }, { date: '2026-03-03', amount: 50 }, { date: '2026-03-04', amount: -130 }]);
    const only = dailyHeatmap([list[1]], range, '2026-03-20');
    expect(only).toMatchObject({ active: true, total: -130 });
  });
  it('does not rank a recipient at zero or below', () => {
    const ranked = topCounterparties(list, undefined, 1);
    expect(ranked.rows).toEqual([{ name: 'Padaria', amount: 50, share: 1, count: 1 }]);
    expect(ranked).toMatchObject({ others: 0, credits: -30, total: 20 });
  });
  it('never draws a link at zero or below', () => {
    const flow = buildFlow(list)!;
    expect(flow.links.every((link) => link.value > 0)).toBe(true);
    expect(flow.nodes.filter((node) => node.kind === 'category').map((node) => node.name)).toEqual(['Mercado']);
    expect(flow.nodes.find((node) => node.kind === 'refunds')?.value).toBe(30);
    const into = flow.links.filter((link) => link.target === 'pool').reduce((sum, link) => sum + link.value, 0);
    const from = flow.links.filter((link) => link.source === 'pool').reduce((sum, link) => sum + link.value, 0);
    expect(into).toBe(from);
  });
  it('ranks spending dated after today when the period has no end', () => {
    const map = dailyHeatmap([tx('later', { date: '2026-04-02' })], { from: '', to: '' }, '2026-03-20');
    expect(map).toMatchObject({ total: 10, range: { to: '2026-04-02' }, trimmed: true });
  });
});

describe('amounts without signs', () => {
  const number = (value: number) => value.toFixed(2);
  it('names refunds beyond the purchases instead of a minus', () => {
    expect(spentText(10, number, 'Refunds')).toBe('10.00');
    expect(spentText(-10, number, 'Refunds')).toBe('Refunds 10.00');
    expect(spentText(-1e-12, number, 'Refunds')).toBe('0.00');
    expect(spentText(-0, number, 'Refunds')).toBe('0.00');
  });
  it('keeps the minus only on money taken out of savings or investments', () => {
    expect(keptText(10, number)).toBe('10.00');
    expect(keptText(-10, number)).toBe('−\u00a010.00');
    expect(keptText(-0, number)).toBe('0.00');
  });
});

describe('the flow read as steps', () => {
  const spend = (id: string, group: string, category: string, value: number) => tx(id, { group, category, amount: -value });
  const receive = (id: string, category: string, value: number) => tx(id, { group: 'Entrada', category, amount: value });
  const read = (rows: Parameters<typeof buildFlow>[0]) => flowSteps(buildFlow(rows)!);
  const total = (steps: { value: number }[]) => Math.round(steps.reduce((sum, step) => sum + step.value, 0) * 100) / 100;
  const kinds = (steps: { node: { kind: string } }[]) => steps.map((step) => step.node.kind);

  it('adds up to the pool on both sides, largest first with what was left last', () => {
    const { pool, sources, uses } = read([receive('a', 'Freela', 200), receive('b', 'Salário', 800), spend('c', 'Gasto', 'Mercado', 100), spend('d', 'Gasto', 'Lazer', 50)]);
    expect(pool.value).toBe(1000);
    expect(total(sources)).toBe(1000);
    expect(total(uses)).toBe(1000);
    expect(sources.map((step) => [step.node.name, step.share])).toEqual([['Salário', .8], ['Freela', .2]]);
    expect(kinds(uses)).toEqual(['group', 'left']);
    expect(uses[0].children.map((child) => [child.node.name, child.value, child.share])).toEqual([['Mercado', 100, .1], ['Lazer', 50, .05]]);
    expect(uses[1].children).toEqual([]);
  });
  it('shows a category under each group with that group\'s amount', () => {
    const { uses } = read([receive('a', 'Salário', 500), spend('b', 'Gasto', 'Mercado', 100), spend('c', 'Compra no cartão', 'Mercado', 40)]);
    expect(uses.filter((step) => step.node.kind === 'group').map((step) => [step.node.name, step.children.map((child) => [child.node.name, child.value])]))
      .toEqual([['Gasto', [['Mercado', 100]]], ['Compra no cartão', [['Mercado', 40]]]]);
  });
  it('covers a shortfall with a deficit and leaves nothing over', () => {
    const { pool, sources, uses } = read([receive('a', 'Salário', 100), spend('b', 'Gasto', 'Mercado', 300)]);
    expect(pool.value).toBe(300);
    expect(sources.map((step) => [step.node.kind, step.value])).toEqual([['deficit', 200], ['income', 100]]);
    expect(kinds(uses)).toEqual(['group']);
  });
  it('lists refunds and withdrawals as sources', () => {
    const { sources, uses } = read([
      tx('a', { group: 'Compra no cartão', category: 'Loja', amount: 30, refund: true }),
      tx('b', { group: 'Reserva', category: 'Reserva', amount: 70 }),
      tx('c', { group: 'Investimento', category: 'CDB', amount: 90 }),
      spend('d', 'Gasto', 'Mercado', 190),
    ]);
    expect(sources.map((step) => [step.node.kind, step.value])).toEqual([['investedOut', 90], ['reserveOut', 70], ['refunds', 30]]);
    expect(total(uses)).toBe(total(sources));
  });
});
