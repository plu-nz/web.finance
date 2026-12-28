import { createEffect, createSignal, onSettled } from 'solid-js';
import { readPreference, savePreference, type Preference } from './locale-preference';

export type Locale = Exclude<Preference, 'system'>;
const translations = {
  en: {
    title: 'Your money, in focus', metaDescription: 'A private view of your finances, powered by your Google Sheet.', brandLabel: 'Finance by PLUNZ', personalLabel: 'PERSONAL FINANCE', skipContent: 'Skip to content', navigation: 'Primary navigation', overview: 'Overview', transactions: 'Transactions', connected: 'Google Sheets connected', disconnected: 'Not connected',
    connect: 'Sign in with Google', selectSheet: 'Choose a spreadsheet', chooseAnother: 'Choose another spreadsheet', connectedTo: 'Connected to', selectedSheet: 'Selected spreadsheet', disconnect: 'Disconnect', refresh: 'Refresh', updated: 'Updated', entries: 'Income', expenses: 'Expenses', invested: 'Invested', investedPeriod: 'Invested in period', net: 'Net balance',
    period: 'For the selected period', presetAll: 'All', preset7d: '7 days', preset30d: '30 days', presetMonth: 'This month', presetLastMonth: 'Last month', preset90d: '90 days', presetYear: 'This year', periodGroup: 'Period', dateFrom: 'From', dateTo: 'To', since: 'Since', until: 'Until', allTime: 'All time', netHint: 'Income minus spending; excludes transfers, savings, and investments', monthly: 'Income and spending by month', activity: 'Recent activity', search: 'Search description or bank',
    allCategories: 'All categories', allAccounts: 'All accounts', banks: 'Banks', bankPickerLabel: 'Filter by bank', description: 'Description', date: 'Date', account: 'Account', amount: 'Amount', category: 'Category', group: 'Group', save: 'Save', saving: 'Saving',
    noRows: 'No transactions match these filters.', setupTitle: 'Connect your private spreadsheet', setupBody: 'Sign in with Google and choose a spreadsheet. Finance can access only the file you select.', remember: 'Remember this spreadsheet on this device', consent: 'Sign in and choose a spreadsheet', privacy: 'Your finance data stays in memory. The access token stays in this tab until it expires. Finance does not upload either to a PLUNZ server.',
    configMissing: 'Add VITE_GOOGLE_CLIENT_ID, VITE_GOOGLE_API_KEY, and VITE_GOOGLE_APP_ID, then restart the app.', clientMissing: 'Google Identity Services has not loaded. Check your connection and reload.', pickerMissing: 'Google Picker has not loaded. Check your connection and reload.', pickerError: 'Could not open Google Picker. Check the Picker API key, app ID, and authorized origins.',
    authExpired: 'Google access expired. Connect again to continue.',
    saveError: 'Could not save this category to the ajustes sheet.', saved: 'Category saved to ajustes.', categoryRequired: 'Choose a category.', language: 'Language', systemLanguage: 'System language',
    groupExpense: 'Expense', groupCard: 'Card purchase', groupIncome: 'Income', groupTransfer: 'Between accounts', groupInvestment: 'Investment', groupReserve: 'Savings',
    noData: 'Monthly totals will appear here after connecting.', noConnection: 'Connect a sheet to see your transactions.',
    rows: 'transactions', adjustmentHint: 'Category changes are written to the ajustes sheet.', disconnectedNotice: 'Disconnected. Finance data was cleared from memory.',
    chartEyebrow: 'FINANCIAL PICTURE', activityEyebrow: 'ACTIVITY',
    forgetSheet: 'Forget spreadsheet', forgottenNotice: 'The remembered spreadsheet was forgotten on this device.', oauthClosed: 'The Google sign-in window was closed or blocked. Allow pop-ups for this site and try again.', oauthError: 'Google sign-in failed. Try again, or check that your account may use this app.', sheetNoAccess: 'Finance cannot open this file with the current Google access. Choose the spreadsheet again with Google Picker.', sheetMissingTab: 'The spreadsheet needs the transacoes and contas tabs (or the older classificado tab). Choose a spreadsheet that follows the Finance workbook format.', sheetMissingHeaders: 'The transactions tab is missing these headers', loadError: 'Could not read the spreadsheet. Check your connection and try again.', createTitle: 'Create the ajustes tab?', createBody: 'This spreadsheet has no ajustes tab yet. Finance can add it with the headers transaction_id, categoria, grupo, motivo, and criado_em, then save your change there. Your other tabs are not modified.', createConfirm: 'Create and save', createCancel: 'Cancel', createDeclined: 'Nothing was saved. Finance needs the ajustes tab to store category changes.', createdNotice: 'Created the ajustes tab and saved the category.', setupNote: 'Expected tab: classificado. The ajustes tab is created, with your confirmation, the first time you save a change.',
    continue: 'Continue',
    settings: 'Settings', navSettings: 'Settings', dismiss: 'Dismiss', spreadsheet: 'Spreadsheet',
    filters: 'Filters', clearFilters: 'Clear filters', showResults: 'Show results', removeFilter: 'Remove filter', pending: 'Unsaved', transactionDetails: 'Transaction details', closeSheet: 'Close', loadMore: 'Load more', discard: 'Discard changes', summaryHint: 'Net balance for the selected period',
    // Classification
    toReview: 'To review', reviewBadge: 'Review', sourceTitle: 'Why this category', sourceAdjustment: 'Manual change', sourceRule: 'Rule', sourceCnae: 'Company activity (CNAE)', sourcePerson: 'Saved person', sourceFallback: 'No rule matched, needs review', sourceLegacy: 'From the spreadsheet',
    suggestion: 'Suggested from your history', useSuggestion: 'Use', applyFuture: 'Also apply to future and similar transactions', matchDescription: 'Description equals', matchDocument: 'Counterparty document equals', ruleSaved: 'Saved, and a rule was added to regras.', ruleSaveError: 'The category was saved, but the rule could not be added to regras.',
    select: 'Select', selectDone: 'Done', selectAll: 'Select all shown', selectRow: 'Select transaction', selectedCount: 'selected', classifySelected: 'Classify', batchTitle: 'Classify selected transactions', batchRule: 'Also create a rule for this description', batchSaved: 'transactions updated in ajustes.', exportCsv: 'Export CSV', csvBank: 'Bank', csvAccount: 'Account', csvSource: 'Source', csvMerchant: 'Merchant', matchMerchant: 'Merchant equals',
    // Planning
    planning: 'Planning', planningEyebrow: 'PLANNING', noPlanningData: 'Connect a sheet to plan ahead.',
    budgets: 'Monthly budgets', budgetsHint: 'Spending this calendar month against your limits', budgetAdd: 'Set a budget', budgetEdit: 'Edit budget', budgetCategory: 'Category', budgetLimit: 'Monthly limit', budgetSave: 'Save budget', budgetRemove: 'Remove budget',
    budgetSaved: 'Budget saved to orcamentos.', budgetRemoved: 'Budget removed.', budgetCreated: 'Created the orcamentos tab and saved the budget.', budgetCreateDeclined: 'Nothing was saved. Finance needs the orcamentos tab to store budgets.', budgetInvalid: 'Enter a category and a limit above zero.',
    budgetCreateTitle: 'Create the orcamentos tab?', budgetCreateBody: 'This spreadsheet has no orcamentos tab yet. Finance can add it with the headers categoria, limite, and criado_em, then save your budget there. Your other tabs are not modified.', budgetEmpty: 'No budgets yet. Set a monthly limit for a spending category to follow it here.',
    budgetOk: 'On track', budgetNear: 'Near the limit', budgetOver: 'Over the limit', budgetSpent: 'Spent', budgetOf: 'of', budgetProjected: 'Projected', budgetTotal: 'Total', budgetUnbudgeted: 'Spending without a budget', budgetDay: 'Day', budgetLeft: 'Left', budgetOverBy: 'Over by', budgetRowHint: 'Tap to edit',
    recurring: 'Recurring and subscriptions', recurringHint: 'Charges that repeat every month, found in all your loaded history', recurringEmpty: 'No monthly charges found yet. A charge needs at least three months of history.', recurringTypical: 'Typical', recurringLast: 'Last', recurringNext: 'Next', recurringMonthly: 'Per month', recurringYearly: 'Per year', priceChanged: 'Price changed', monthsSeen: 'months',
    installments: 'Installments and future bills', installmentsHint: 'Purchases still being paid and what they add to the coming months', installmentsEmpty: 'No installment purchases in progress.', installmentsPurchases: 'Active purchases', installmentsOf: 'of', installmentsLeft: 'left', installmentsMonths: 'Coming months', installmentsRemaining: 'Still to pay', installmentsNext: 'Next', installmentsDue: 'due',
    // Overview insights
    insightsEyebrow: 'INSIGHTS', deltaNew: 'new', deltaPrevious: 'vs previous period', deltaAverage: 'vs average of 3 periods',
    uncategorized: 'Uncategorized', spendingByCategory: 'Spending by category', categoryHint: 'Tap a category to see its transactions.', noSpending: 'No spending in this period.',
    showAll: 'Show all', showLess: 'Show less', spendingByBank: 'Spending by bank', topDestinations: 'Where the money goes', showTable: 'Show as table',
    dailySpending: 'Daily spending', heatNone: 'no spending', heatLast12: 'Last 12 months', heatLess: 'Less', heatMore: 'More',
    flowTitle: 'Money flow', flowOther: 'Other', flowReserveOut: 'Savings withdrawn', flowInvestedOut: 'Investments withdrawn', flowDeficit: 'Deficit', flowTotal: 'Total', flowLeft: 'Unallocated',
    flowFrom: 'From', flowTo: 'To', noFlow: 'No money moved in this period.', flowCameIn: 'Came in', flowWentTo: 'Where it went',
    analysisViews: 'Chart views', tabMonthly: 'Monthly', tabCategories: 'Categories', tabBanks: 'Banks', tabDaily: 'Daily', tabDestinations: 'Destinations', tabFlow: 'Flow',
    periodSpending: 'Total spending', otherDestinations: 'Other destinations', excessRefunds: 'Refunds beyond purchases', flowRefunds: 'Refunds', negativeValue: 'negative',
    // Card accounting
    chooseCategory: 'Choose a category', sourceBillPayment: 'Card bill payment, purchases already counted', sourceBillUncovered: 'Card bill payment without imported purchases, counted as spending', sourceCardCredit: 'Card cashback or points, not counted', sourceCardReturn: 'Card refund', sourceRefund: 'Refund, deducted from spending',
    // Own-account transfers
    transferDetails: 'Transfer details', billPaymentDetails: 'Card bill payment details', transferDescription: 'Transfer between accounts', billPaymentDescription: 'Card bill payment', transferName: '{description}, from {from} to {to}', transferOut: 'Money out', transferIn: 'Money in', editOnlyThis: 'Edit only this one', backToTransfer: 'Back to the transfer', batchTransferHint: 'A transfer between your accounts is selected, so only categories that are neither income nor spending are offered.',
    // Transaction details
    detailCounterparty: 'Counterparty', detailDocument: 'Counterparty document', detailType: 'Operation type', detailCard: 'Card ending in', detailInstallment: 'Installment', detailBillDue: 'Bill due date', detailRefund: 'Refund', detailRefundValue: 'Deducted from spending', detailId: 'Transaction ID',
  },
  pt: {
    title: 'Suas finanças em foco', metaDescription: 'Uma visão privada das suas finanças, com dados da sua planilha Google.', brandLabel: 'Finance da PLUNZ', personalLabel: 'FINANÇAS PESSOAIS', skipContent: 'Pular para o conteúdo', navigation: 'Navegação principal', overview: 'Visão geral', transactions: 'Transações', connected: 'Google Sheets conectado', disconnected: 'Desconectado',
    connect: 'Entrar com Google', selectSheet: 'Escolher planilha', chooseAnother: 'Escolher outra planilha', connectedTo: 'Conectado a', selectedSheet: 'Planilha selecionada', disconnect: 'Desconectar', refresh: 'Atualizar', updated: 'Atualizado', entries: 'Entradas', expenses: 'Gastos', invested: 'Investido', investedPeriod: 'Investido no período', net: 'Saldo líquido',
    period: 'No período selecionado', presetAll: 'Tudo', preset7d: '7 dias', preset30d: '30 dias', presetMonth: 'Este mês', presetLastMonth: 'Mês passado', preset90d: '90 dias', presetYear: 'Este ano', periodGroup: 'Período', dateFrom: 'De', dateTo: 'Até', since: 'Desde', until: 'Até', allTime: 'Todo o período', netHint: 'Entradas menos gastos; exclui transferências, reservas e investimentos', monthly: 'Entradas e gastos por mês', activity: 'Movimentações recentes', search: 'Buscar descrição ou banco',
    allCategories: 'Todas as categorias', allAccounts: 'Todos os bancos', banks: 'Bancos', bankPickerLabel: 'Filtrar por banco', description: 'Descrição', date: 'Data', account: 'Banco', amount: 'Valor', category: 'Categoria', group: 'Grupo', save: 'Salvar', saving: 'Salvando',
    noRows: 'Nenhuma transação corresponde a esses filtros.', setupTitle: 'Conecte sua planilha privada', setupBody: 'Entre com o Google e escolha uma planilha. O Finance acessa somente o arquivo que você selecionar.', remember: 'Lembrar esta planilha neste dispositivo', consent: 'Entrar e escolher uma planilha', privacy: 'Seus dados financeiros ficam só na memória. O token de acesso fica nesta aba até expirar. O Finance não envia nenhum dos dois a um servidor PLUNZ.',
    configMissing: 'Adicione VITE_GOOGLE_CLIENT_ID, VITE_GOOGLE_API_KEY e VITE_GOOGLE_APP_ID e reinicie o app.', clientMissing: 'O Google Identity Services não carregou. Verifique sua conexão e recarregue a página.', pickerMissing: 'O Google Picker não carregou. Verifique sua conexão e recarregue a página.', pickerError: 'Não foi possível abrir o Google Picker. Confira a chave da API, o ID do projeto e as origens autorizadas.',
    authExpired: 'O acesso ao Google expirou. Conecte novamente para continuar.',
    saveError: 'Não foi possível salvar a categoria na aba ajustes.', saved: 'Categoria salva em ajustes.', categoryRequired: 'Escolha uma categoria.', language: 'Idioma', systemLanguage: 'Idioma do sistema',
    groupExpense: 'Gasto', groupCard: 'Compra no cartão', groupIncome: 'Entrada', groupTransfer: 'Entre contas', groupInvestment: 'Investimento', groupReserve: 'Reserva',
    noData: 'Os totais mensais aparecerão após conectar.', noConnection: 'Conecte uma planilha para ver as transações.',
    rows: 'transações', adjustmentHint: 'As alterações de categoria são gravadas na aba ajustes.', disconnectedNotice: 'Desconectado. Os dados financeiros foram removidos da memória.',
    chartEyebrow: 'VISÃO FINANCEIRA', activityEyebrow: 'MOVIMENTAÇÕES',
    forgetSheet: 'Esquecer planilha', forgottenNotice: 'A planilha lembrada foi esquecida neste dispositivo.', oauthClosed: 'A janela de login do Google foi fechada ou bloqueada. Permita pop-ups neste site e tente de novo.', oauthError: 'Falha no login com o Google. Tente de novo ou confira se sua conta pode usar este app.', sheetNoAccess: 'O Finance não consegue abrir este arquivo com o acesso Google atual. Escolha a planilha de novo pelo Google Picker.', sheetMissingTab: 'A planilha precisa das abas transacoes e contas (ou da aba antiga classificado). Escolha uma planilha no formato do Finance.', sheetMissingHeaders: 'A aba de transações não tem estes cabeçalhos', loadError: 'Não foi possível ler a planilha. Confira sua conexão e tente de novo.', createTitle: 'Criar a aba ajustes?', createBody: 'Esta planilha ainda não tem a aba ajustes. O Finance pode criá-la com os cabeçalhos transaction_id, categoria, grupo, motivo e criado_em e salvar sua alteração nela. As outras abas não são modificadas.', createConfirm: 'Criar e salvar', createCancel: 'Cancelar', createDeclined: 'Nada foi salvo. O Finance precisa da aba ajustes para guardar as mudanças de categoria.', createdNotice: 'Aba ajustes criada e categoria salva.', setupNote: 'Aba esperada: classificado. A aba ajustes é criada, com a sua confirmação, na primeira vez que você salvar uma alteração.',
    continue: 'Continuar',
    settings: 'Configurações', navSettings: 'Ajustes', dismiss: 'Fechar', spreadsheet: 'Planilha',
    filters: 'Filtros', clearFilters: 'Limpar filtros', showResults: 'Ver resultados', removeFilter: 'Remover filtro', pending: 'Não salvo', transactionDetails: 'Detalhes da movimentação', closeSheet: 'Fechar', loadMore: 'Carregar mais', discard: 'Descartar alterações', summaryHint: 'Saldo líquido no período selecionado',
    // Classification
    toReview: 'Para revisar', reviewBadge: 'Revisar', sourceTitle: 'Por que esta categoria', sourceAdjustment: 'Alteração manual', sourceRule: 'Regra', sourceCnae: 'Atividade da empresa (CNAE)', sourcePerson: 'Pessoa cadastrada', sourceFallback: 'Nenhuma regra atendeu, precisa de revisão', sourceLegacy: 'Da planilha',
    suggestion: 'Sugestão do seu histórico', useSuggestion: 'Usar', applyFuture: 'Aplicar também a transações futuras e parecidas', matchDescription: 'Descrição igual a', matchDocument: 'Documento da contraparte igual a', ruleSaved: 'Salvo, e uma regra foi adicionada em regras.', ruleSaveError: 'A categoria foi salva, mas não foi possível adicionar a regra em regras.',
    select: 'Selecionar', selectDone: 'Concluir', selectAll: 'Selecionar todas as exibidas', selectRow: 'Selecionar transação', selectedCount: 'selecionadas', classifySelected: 'Classificar', batchTitle: 'Classificar transações selecionadas', batchRule: 'Criar também uma regra para esta descrição', batchSaved: 'transações atualizadas em ajustes.', exportCsv: 'Exportar CSV', csvBank: 'Banco', csvAccount: 'Conta', csvSource: 'Origem', csvMerchant: 'Estabelecimento', matchMerchant: 'Estabelecimento igual a',
    // Planning
    planning: 'Planejamento', planningEyebrow: 'PLANEJAMENTO', noPlanningData: 'Conecte uma planilha para planejar.',
    budgets: 'Orçamentos mensais', budgetsHint: 'Gastos deste mês contra os seus limites', budgetAdd: 'Definir orçamento', budgetEdit: 'Editar orçamento', budgetCategory: 'Categoria', budgetLimit: 'Limite mensal', budgetSave: 'Salvar orçamento', budgetRemove: 'Remover orçamento',
    budgetSaved: 'Orçamento salvo em orcamentos.', budgetRemoved: 'Orçamento removido.', budgetCreated: 'Aba orcamentos criada e orçamento salvo.', budgetCreateDeclined: 'Nada foi salvo. O Finance precisa da aba orcamentos para guardar os orçamentos.', budgetInvalid: 'Informe uma categoria e um limite maior que zero.',
    budgetCreateTitle: 'Criar a aba orcamentos?', budgetCreateBody: 'Esta planilha ainda não tem a aba orcamentos. O Finance pode criá-la com os cabeçalhos categoria, limite e criado_em e salvar seu orçamento nela. As outras abas não são modificadas.', budgetEmpty: 'Nenhum orçamento ainda. Defina um limite mensal para uma categoria de gasto e acompanhe aqui.',
    budgetOk: 'Dentro do previsto', budgetNear: 'Perto do limite', budgetOver: 'Acima do limite', budgetSpent: 'Gasto', budgetOf: 'de', budgetProjected: 'Projeção', budgetTotal: 'Total', budgetUnbudgeted: 'Gastos sem orçamento', budgetDay: 'Dia', budgetLeft: 'Resta', budgetOverBy: 'Excedeu', budgetRowHint: 'Toque para editar',
    recurring: 'Recorrentes e assinaturas', recurringHint: 'Cobranças que se repetem todo mês, achadas em todo o histórico carregado', recurringEmpty: 'Nenhuma cobrança mensal encontrada ainda. É preciso ao menos três meses de histórico.', recurringTypical: 'Típico', recurringLast: 'Última', recurringNext: 'Próxima', recurringMonthly: 'Por mês', recurringYearly: 'Por ano', priceChanged: 'Preço mudou', monthsSeen: 'meses',
    installments: 'Parcelas e faturas futuras', installmentsHint: 'Compras ainda em pagamento e o que elas somam nos próximos meses', installmentsEmpty: 'Nenhuma compra parcelada em andamento.', installmentsPurchases: 'Compras ativas', installmentsOf: 'de', installmentsLeft: 'restantes', installmentsMonths: 'Próximos meses', installmentsRemaining: 'Falta pagar', installmentsNext: 'Próxima', installmentsDue: 'vence',
    // Overview insights
    insightsEyebrow: 'INSIGHTS', deltaNew: 'novo', deltaPrevious: 'vs período anterior', deltaAverage: 'vs média de 3 períodos',
    uncategorized: 'Sem categoria', spendingByCategory: 'Gastos por categoria', categoryHint: 'Toque em uma categoria para ver as transações.', noSpending: 'Sem gastos neste período.',
    showAll: 'Ver todas', showLess: 'Ver menos', spendingByBank: 'Gastos por banco', topDestinations: 'Para onde vai o dinheiro', showTable: 'Ver como tabela',
    dailySpending: 'Gastos por dia', heatNone: 'sem gastos', heatLast12: 'Últimos 12 meses', heatLess: 'Menos', heatMore: 'Mais',
    flowTitle: 'Fluxo do dinheiro', flowOther: 'Outros', flowReserveOut: 'Reserva retirada', flowInvestedOut: 'Investimentos resgatados', flowDeficit: 'Déficit', flowTotal: 'Total', flowLeft: 'Sem destino',
    flowFrom: 'De', flowTo: 'Para', noFlow: 'Nenhum dinheiro se moveu neste período.', flowCameIn: 'Entrou', flowWentTo: 'Para onde foi',
    analysisViews: 'Visões dos gráficos', tabMonthly: 'Mensal', tabCategories: 'Categorias', tabBanks: 'Bancos', tabDaily: 'Diário', tabDestinations: 'Destinos', tabFlow: 'Fluxo',
    periodSpending: 'Total de gastos', otherDestinations: 'Outros destinos', excessRefunds: 'Estornos acima das compras', flowRefunds: 'Estornos', negativeValue: 'negativo',
    // Card accounting
    chooseCategory: 'Escolha uma categoria', sourceBillPayment: 'Pagamento de fatura, compras já contadas', sourceBillUncovered: 'Pagamento de fatura sem compras importadas, contado como gasto', sourceCardCredit: 'Cashback ou pontos do cartão, não contado', sourceCardReturn: 'Estorno no cartão', sourceRefund: 'Estorno, descontado dos gastos',
    // Own-account transfers
    transferDetails: 'Detalhes da transferência', billPaymentDetails: 'Detalhes do pagamento de fatura', transferDescription: 'Transferência entre contas', billPaymentDescription: 'Pagamento de fatura', transferName: '{description}, de {from} para {to}', transferOut: 'Saída', transferIn: 'Entrada', editOnlyThis: 'Editar só esta', backToTransfer: 'Voltar à transferência', batchTransferHint: 'Há uma transferência entre suas contas na seleção, então só aparecem categorias que não são entrada nem gasto.',
    // Transaction details
    detailCounterparty: 'Contraparte', detailDocument: 'Documento da contraparte', detailType: 'Tipo de operação', detailCard: 'Final do cartão', detailInstallment: 'Parcela', detailBillDue: 'Vencimento da fatura', detailRefund: 'Estorno', detailRefundValue: 'Descontado dos gastos', detailId: 'ID da movimentação',
  },
  es: {
    title: 'Tus finanzas, en foco', metaDescription: 'Una vista privada de tus finanzas, con datos de tu hoja de Google.', brandLabel: 'Finance de PLUNZ', personalLabel: 'FINANZAS PERSONALES', skipContent: 'Ir al contenido', navigation: 'Navegación principal', overview: 'Resumen', transactions: 'Transacciones', connected: 'Google Sheets conectado', disconnected: 'Desconectado',
    connect: 'Iniciar sesión con Google', selectSheet: 'Elegir una hoja', chooseAnother: 'Elegir otra hoja', connectedTo: 'Conectado a', selectedSheet: 'Hoja seleccionada', disconnect: 'Desconectar', refresh: 'Actualizar', updated: 'Actualizado', entries: 'Ingresos', expenses: 'Gastos', invested: 'Invertido', investedPeriod: 'Invertido en el período', net: 'Saldo neto',
    period: 'En el período seleccionado', presetAll: 'Todo', preset7d: '7 días', preset30d: '30 días', presetMonth: 'Este mes', presetLastMonth: 'Mes pasado', preset90d: '90 días', presetYear: 'Este año', periodGroup: 'Período', dateFrom: 'Desde', dateTo: 'Hasta', since: 'Desde', until: 'Hasta', allTime: 'Todo el período', netHint: 'Ingresos menos gastos; excluye transferencias, ahorros e inversiones', monthly: 'Ingresos y gastos por mes', activity: 'Movimientos recientes', search: 'Buscar descripción o banco',
    allCategories: 'Todas las categorías', allAccounts: 'Todos los bancos', banks: 'Bancos', bankPickerLabel: 'Filtrar por banco', description: 'Descripción', date: 'Fecha', account: 'Banco', amount: 'Importe', category: 'Categoría', group: 'Grupo', save: 'Guardar', saving: 'Guardando',
    noRows: 'Ninguna transacción coincide con estos filtros.', setupTitle: 'Conecta tu hoja privada', setupBody: 'Inicia sesión con Google y elige una hoja. Finance solo accede al archivo que selecciones.', remember: 'Recordar esta hoja en este dispositivo', consent: 'Iniciar sesión y elegir una hoja', privacy: 'Tus datos financieros solo permanecen en memoria. El token de acceso permanece en esta pestaña hasta que caduca. Finance no envía ninguno de los dos a un servidor de PLUNZ.',
    configMissing: 'Añade VITE_GOOGLE_CLIENT_ID, VITE_GOOGLE_API_KEY y VITE_GOOGLE_APP_ID y reinicia la app.', clientMissing: 'Google Identity Services no se ha cargado. Comprueba la conexión y recarga.', pickerMissing: 'Google Picker no se ha cargado. Comprueba la conexión y recarga.', pickerError: 'No se pudo abrir Google Picker. Comprueba la clave de API, el ID del proyecto y los orígenes autorizados.',
    authExpired: 'El acceso de Google ha caducado. Vuelve a conectar para continuar.',
    saveError: 'No se pudo guardar la categoría en la pestaña ajustes.', saved: 'Categoría guardada en ajustes.', categoryRequired: 'Elige una categoría.', language: 'Idioma', systemLanguage: 'Idioma del sistema',
    groupExpense: 'Gasto', groupCard: 'Compra con tarjeta', groupIncome: 'Ingreso', groupTransfer: 'Entre cuentas', groupInvestment: 'Inversión', groupReserve: 'Ahorro',
    noData: 'Los totales mensuales aparecerán al conectar.', noConnection: 'Conecta una hoja para ver las transacciones.',
    rows: 'transacciones', adjustmentHint: 'Los cambios de categoría se escriben en la pestaña ajustes.',
    disconnectedNotice: 'Desconectado. Los datos financieros se borraron de la memoria.', chartEyebrow: 'VISTA FINANCIERA', activityEyebrow: 'MOVIMIENTOS',
    forgetSheet: 'Olvidar hoja', forgottenNotice: 'Se olvidó la hoja recordada en este dispositivo.', oauthClosed: 'La ventana de inicio de sesión de Google se cerró o fue bloqueada. Permite las ventanas emergentes en este sitio e inténtalo de nuevo.', oauthError: 'Falló el inicio de sesión con Google. Inténtalo de nuevo o comprueba que tu cuenta pueda usar esta app.', sheetNoAccess: 'Finance no puede abrir este archivo con el acceso actual de Google. Elige la hoja de nuevo con Google Picker.', sheetMissingTab: 'La hoja necesita las pestañas transacoes y contas (o la pestaña antigua classificado). Elige una hoja con el formato de Finance.', sheetMissingHeaders: 'A la pestaña de transacciones le faltan estos encabezados', loadError: 'No se pudo leer la hoja. Comprueba tu conexión e inténtalo de nuevo.', createTitle: '¿Crear la pestaña ajustes?', createBody: 'Esta hoja aún no tiene la pestaña ajustes. Finance puede crearla con los encabezados transaction_id, categoria, grupo, motivo y criado_em y guardar tu cambio allí. Las demás pestañas no se modifican.', createConfirm: 'Crear y guardar', createCancel: 'Cancelar', createDeclined: 'No se guardó nada. Finance necesita la pestaña ajustes para guardar los cambios de categoría.', createdNotice: 'Pestaña ajustes creada y categoría guardada.', setupNote: 'Pestaña esperada: classificado. La pestaña ajustes se crea, con tu confirmación, la primera vez que guardes un cambio.',
    continue: 'Continuar',
    settings: 'Configuración', navSettings: 'Ajustes', dismiss: 'Cerrar', spreadsheet: 'Hoja',
    filters: 'Filtros', clearFilters: 'Borrar filtros', showResults: 'Ver resultados', removeFilter: 'Quitar filtro', pending: 'Sin guardar', transactionDetails: 'Detalles del movimiento', closeSheet: 'Cerrar', loadMore: 'Cargar más', discard: 'Descartar cambios', summaryHint: 'Saldo neto del período seleccionado',
    // Classification
    toReview: 'Por revisar', reviewBadge: 'Revisar', sourceTitle: 'Por qué esta categoría', sourceAdjustment: 'Cambio manual', sourceRule: 'Regla', sourceCnae: 'Actividad de la empresa (CNAE)', sourcePerson: 'Persona guardada', sourceFallback: 'Ninguna regla coincidió, requiere revisión', sourceLegacy: 'De la hoja de cálculo',
    suggestion: 'Sugerencia de tu historial', useSuggestion: 'Usar', applyFuture: 'Aplicar también a transacciones futuras y similares', matchDescription: 'Descripción igual a', matchDocument: 'Documento de la contraparte igual a', ruleSaved: 'Guardado, y se añadió una regla en regras.', ruleSaveError: 'La categoría se guardó, pero no se pudo añadir la regla en regras.',
    select: 'Seleccionar', selectDone: 'Listo', selectAll: 'Seleccionar todas las mostradas', selectRow: 'Seleccionar transacción', selectedCount: 'seleccionadas', classifySelected: 'Clasificar', batchTitle: 'Clasificar transacciones seleccionadas', batchRule: 'Crear también una regla para esta descripción', batchSaved: 'transacciones actualizadas en ajustes.', exportCsv: 'Exportar CSV', csvBank: 'Banco', csvAccount: 'Cuenta', csvSource: 'Origen', csvMerchant: 'Establecimiento', matchMerchant: 'Establecimiento igual a',
    // Planning
    planning: 'Planificación', planningEyebrow: 'PLANIFICACIÓN', noPlanningData: 'Conecta una hoja para planificar.',
    budgets: 'Presupuestos mensuales', budgetsHint: 'Gastos de este mes frente a tus límites', budgetAdd: 'Definir presupuesto', budgetEdit: 'Editar presupuesto', budgetCategory: 'Categoría', budgetLimit: 'Límite mensual', budgetSave: 'Guardar presupuesto', budgetRemove: 'Quitar presupuesto',
    budgetSaved: 'Presupuesto guardado en orcamentos.', budgetRemoved: 'Presupuesto quitado.', budgetCreated: 'Pestaña orcamentos creada y presupuesto guardado.', budgetCreateDeclined: 'No se guardó nada. Finance necesita la pestaña orcamentos para guardar los presupuestos.', budgetInvalid: 'Introduce una categoría y un límite mayor que cero.',
    budgetCreateTitle: '¿Crear la pestaña orcamentos?', budgetCreateBody: 'Esta hoja aún no tiene la pestaña orcamentos. Finance puede crearla con los encabezados categoria, limite y criado_em y guardar tu presupuesto allí. Las demás pestañas no se modifican.', budgetEmpty: 'Aún no hay presupuestos. Define un límite mensual para una categoría de gasto y síguelo aquí.',
    budgetOk: 'Dentro de lo previsto', budgetNear: 'Cerca del límite', budgetOver: 'Sobre el límite', budgetSpent: 'Gastado', budgetOf: 'de', budgetProjected: 'Proyección', budgetTotal: 'Total', budgetUnbudgeted: 'Gastos sin presupuesto', budgetDay: 'Día', budgetLeft: 'Queda', budgetOverBy: 'Excedido', budgetRowHint: 'Toca para editar',
    recurring: 'Recurrentes y suscripciones', recurringHint: 'Cargos que se repiten cada mes, hallados en todo el historial cargado', recurringEmpty: 'Aún no se encontraron cargos mensuales. Hacen falta al menos tres meses de historial.', recurringTypical: 'Típico', recurringLast: 'Último', recurringNext: 'Próximo', recurringMonthly: 'Por mes', recurringYearly: 'Por año', priceChanged: 'Cambió el precio', monthsSeen: 'meses',
    installments: 'Cuotas y facturas futuras', installmentsHint: 'Compras que aún se pagan y lo que suman en los próximos meses', installmentsEmpty: 'No hay compras en cuotas en curso.', installmentsPurchases: 'Compras activas', installmentsOf: 'de', installmentsLeft: 'restantes', installmentsMonths: 'Próximos meses', installmentsRemaining: 'Falta pagar', installmentsNext: 'Próxima', installmentsDue: 'vence',
    // Overview insights
    insightsEyebrow: 'ANÁLISIS', deltaNew: 'nuevo', deltaPrevious: 'vs período anterior', deltaAverage: 'vs promedio de 3 períodos',
    uncategorized: 'Sin categoría', spendingByCategory: 'Gastos por categoría', categoryHint: 'Toca una categoría para ver sus transacciones.', noSpending: 'Sin gastos en este período.',
    showAll: 'Ver todas', showLess: 'Ver menos', spendingByBank: 'Gastos por banco', topDestinations: 'Para onde vai o dinheiro', showTable: 'Ver como tabela',
    dailySpending: 'Gastos por día', heatNone: 'sin gastos', heatLast12: 'Últimos 12 meses', heatLess: 'Menos', heatMore: 'Más',
    flowTitle: 'Flujo del dinero', flowOther: 'Otros', flowReserveOut: 'Reserva retirada', flowInvestedOut: 'Inversiones retiradas', flowDeficit: 'Déficit', flowTotal: 'Total', flowLeft: 'Sin asignar',
    flowFrom: 'De', flowTo: 'A', noFlow: 'No se movió dinero en este período.', flowCameIn: 'Entró', flowWentTo: 'A dónde fue',
    analysisViews: 'Vistas de gráficos', tabMonthly: 'Mensual', tabCategories: 'Categorías', tabBanks: 'Bancos', tabDaily: 'Diario', tabDestinations: 'Destinos', tabFlow: 'Flujo',
    periodSpending: 'Total de gastos', otherDestinations: 'Otros destinos', excessRefunds: 'Reembolsos por encima de las compras', flowRefunds: 'Reembolsos', negativeValue: 'negativo',
    // Card accounting
    chooseCategory: 'Elige una categoría', sourceBillPayment: 'Pago de la tarjeta, compras ya contadas', sourceBillUncovered: 'Pago de la tarjeta sin compras importadas, contado como gasto', sourceCardCredit: 'Cashback o puntos de la tarjeta, no contado', sourceCardReturn: 'Reembolso en la tarjeta', sourceRefund: 'Reembolso, descontado de los gastos',
    // Own-account transfers
    transferDetails: 'Detalles de la transferencia', billPaymentDetails: 'Detalles del pago de tarjeta', transferDescription: 'Transferencia entre cuentas', billPaymentDescription: 'Pago de tarjeta', transferName: '{description}, de {from} a {to}', transferOut: 'Salida', transferIn: 'Entrada', editOnlyThis: 'Editar solo esta', backToTransfer: 'Volver a la transferencia', batchTransferHint: 'Hay una transferencia entre tus cuentas en la selección, así que solo aparecen categorías que no son ingreso ni gasto.',
    // Transaction details
    detailCounterparty: 'Contraparte', detailDocument: 'Documento de la contraparte', detailType: 'Tipo de operación', detailCard: 'Terminación de la tarjeta', detailInstallment: 'Cuota', detailBillDue: 'Vencimiento de la factura', detailRefund: 'Reembolso', detailRefundValue: 'Descontado de los gastos', detailId: 'ID del movimiento',
  },
} as const;

export type Key = keyof typeof translations.en;

export function detectLocale(tags: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages): Locale {
  for (const tag of tags) {
    const base = tag.trim().toLowerCase().split(/[-_]/)[0];
    if (base === 'en' || base === 'pt' || base === 'es') return base;
  }
  return 'en';
}

export function useLocale() {
  const [preference, setPreference] = createSignal<Preference>(readPreference());
  const [systemLocale, setSystemLocale] = createSignal<Locale>(detectLocale());
  const locale = () => preference() === 'system' ? systemLocale() : preference() as Locale;
  const t = (key: Key) => translations[locale()][key];
  const changeLanguage = (value: Preference) => { setPreference(value); savePreference(value); };
  const refresh = () => { setSystemLocale(detectLocale()); setPreference(readPreference()); };
  createEffect(
    () => ({ lang: locale(), description: t('metaDescription') }),
    ({ lang, description }) => {
      document.documentElement.lang = lang;
      document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    },
  );
  onSettled(() => {
    window.addEventListener('languagechange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('languagechange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  });
  return { locale, preference, t, changeLanguage };
}
