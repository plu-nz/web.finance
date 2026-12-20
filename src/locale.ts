import { createEffect, createSignal, onSettled } from 'solid-js';
import { readPreference, savePreference, type Preference } from './locale-preference';

export type Locale = Exclude<Preference, 'system'>;
const translations = {
  en: {
    title: 'Your money, in focus', metaDescription: 'A private view of your finances, powered by your Google Sheet.', brandLabel: 'Finance by PLUNZ', personalLabel: 'PERSONAL FINANCE', skipContent: 'Skip to content', navigation: 'Primary navigation', overview: 'Overview', transactions: 'Transactions', connected: 'Google Sheets connected', disconnected: 'Not connected',
    connect: 'Sign in with Google', selectSheet: 'Choose a spreadsheet', chooseAnother: 'Choose another spreadsheet', connectedTo: 'Connected to', selectedSheet: 'Selected spreadsheet', disconnect: 'Disconnect', refresh: 'Refresh', updated: 'Updated', entries: 'Income', expenses: 'Expenses', net: 'Net balance', count: 'Transactions',
    period: 'For the selected period', netHint: 'Income minus spending; excludes transfers, savings, and investments', monthly: 'Income and spending by month', activity: 'Recent activity', search: 'Search description or bank',
    allMonths: 'All months', allCategories: 'All categories', allAccounts: 'All accounts', description: 'Description', date: 'Date', account: 'Account', amount: 'Amount', category: 'Category', group: 'Group', save: 'Save', saving: 'Saving',
    noRows: 'No transactions match these filters.', setupTitle: 'Connect your private spreadsheet', setupBody: 'Sign in with Google and choose a spreadsheet. Finance can access only the file you select.', remember: 'Remember this spreadsheet on this device', consent: 'Sign in and choose a spreadsheet', privacy: 'The access token and finance data stay in this browser session. Finance does not upload them to a PLUNZ server.',
    configMissing: 'Add VITE_GOOGLE_CLIENT_ID, VITE_GOOGLE_API_KEY, and VITE_GOOGLE_APP_ID, then restart the app.', clientMissing: 'Google Identity Services has not loaded. Check your connection and reload.', pickerMissing: 'Google Picker has not loaded. Check your connection and reload.', pickerError: 'Could not open Google Picker. Check the Picker API key, app ID, and authorized origins.',
    authExpired: 'Google access expired. Connect again to continue.', loadError: 'Could not read the spreadsheet. Check the selected file, sheet names, headers, and Google access.',
    saveError: 'Could not save this category to the ajustes sheet.', saved: 'Category saved to ajustes.', categoryRequired: 'Enter a category.', language: 'Language', systemLanguage: 'System language',
    groupExpense: 'Expense', groupCard: 'Card purchase', groupIncome: 'Income', groupTransfer: 'Between accounts', groupInvestment: 'Investment', groupReserve: 'Savings',
    noData: 'Monthly totals will appear here after connecting.', noConnection: 'Connect a sheet to see your transactions.', partial: 'Showing the first 250 transactions. Refine the filters to see other results.',
    rows: 'transactions', adjustmentHint: 'Category changes are written to the ajustes sheet.', setupNote: 'Expected tabs: classificado and ajustes.', disconnectedNotice: 'Disconnected. Finance data was cleared from memory.',
    chartEyebrow: 'FINANCIAL PICTURE', activityEyebrow: 'ACTIVITY',
  },
  pt: {
    title: 'Suas finanças em foco', metaDescription: 'Uma visão privada das suas finanças, com dados da sua planilha Google.', brandLabel: 'Finance da PLUNZ', personalLabel: 'FINANÇAS PESSOAIS', skipContent: 'Pular para o conteúdo', navigation: 'Navegação principal', overview: 'Visão geral', transactions: 'Transações', connected: 'Google Sheets conectado', disconnected: 'Desconectado',
    connect: 'Entrar com Google', selectSheet: 'Escolher planilha', chooseAnother: 'Escolher outra planilha', connectedTo: 'Conectado a', selectedSheet: 'Planilha selecionada', disconnect: 'Desconectar', refresh: 'Atualizar', updated: 'Atualizado', entries: 'Entradas', expenses: 'Gastos', net: 'Saldo líquido', count: 'Transações',
    period: 'No período selecionado', netHint: 'Entradas menos gastos; exclui transferências, reservas e investimentos', monthly: 'Entradas e gastos por mês', activity: 'Movimentações recentes', search: 'Buscar descrição ou banco',
    allMonths: 'Todos os meses', allCategories: 'Todas as categorias', allAccounts: 'Todos os bancos', description: 'Descrição', date: 'Data', account: 'Banco', amount: 'Valor', category: 'Categoria', group: 'Grupo', save: 'Salvar', saving: 'Salvando',
    noRows: 'Nenhuma transação corresponde a esses filtros.', setupTitle: 'Conecte sua planilha privada', setupBody: 'Entre com o Google e escolha uma planilha. O Finance acessa somente o arquivo que você selecionar.', remember: 'Lembrar esta planilha neste dispositivo', consent: 'Entrar e escolher uma planilha', privacy: 'O token e os dados financeiros ficam nesta sessão do navegador. O Finance não os envia a um servidor PLUNZ.',
    configMissing: 'Adicione VITE_GOOGLE_CLIENT_ID, VITE_GOOGLE_API_KEY e VITE_GOOGLE_APP_ID e reinicie o app.', clientMissing: 'O Google Identity Services não carregou. Verifique sua conexão e recarregue a página.', pickerMissing: 'O Google Picker não carregou. Verifique sua conexão e recarregue a página.', pickerError: 'Não foi possível abrir o Google Picker. Confira a chave da API, o ID do projeto e as origens autorizadas.',
    authExpired: 'O acesso ao Google expirou. Conecte novamente para continuar.', loadError: 'Não foi possível ler a planilha. Confira o arquivo selecionado, nomes das abas, cabeçalhos e acesso Google.',
    saveError: 'Não foi possível salvar a categoria na aba ajustes.', saved: 'Categoria salva em ajustes.', categoryRequired: 'Digite uma categoria.', language: 'Idioma', systemLanguage: 'Idioma do sistema',
    groupExpense: 'Gasto', groupCard: 'Compra no cartão', groupIncome: 'Entrada', groupTransfer: 'Entre contas', groupInvestment: 'Investimento', groupReserve: 'Reserva',
    noData: 'Os totais mensais aparecerão após conectar.', noConnection: 'Conecte uma planilha para ver as transações.', partial: 'Mostrando as 250 primeiras transações. Refine os filtros para ver outros resultados.',
    rows: 'transações', adjustmentHint: 'As alterações de categoria são gravadas na aba ajustes.', setupNote: 'Abas esperadas: classificado e ajustes.', disconnectedNotice: 'Desconectado. Os dados financeiros foram removidos da memória.',
    chartEyebrow: 'VISÃO FINANCEIRA', activityEyebrow: 'MOVIMENTAÇÕES',
  },
  es: {
    title: 'Tus finanzas, en foco', metaDescription: 'Una vista privada de tus finanzas, con datos de tu hoja de Google.', brandLabel: 'Finance de PLUNZ', personalLabel: 'FINANZAS PERSONALES', skipContent: 'Ir al contenido', navigation: 'Navegación principal', overview: 'Resumen', transactions: 'Transacciones', connected: 'Google Sheets conectado', disconnected: 'Desconectado',
    connect: 'Iniciar sesión con Google', selectSheet: 'Elegir una hoja', chooseAnother: 'Elegir otra hoja', connectedTo: 'Conectado a', selectedSheet: 'Hoja seleccionada', disconnect: 'Desconectar', refresh: 'Actualizar', updated: 'Actualizado', entries: 'Ingresos', expenses: 'Gastos', net: 'Saldo neto', count: 'Transacciones',
    period: 'En el período seleccionado', netHint: 'Ingresos menos gastos; excluye transferencias, ahorros e inversiones', monthly: 'Ingresos y gastos por mes', activity: 'Movimientos recientes', search: 'Buscar descripción o banco',
    allMonths: 'Todos los meses', allCategories: 'Todas las categorías', allAccounts: 'Todos los bancos', description: 'Descripción', date: 'Fecha', account: 'Banco', amount: 'Importe', category: 'Categoría', group: 'Grupo', save: 'Guardar', saving: 'Guardando',
    noRows: 'Ninguna transacción coincide con estos filtros.', setupTitle: 'Conecta tu hoja privada', setupBody: 'Inicia sesión con Google y elige una hoja. Finance solo accede al archivo que selecciones.', remember: 'Recordar esta hoja en este dispositivo', consent: 'Iniciar sesión y elegir una hoja', privacy: 'El token y los datos financieros permanecen en esta sesión del navegador. Finance no los envía a un servidor de PLUNZ.',
    configMissing: 'Añade VITE_GOOGLE_CLIENT_ID, VITE_GOOGLE_API_KEY y VITE_GOOGLE_APP_ID y reinicia la app.', clientMissing: 'Google Identity Services no se ha cargado. Comprueba la conexión y recarga.', pickerMissing: 'Google Picker no se ha cargado. Comprueba la conexión y recarga.', pickerError: 'No se pudo abrir Google Picker. Comprueba la clave de API, el ID del proyecto y los orígenes autorizados.',
    authExpired: 'El acceso de Google ha caducado. Vuelve a conectar para continuar.', loadError: 'No se pudo leer la hoja. Comprueba el archivo elegido, nombres de pestañas, encabezados y acceso de Google.',
    saveError: 'No se pudo guardar la categoría en la pestaña ajustes.', saved: 'Categoría guardada en ajustes.', categoryRequired: 'Introduce una categoría.', language: 'Idioma', systemLanguage: 'Idioma del sistema',
    groupExpense: 'Gasto', groupCard: 'Compra con tarjeta', groupIncome: 'Ingreso', groupTransfer: 'Entre cuentas', groupInvestment: 'Inversión', groupReserve: 'Ahorro',
    noData: 'Los totales mensuales aparecerán al conectar.', noConnection: 'Conecta una hoja para ver las transacciones.', partial: 'Se muestran las primeras 250 transacciones. Ajusta los filtros para ver otros resultados.',
    rows: 'transacciones', adjustmentHint: 'Los cambios de categoría se escriben en la pestaña ajustes.', setupNote: 'Pestañas esperadas: classificado y ajustes.',
    disconnectedNotice: 'Desconectado. Los datos financieros se borraron de la memoria.', chartEyebrow: 'VISTA FINANCIERA', activityEyebrow: 'MOVIMIENTOS',
  },
} as const;

type Key = keyof typeof translations.en;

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
