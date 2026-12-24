'use strict';

const ebCategories = ['Materijal i roba', 'Softver i pretplate', 'Zakup i režije', 'Porezi i doprinosi', 'Prevoz', 'Naknade banke', 'Zarade', 'Dobavljači', 'Ostali troškovi', 'Interni prenos', 'Podizanje gotovine'];
const ebExpense = category => category && !['Interni prenos', 'Podizanje gotovine'].includes(category);
const ebDocKinds = ['Ugovor o saradnji', 'Ponuda', 'Ugovor o radu', 'Aneks ugovora', 'Ostalo'];
const ebPaymentKinds = ['Gotovina', 'Platna kartica', 'Prenos na račun', 'Instant plaćanje', 'Ostalo'];
const ebRule = EBoxDomain;
let ebWorkspace = '';
let ebView = {};
function ebEmptyState(company = {}) {
  return { partners: [], entries: [], statements: [], cashExpenses: [], receipts: [], employees: [], archive: [],
    items: [], cashiers: [], fiscal: {}, company, supplierInvoices: [], turnoverAdjustments: [], paymentSections: [] };
}
function ebState() {
  if (ebWorkspace !== workspace) { ebWorkspace = workspace; ebView = {}; }
  if (db.ebox) {
    db.ebox.supplierInvoices ??= [];
    db.ebox.turnoverAdjustments ??= [];
    db.ebox.paymentSections ??= [];
    return db.ebox;
  }
  const data = ebEmptyState();
  if (workspace === 'sever') {
    data.partners = [
      { id: 'p-kadar', name: 'Studio Kadar', type: 'Kupac', accounts: ['990000000000001001'], pib: '', registry: '' },
      { id: 'p-forma', name: 'Radionica Forma', type: 'Kupac i dobavljač', accounts: ['990000000000001002'], pib: '', registry: '' }
    ];
    data.items = [{ id: 'item-design', name: 'Dizajn i priprema', price: 12000 }, { id: 'item-consult', name: 'Konsultacije', price: 6000 }];
    const today = dateOffset(-1);
    const dates = [today, ebRule.monthShift(today, -1), ebRule.monthShift(today, -3), ebRule.monthShift(today, -6), ebRule.monthShift(today, -10)];
    [32000, 420000, 780000, 1120000, 520000].forEach((amount, index) => {
      const id = 'eb-seed-' + index;
      data.statements.push({ id, number: String(dates[index].replaceAll('-', '')), date: dates[index], bank: 'Demo banka', account: '990000000000001010' });
      data.entries.push({ id: id + '-in', statement: id, date: dates[index], amount, direction: 'in',
        partner: index === 0 ? 'p-kadar' : '', invoice: index === 0 && db.invoices.some(i => i.id === 'invoice-1' && !i.paid) ? 'invoice-1' : '', reviewed: index !== 0,
        description: index === 0 ? 'Delimična naplata računa' : 'Istorijski priliv' });
    });
    data.entries.push({ id: 'eb-seed-out', statement: 'eb-seed-0', date: today, direction: 'out', amount: 6800, category: 'Softver i pretplate', description: 'Mesečna pretplata' });
  }
  db.ebox = data;
  return data;
}
const ebOption = (value, label, selected) => '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>';
const ebOptions = (values, selected) => values.map(value => ebOption(value, value, selected)).join('');
const ebField = (label, name, attributes = '') => '<label>' + label + '<input name="' + name + '" ' + attributes + '></label>';
const ebSelect = (label, name, options, attributes = '') => '<label>' + label + '<select name="' + name + '" ' + attributes + '>' + options + '</select></label>';
const ebValue = value => 'value="' + esc(value) + '"';
const ebBtn = (label, action, id = '', style = 'small') => buttons(label, 'eb-' + action, { style, data: dataId(id) });
const ebPage = (label, key) => '<button class="button small" type="button" data-page="' + key + '">' + esc(label) + '</button>';
const ebRow = cells => '<tr>' + cells.map(cell => '<td>' + cell + '</td>').join('') + '</tr>';
const ebTable = (labels, rows, empty = 'Nema stavki za prikaz.') => rows.length ?
  '<div class="table-wrap eb-table"><table><thead><tr>' + labels.map(label => '<th scope="col">' + label + '</th>').join('') + '</tr></thead><tbody>' +
  rows.join('') + '</tbody></table></div>' : '<p class="empty">' + esc(empty) + '</p>';
const ebCard = (title, body, actions = '') => '<section class="card eb-panel"><div class="card-head"><h2>' + title + '</h2>' + actions + '</div>' + body + '</section>';
const ebBadge = (label, tone = 'neutral') => '<span class="badge ' + tone + '">' + esc(label) + '</span>';
const ebTiles = entries => '<div class="eb-tiles">' + entries.map(([label, value, help]) => '<section class="eb-tile"><small>' + esc(label) +
  '</small><strong>' + esc(value) + '</strong>' + (help ? '<small>' + esc(help) + '</small>' : '') + '</section>').join('') + '</div>';
const ebActions = (...html) => '<div class="form-actions eb-actions">' + html.join('') + '</div>';
const ebTabs = (name, options, current) => '<div class="eb-tabs" aria-label="' + esc(name) + '">' + options.map(([key,label]) =>
  '<button type="button" data-action="eb-tab" ' + dataId(key) + ' aria-pressed="' + (current === key) + '">' + esc(label) + '</button>').join('') + '</div>';
const ebForm = (kind, body, action, id = '', extraActions = '') => '<form class="form eb-form" id="eb-' + kind + '" ' + dataId(id) + '>' + body + ebActions(submitButton(action), extraActions) + '</form>';
const ebPair = (...fields) => '<div class="eb-pair">' + fields.join('') + '</div>';
const ebDetails = pairs => '<dl class="eb-details">' + pairs.map(([label, value]) => '<dt>' + esc(label) + '</dt><dd>' + value + '</dd>').join('') + '</dl>';
const ebDate = value => ebRule.validDate(value) ? formatDate(value) : '—';
const ebSort = (a, b) => b.date.localeCompare(a.date);
const ebPartner = (id, data = ebState()) => data.partners.find(item => item.id === id);
const ebBuyer = invoice => invoice.buyer?.name || ebPartner(invoice.partner)?.name || invoice.client || '—';
const ebPartnerOptions = (selected, optional = false) => ebOption('', optional ? 'Bez partnera' : 'Izaberi partnera', selected) +
  ebState().partners.map(p => ebOption(p.id, p.name, selected)).join('');
const ebDemoRegistry = {
  '000000001': { name:'Studio Linija (demo)', registry:'00000001', address:'Demo adresa 12, Beograd' },
  '000000002': { name:'Atelje Most (demo)', registry:'00000002', address:'Demo adresa 24, Valjevo' }
};
function ebRegistryCompany(pib) {
  return Object.hasOwn(ebDemoRegistry,pib) ? { ...ebDemoRegistry[pib], pib } : null;
}
function ebPibField(context, value = '') {
  const invoice = context === 'invoice';
  return ebField(invoice ? 'PIB kupca' : 'PIB', invoice ? 'buyerPib' : 'pib',
    'inputmode="numeric" maxlength="9" autocomplete="off" placeholder="9 cifara" data-pib-lookup="' + context + '" ' +
    (invoice ? '' : 'pattern="[0-9]{9}" ') + (context === 'workspace' ? 'required ' : '') + ebValue(value)) +
    '<small class="secondary">Demo pretraga registra. Probni PIB: ' + Object.keys(ebDemoRegistry).join(' ili ') + '.</small>' +
    '<div data-pib-result aria-live="polite"></div>';
}
function ebPibMatch(field) {
  const pib = field.value;
  if (field.dataset.pibLookup === 'invoice') {
    const partner = ebState().partners.find(item => item.pib === pib);
    if (partner) return partner;
  }
  return ebRegistryCompany(pib);
}
function ebPibLookup(field) {
  const context = field.dataset.pibLookup;
  const result = field.form.querySelector('[data-pib-result]');
  const complete = /^[0-9]{9}$/.test(field.value);
  const company = complete ? ebPibMatch(field) : null;
  const existingWorkspace = company && context === 'workspace' && workspacePibExists(company.pib);
  if (context === 'workspace') field.form.querySelector('button[type="submit"]').disabled = !company || existingWorkspace;
  if (!company || existingWorkspace) {
    result.innerHTML = !field.value ? '' : '<small class="secondary">' +
      (existingWorkspace ? 'Radnja sa ovim PIB-om već postoji u birou.' :
        complete ? 'Nema rezultata za ovaj PIB.' : 'PIB mora da sadrži 9 cifara.') + '</small>';
    return;
  }
  result.innerHTML = ebDetails([['Naziv',esc(company.name)], ['Matični broj',esc(company.registry || '—')],
    ['Adresa',esc(company.address || '—')]]) + (context === 'workspace' ? '' :
    ebBtn(context === 'partner' ? 'Popuni podatke' : company.id ? 'Izaberi partnera' : 'Dodaj i izaberi partnera', 'pib-apply'));
}
function ebPibApply(button) {
  const form = button.form;
  const field = form?.querySelector('[data-pib-lookup]');
  if (!field) return;
  const company = ebPibMatch(field);
  if (!company) return;
  if (form.id === 'eb-partner') {
    for (const key of ['name','registry','address']) form.elements[key].value = company[key];
    form.elements.name.focus();
  } else if (form.id === 'eb-invoice') {
    const partner = company.id ? company : { ...company, id:uid(), accounts:[], type:'Kupac' };
    const select = form.elements.partner;
    if (!company.id) {
      ebState().partners.push(partner);
      persist('Demo partner je dodat.');
    }
    select.innerHTML = ebPartnerOptions(partner.id);
    select.dispatchEvent(new Event('change',{bubbles:true}));
    field.closest('details').open = false;
    select.focus();
  }
}
const ebMonth = () => ebView.month || dateOffset(0).slice(0, 7);
const ebRange = (row, start, end) => row.date >= start && row.date <= end;
function ebCommit(message, close = true) {
  persist(message);
  if (close && dialog.open) dialog.close();
  render();
}
function ebKpo() {
  const requested = ebView.kpoYear || dateOffset(0).slice(0, 4);
  const years = [...new Set([dateOffset(0).slice(0, 4), ...db.invoices.filter(ebRule.isFinal).map(i => i.date.slice(0, 4))])].sort().reverse();
  const invoices = db.invoices.filter(i => ebRule.isFinal(i) && i.date.startsWith(requested)).sort(ebSort);
  return heading('KPO knjiga', 'Evidencija izdatih konačnih računa u ovom radnom prostoru.', ebActions(
    role === 'accounting' ? ebBtn('Dopune prometa za limite', 'turnover-list', '', '') : '',
    ebBtn('Izvezi CSV', 'kpo-export', '', ''))) +
    ebTiles([['Ukupno upisano', currency(ebRule.total(invoices))], ['Broj računa', invoices.length]]) +
    ebCard('Unosi u KPO', ebTable(['Datum', 'Broj računa', 'Kanal', 'Iznos', ''], invoices.map(i => ebRow([
      ebDate(i.date), esc(i.number), esc(i.channel || 'eBox'), currency(i.amount), ebBtn('Prikaži račun', 'invoice-open', i.id)
    ]))), '<label class="eb-inline">Godina <select data-eb-filter="kpoYear">' + ebOptions(years, requested) + '</select></label>');
}
function ebOverview() {
  const e = ebState();
  const today = ebBusinessDay();
  const end = ebView.asOf || today;
  const start = ebView.from || (ebView.overviewPreset === 'year' ? end.slice(0,4) + '-01-01' : end.slice(0,7) + '-01');
  const entries = e.entries.filter(row => row.direction === 'in');
  const range = entries.filter(row => ebRange(row, start, end));
  const invoices = db.invoices.filter(i => ebRule.isFinal(i) && ebRange(i, start, end));
  const eligible = e.entries.filter(row => row.date <= end);
  const issued = ebRule.total(invoices);
  const unpaid = ebRule.amount(invoices.reduce((sum, i) => sum + ebRule.balance(i, eligible), 0));
  const openTasks = db.tasks.filter(task => ecIsAction(task) && ecIsActive(task));
  const late = openTasks.filter(task => task.repeat === 'none' || !task.repeat).filter(isLate).sort(byDate);
  const ahead = openTasks.flatMap(task => ebOccurrences(task, today, dateOffset(90))).sort(byDate);
  const seen = new Set();
  const ordered = [...late, ...ahead, ...openTasks.sort(byDate)].filter(task => {
    if (seen.has(task.id)) return false;
    seen.add(task.id);
    return true;
  });
  const next = ahead.find(task => !!task.amount && task.status === 'Otvoreno') || late[0] || ahead[0];
  const due = ordered.filter(task => task.id !== next?.id).slice(0, 3);
  const docs = db.docs.slice(0, 3);
  const balanceCards = [
    ['Fakturisano', issued, 'doc', 'invoices', 'sand'],
    ['Naplaćeno', ebRule.amount(issued - unpaid), 'check', 'debtors', 'green'],
    ['Nenaplaćeno', unpaid, 'clock', 'debtors', 'violet']
  ].map(([label, value, glyph, target, tone]) =>
    '<button type="button" class="overview-stat" data-page="' + target + '"><span class="overview-stat-icon is-' + tone + '">' + icon(glyph) +
    '</span><span class="overview-stat-content"><span>' + label + '</span><strong>' + esc(currency(value)) + '</strong></span></button>').join('');
  return '<section class="overview-intro"><div><h1 tabindex="-1">' + (role === 'accounting' ? esc(client().name) : 'Dobro došao u eBox<span>.</span>') +
    '</h1><p>' + (role === 'accounting' ? 'Promet, naplata i rokovi klijenta.' : 'Koliko je naplaćeno, šta čeka uplatu i koji rok sledeći dospeva.') + '</p>' +
    '<div class="overview-toolbar">' + primary('Nova faktura','eb-invoice-new') +
    buttons('Paušalni pregled','eb-overview-limits',{glyph:'gauge'}) + '</div></div>' + ebPeriod(start, end) + '</section>' +
    ebOverviewLimits([...db.invoices.filter(ebRule.isFinal), ...e.turnoverAdjustments], end, today) +
    '<section class="overview-hero"><div class="overview-hero-copy"><h2>Tvoje poslovanje.<br><span>U jasnim brojkama.</span></h2>' +
    '<p>Računi, uplate i obaveze firme ' + esc(client().name) + ' na jednom mestu.</p>' +
    '<div class="overview-hero-actions"><button type="button" class="button" data-page="bank">' + icon('wallet') +
    'Banka i izvodi</button>' + ebPage('Nalozi za plaćanje','payments') + '</div></div>' +
    '<div class="overview-hero-amount"><span>Ukupan promet po računu</span><strong>' + esc(currency(ebRule.total(range))) +
    '</strong><small>' + ebDate(start) + ' – ' + ebDate(end) + ' · Bankarski prilivi</small></div></section>' +
    '<section class="overview-receivables"><h2>Pregled naplate faktura</h2><div class="overview-stats">' + balanceCards + '</div></section>' +
    '<div class="overview-columns overview-priority">' +
      '<section class="card overview-agenda"><div class="card-head"><h2>Rokovi i obaveze</h2>' + ebPage('Sve obaveze', 'tasks') + '</div>' +
      (next ? ebPriorityTask(next) : '') + (due.length ? rows(due) : next ? '' : '<p class="empty">Nema otvorenih obaveza.</p>') + '</section>' +
      '<section class="card overview-actions-card"><h2>Brze radnje</h2><div class="overview-actions-list">' +
        (serviceRestricted() ? ebShortcut('Pregledaj dokumente','Računi, ugovori i potvrde','doc','data-page="docs"') :
          ebShortcut('Otpremi dokument','Priloži račun, ugovor ili potvrdu','doc','data-action="doc-new"')) +
        ebShortcut('Otvori kalendar','Rokovi i podsetnici','calendar','data-page="calendar"') +
        ebShortcut(serviceRestricted()?'Pročitaj poruke':'Piši knjigovođi','Poruke i prilozi','chat','data-page="messages"',role === 'accounting' ? 'Piši klijentu' : '') +
        ebShortcut('Otvori fiskalnu kasu','Prodaja i fiskalni računi','receipt','data-page="cash"') +
      '</div></section>' +
    '</div>' +
    ebCard('Prilivi po mesecima', ebMonthlyChart(entries, end), ebPage('Izvodi banke', 'bank')) +
    '<section class="card overview-docs"><div class="card-head"><h2>Poslednji dokumenti</h2>' + ebPage('Svi dokumenti', 'docs') + '</div>' +
    (docs.length ? '<ul class="overview-files">' + docs.map(d => '<li><span class="overview-stat-icon is-rose">' + icon('doc') +
      '</span><span class="overview-file-name"><strong>' + esc(d.name) + '</strong><small>' + esc(d.kind) + ' · ' + ebDate(d.date) + '</small></span>' +
      tag(d.status) + buttons('Preuzmi','download',{style:'small',data:dataId(d.id),glyph:'download'}) + '</li>').join('') + '</ul>' :
      '<p class="empty">Još nema dokumenata.</p>') + '</section>';
}
function ebPriorityTask(task) {
  const label = isLate(task) ? 'Rok je prošao' : 'Sledeća obaveza';
  const action = task.amount && task.status === 'Otvoreno' && role !== 'accounting'
    ? (ebDemoTaxTask()?.id === task.id ? ebPage('Prikaži QR za uplatu','payments') : ebBtn('Otvori obavezu','event-open',task.id))
    : ebBtn('Otvori obavezu','event-open',task.id);
  return '<article class="overview-next"><span class="overview-stat-icon">' + icon('calendar') + '</span>' +
    '<div><small>' + label + ' · ' + ebDate(task.date) + '</small><h3>' + esc(task.title) + '</h3>' +
    (task.amount ? '<strong>' + esc(currency(task.amount)) + '</strong>' : '') + '</div>' + action + '</article>';
}
function ebShortcut(label, hint, glyph, attributes, alternate = '') {
  return '<button type="button" class="overview-shortcut" ' + attributes + '><span class="overview-stat-icon is-rose">' + icon(glyph) +
    '</span><span><strong>' + (alternate || label) + '</strong><small>' + hint + '</small></span>' + icon('chevron') + '</button>';
}
function ebPeriod(start, end) {
  return '<div class="overview-period-wrap"><span id="overview-period-label">Period prikaza</span>' +
    '<details class="overview-period"><summary class="button" aria-describedby="overview-period-label">' + icon('calendar') +
    '<span>' + ebDate(start) + ' – ' + ebDate(end) + '</span>' + icon('chevron') + '</summary>' +
    '<form id="eb-overview-period" class="overview-period-form">' +
      '<div class="overview-presets">' +
        ebBtn('Ovaj mesec','overview-period','month') + ebBtn('Ova godina','overview-period','year') +
      '</div><div class="eb-pair">' +
      ebField('Od','from','type="date" required ' + ebValue(start)) + ebField('Do','asOf','type="date" required ' + ebValue(end)) +
      '</div>' + submitButton('Primeni period') +
    '</form></details></div>';
}
function ebMonthlyChart(entries, end) {
  const months = Array.from({ length: 6 }, (_, index) => {
    const month = ebRule.monthShift(end, index - 5).slice(0, 7);
    const label = new Intl.DateTimeFormat('sr-Latn-RS', { month: 'short' }).format(new Date(month + '-10T12:00:00'));
    const amount = ebRule.total(entries.filter(row => row.date.startsWith(month) && row.date <= end));
    return { label, amount };
  });
  const peak = Math.max(1, ...months.map(month => month.amount));
  const compact = new Intl.NumberFormat('sr-Latn-RS', { notation: 'compact' });
  return '<ul class="overview-chart" aria-label="Prilivi u poslednjih šest meseci">' + months.map(({label, amount}, index) =>
    '<li class="overview-bar' + (index === months.length - 1 ? ' is-current' : '') + '" title="' + esc(currency(amount)) + '">' +
      '<span class="visually-hidden">' + esc(label + ' ' + currency(amount)) + '</span><strong aria-hidden="true">' + compact.format(amount) + '</strong>' +
      '<div class="overview-bar-track" aria-hidden="true"><div style="--bar:' + (amount / peak * 100) + '%"></div></div>' +
      '<small aria-hidden="true">' + esc(label) + '</small></li>').join('') + '</ul>';
}
const ebBusinessDate = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Belgrade', year:'numeric', month:'2-digit', day:'2-digit' });
const ebBusinessDay = () => ebBusinessDate.format(new Date());
function ebOverviewLimits(entries, selectedEnd, today) {
  const [ytd] = ebRule.windowStarts(selectedEnd);
  const [, rolling] = ebRule.windowStarts(today);
  const numbers = new Intl.NumberFormat('sr-Latn-RS', {maximumFractionDigits:1});
  const definitions = [
    { since:ytd, end:selectedEnd, limit:6000000, title:'Paušalni pregled', period:'Kalendarska godina', glyph:'calendar', color:'rose' },
    { since:rolling, end:today, limit:8000000, title:'Godišnji pregled za PDV', period:'Poslednjih 12 meseci', glyph:'gauge', color:'violet' }
  ];
  const cards = definitions.map(({ since, end, limit, title, period, glyph, color }) => {
    const turnover = ebRule.total(entries.filter(row => ebRange(row, since, end)));
    const used = Math.max(0,Math.min(turnover, limit));
    const percent = numbers.format(turnover / limit * 100) + '%';
    const state = turnover > limit ? 'is-over' : turnover >= limit * .85 ? 'is-near' : '';
    const amountLeft = turnover > limit ? 'Prekoračeno za' : 'Do limita preostaje';
    return '<article class="overview-limit '+state+'" data-overview-limit="'+color+'"><header>' +
      '<span class="overview-stat-icon is-'+color+'">' + icon(glyph) + '</span><div><h2>' + title +
      '</h2><small>' + period + ' · ' + ebDate(since) + ' – ' + ebDate(end) + '</small></div></header>' +
      '<div class="overview-limit-amount"><strong>' + esc(currency(turnover)) + '</strong><small>od ' + esc(currency(limit)) + '</small></div>' +
      '<progress max="' + limit + '" value="' + used + '" aria-label="' + title + ', ' + percent + '"></progress>' +
      '<div class="overview-limit-footer"><span>' + amountLeft + ' <strong>' + esc(currency(Math.abs(limit - turnover))) +
      '</strong></span><span class="overview-limit-percent">' + esc(percent) + '</span></div></article>';
  }).join('');
  return '<section id="overview-limits" tabindex="-1" aria-label="Paušal i prag za PDV"><div class="overview-limits-grid">' + cards +
    '</div><div class="overview-limit-note"><span>Iznosi prema izdatim fakturama i dopunama knjigovođe.</span>' +
    (role === 'accounting' ? ebBtn('Dopune prometa', 'turnover-list') : '') + '</div></section>';
}
function ebTurnoverList() {
  const e = ebState();
  const entries = [...e.turnoverAdjustments].sort(ebSort);
  show('Dopune prometa za limite',
    '<p class="secondary">Ovde evidentiraj promet koji nije obuhvaćen izdatim fakturama u eBox-u. Dopuna menja prikaz limita, bez izmene KPO knjige ili izvoda.</p>' +
    ebTable(['Datum','Opis','Iznos'], entries.map(row => ebRow([ebDate(row.date), esc(row.note), currency(row.amount)]))) +
    ebActions(ebBtn('Dodaj dopunu','turnover-add','','primary')));
}
function ebTurnoverForm() {
  show('Dodaj dopunu prometa', ebForm('turnover', ebPair(
    ebField('Datum','date','type="date" required max="' + ebBusinessDay() + '" ' + ebValue(ebBusinessDay())),
    ebField('Iznos (RSD)','amount','type="number" min="-100000000" max="100000000" step=".01" required')) +
    ebField('Opis ili broj dokumenta','note','required maxlength="120"') +
    '<p class="secondary">Za ispravku ranijeg iznosa unesi razliku. Iznos može biti negativan.</p>','Sačuvaj dopunu'));
}
function ebInvoices() {
  ebState();
  const kind = ebView.kind || 'all';
  const list = db.invoices.filter(i => kind === 'all' || i.kind === kind).sort(ebSort);
  return heading('Računi i otpremnice', 'Fakture, avansi, predračuni i e-otpremnice.', ebActions(ebPage('Pregled naplate','debtors'),ebPage('Izvodi banke','bank'),ebBtn('Dokument po šablonu','invoice-new','','primary'))) +
    ebTabs('Vrsta dokumenta', [['all','Svi dokumenti'], ...Object.keys(ebRule.types).map(type => [type,type])], kind) +
    ebCard('Izlazni dokumenti', ebTable(['Broj', 'Kupac', 'Datum', 'Iznos', 'Status', ''], list.map(i => ebRow([
      '<strong>' + esc(i.number || 'Nacrt') + '</strong><br><small>' + esc(i.kind) + '</small>', esc(ebBuyer(i)), ebDate(i.date),
      i.kind === 'E-otpremnica' ? '—' : currency(i.amount), ebInvoiceStatus(i), ebBtn('Otvori', 'invoice-open', i.id)
    ]))));
}
function ebInvoiceStatus(invoice) {
  if (invoice.state === 'Nacrt') return ebBadge('Nacrt');
  if (ebRule.isFinal(invoice)) {
    const balance = ebRule.balance(invoice, ebState().entries);
    if (!balance) return ebBadge('Naplaćen', 'good');
    if (balance < invoice.amount) return ebBadge('Delimično naplaćen', 'warn');
    return ebBadge('Za naplatu', 'warn');
  }
  return ebBadge('Izdat · demo', 'good');
}
function ebLine(line = {}) {
  return '<div class="eb-line">' + ebField('Opis stavke', 'item', 'required maxlength="120" ' + ebValue(line.name)) +
    ebField('Količina', 'qty', 'type="number" min="0.01" max="100000" step="0.01" required ' + ebValue(line.qty || 1)) +
    ebField('Cena (RSD)', 'price', 'type="number" min="0" max="100000000" step="0.01" required ' + ebValue(line.price ?? '')) +
    ebBtn('Ukloni', 'line-remove') + '</div>';
}
const ebInvoiceLines = invoice => invoice.lines || [{ name: invoice.item, qty: 1, price: invoice.amount }];
const ebUsesSef = kind => kind === 'Račun' || kind === 'Avansni račun';
function ebIssueInvoice(invoice, company) {
  invoice.number = ebRule.number(db.invoices, invoice.kind, invoice.date);
  invoice.state = 'Izdat';
  invoice.issuer = { name:client().name, ...company };
  invoice.buyer = { ...ebPartner(invoice.partner) };
}
function ebInvoiceForm(id = '') {
  const i = db.invoices.find(invoice => invoice.id === id);
  if (id && i?.state !== 'Nacrt') return;
  const selectedKind = i?.kind || (page === 'invoices' && ebRule.types[ebView.kind] ? ebView.kind : 'Račun');
  show(i ? 'Uredi nacrt' : 'Novi izlazni dokument', ebForm('invoice', ebPair(
    ebSelect('Vrsta dokumenta', 'kind', ebOptions(Object.keys(ebRule.types), selectedKind)),
    '<div>' + ebSelect('Kupac', 'partner', ebPartnerOptions(i?.partner), 'required') +
    '<details class="eb-buyer-lookup"><summary>Pronađi kupca po PIB-u</summary>' + ebPibField('invoice') + '</details></div>') +
    ebPair(ebField('Datum dokumenta', 'date', 'type="date" required ' + ebValue(i?.date || dateOffset(0))),
      ebField('Rok plaćanja ili isporuke', 'due', 'type="date" ' + ebValue(i?.due))) +
    '<div class="eb-lines">' + (i ? ebInvoiceLines(i) : [{}]).map(ebLine).join('') + '</div>' +
    ebActions(ebBtn('Dodaj stavku', 'line-add')) + '<label>Napomena<textarea name="note" maxlength="400" rows="2">' + esc(i?.note) + '</textarea></label>' +
    '<p class="secondary">Broj se dodeljuje pri izdavanju. Slanje u SEF je demonstraciono.</p>', 'Sačuvaj nacrt', id,
    '<span data-invoice-sef' + (ebUsesSef(selectedKind) ? '' : ' hidden') +
    '><button class="button" type="submit" value="sef">Izdaj i pošalji u SEF (demo)</button></span>'));
}
function ebInvoicePaymentHistory(invoice, entries) {
  const open = ebRule.balance(invoice, entries);
  const rows = ebRule.settlements(entries, invoice.id).sort(ebSort).map(row =>
    ebRow([ebDate(row.date), currency(row.amount), esc(row.description || '—')]));
  return {
    totals:[['Naplaćeno',currency(ebRule.amount(invoice.amount - open))],['Za naplatu',currency(open)]],
    history:'<h3>Evidentirane uplate</h3>' + ebTable(['Datum uplate','Iznos','Opis'], rows,
      invoice.paid ? 'Datumi pojedinačnih uplata nisu evidentirani.' : 'Još nema povezanih uplata.')
  };
}
function ebSefStatus(invoice) {
  const status = invoice.exchange || (invoice.channel?.startsWith('SEF') ? 'Na SEF-u · demo' : 'Nije na SEF-u');
  const tone = { 'Poslat':'warn', 'Pregledan':'warn', 'Prihvaćen':'good', 'Storniran':'urgent' }[status.split(' · ')[0]];
  return ebBadge(status, tone);
}
function ebShowInvoice(id) {
  const i = db.invoices.find(invoice => invoice.id === id);
  if (!i) return;
  const order = i.kind === 'E-otpremnica';
  const payments = ebRule.isFinal(i) ? ebInvoicePaymentHistory(i, ebState().entries) : { totals:[], history:'' };
  const rows = ebInvoiceLines(i).map(item => ebRow([esc(item.name), esc(item.qty), ...(order ? [] : [currency(item.price), currency(ebRule.amount(item.qty * item.price))])]));
  const exchange = ebUsesSef(i.kind) ? ['SEF status', ebSefStatus(i)] : ['Razmena', esc(i.exchange || 'Nije poslat')];
  show(esc(i.kind + ' · ' + (i.number || 'Nacrt')), ebDetails([['Kupac', esc(ebBuyer(i))], ['Datum', ebDate(i.date)], ['Rok', ebDate(i.due)],
    ['Status', ebInvoiceStatus(i)], ['Ukupno', order ? '—' : currency(i.amount)], ...payments.totals,
    ['Kanal', esc(i.channel || 'eBox')], exchange]) +
    ebTable(order ? ['Stavka','Količina'] : ['Stavka', 'Količina', 'Cena', 'Ukupno'], rows) + payments.history +
    (i.note ? '<p class="secondary">' + esc(i.note) + '</p>' : '') +
    ebActions(ebBtn('Preuzmi PDF', 'invoice-pdf', id), i.state === 'Nacrt' ? ebBtn('Uredi', 'invoice-new', id) + ebBtn('Izdaj demo dokument', 'invoice-issue', id, 'primary') :
      (order && !i.exchange ? ebBtn('Simuliraj slanje e-otpremnice', 'invoice-send', id) : '') +
      (['Poslat · demo','Pregledan · demo'].includes(i.exchange) ? ebBtn('Osveži demo status', 'invoice-exchange', id) : '')));
}
function ebPartners() {
  const { partners } = ebState();
  return heading('Partneri', 'Kupci, dobavljači i dokumentacija za saradnju.', ebBtn('Novi partner', 'partner-edit', '', 'primary')) +
    ebCard('Spisak partnera', partners.length ? '<div class="eb-partner-list">' + [...partners].sort((a,b) => a.name.localeCompare(b.name,'sr')).map(p =>
      '<button type="button" data-action="eb-partner-open" ' + dataId(p.id) + '><span class="metric-icon">' + icon('users') + '</span><strong>' +
      esc(p.name) + '</strong>' + icon('chevron') + '</button>').join('') + '</div>' : '<p class="empty">Dodaj prvog partnera.</p>');
}
function ebPartnerOpen(id) {
  const p = ebPartner(id);
  if (!p) return;
  show(esc(p.name), ebDetails([['Tip', esc(p.type)], ['PIB', esc(p.pib || '—')], ['Matični broj', esc(p.registry || '—')],
    ['Adresa', esc(p.address || '—')], ['E-adresa', esc(p.email || '—')], ['Računi', esc(p.accounts.join(', ') || '—')]]) +
    ebArchiveTable(ebState().archive.filter(item => item.partner === id)) +
    ebActions(ebBtn('Izmeni podatke', 'partner-edit', id), ebBtn('Dodaj ugovor ili ponudu', 'archive-form', 'partner:' + id)));
}
function ebPartnerForm(id) {
  const p = ebPartner(id);
  show(p ? 'Izmeni partnera' : 'Novi partner', ebForm('partner', ebField('Naziv', 'name', 'required maxlength="120" ' + ebValue(p?.name)) +
    ebSelect('Vrsta partnera', 'type', ebOptions(['Kupac','Dobavljač','Kupac i dobavljač'], p?.type)) +
    ebPair('<div>' + ebPibField('partner',p?.pib) + '</div>', ebField('Matični broj', 'registry', 'inputmode="numeric" pattern="[0-9]{8}" ' + ebValue(p?.registry))) +
    ebPair(ebField('Adresa', 'address', 'maxlength="120" ' + ebValue(p?.address)), ebField('E-adresa', 'email', 'type="email" maxlength="160" ' + ebValue(p?.email))) +
    '<label>Računi, po jedan u redu<textarea name="accounts" maxlength="300" rows="3" placeholder="000-0000000000000-00">' +
    esc(p?.accounts.join('\n')) + '</textarea></label>', 'Sačuvaj partnera', id));
}
function ebDebtors() {
  const e = ebState();
  const invoices = db.invoices.filter(ebRule.isFinal);
  const balances = new Map();
  for (const i of invoices) {
    const key = i.partner || e.partners.find(p => p.name === i.client)?.id || i.client;
    const group = balances.get(key) || { name: ebBuyer(i), items: [], open: 0 };
    group.items.push(i);
    group.open = ebRule.amount(group.open + ebRule.balance(i, e.entries));
    balances.set(key, group);
  }
  for (const row of e.entries.filter(row => row.direction === 'in' && row.partner)) {
    if (!balances.has(row.partner)) balances.set(row.partner, { name: ebPartner(row.partner)?.name || row.name, items: [], open: 0 });
  }
  return balances;
}
function ebDebtorsPage() {
  const groups = [...ebDebtors()].sort(([,a],[,b]) => b.open - a.open || a.name.localeCompare(b.name));
  const open = groups.filter(([, group]) => group.open > 0);
  return heading('Dužnici i uplate', 'Otvorena potraživanja i istorija uplata po partnerima.') +
    ebTiles([['Ukupno za naplatu', currency(ebRule.total(open.map(([,g]) => g), 'open'))], ['Partneri sa dugom', open.length]]) +
    ebCard('Kupci i potraživanja', ebTable(['Partner', 'Račun', 'Iznos', 'Uplaćeno', 'Dug', ''], groups.flatMap(([key, group]) =>
      (group.items.length ? group.items : [null]).map(i => {
        const openAmount = i ? ebRule.balance(i, ebState().entries) : 0;
        return ebRow(['<strong>' + esc(group.name) + '</strong>', i ? ebBtn(esc(i.number), 'invoice-open', i.id) : '—',
          i ? currency(i.amount) : '—', i ? currency(ebRule.amount(i.amount - openAmount)) : '—',
          currency(openAmount), ebBtn('Pregled uplata', 'debtor-open', key)]);
      })))) + ebCard('Nalozi za tvoje obaveze', '<p class="secondary">Podaci za IPS QR i evidencija potvrda o uplati.</p>', ebPage('Nalozi za plaćanje', 'payments'));
}
function ebDebtorOpen(id) {
  const group = ebDebtors().get(id);
  if (!group) return;
  const e = ebState();
  const ids = new Set(group.items.map(i => i.id));
  const rows = e.entries.filter(r => r.direction === 'in' && (r.partner === id || ids.has(r.invoice))).sort(ebSort);
  show(esc(group.name), '<div class="eb-panel"><h3>Računi i otvoreni iznosi</h3>' +
    ebTable(['Račun', 'Izdato', 'Za naplatu', ''], group.items.map(i => ebRow([esc(i.number), currency(i.amount),
      currency(ebRule.balance(i, e.entries)), ebBtn('Otvori', 'invoice-open', i.id)]))) +
    '<h3>Uplate</h3>' + ebTable(['Datum','Uplaćeno','Račun','Izvod'], rows.map(r => ebRow([
      ebDate(r.date), currency(r.amount), esc(db.invoices.find(i => i.id === r.invoice)?.number || 'Neraspoređeno'),
      r.statement ? ebBtn('Izvod ' + esc(e.statements.find(s => s.id === r.statement)?.number || ''), 'statement-open', r.statement) : 'Ručna evidencija'
    ]))) + '</div>');
}
function ebBank() {
  const e = ebState();
  const statementMode = ebView.bankTab !== 'costs';
  const month = ebMonth();
  const banks = [...new Set(e.statements.map(s => s.bank))].sort();
  const statements = e.statements.filter(s => (!ebView.bank || s.bank === ebView.bank) && s.date.startsWith(month))
    .sort((a,b) => a.bank.localeCompare(b.bank) || b.number.localeCompare(a.number,'sr',{numeric:true}));
  const rows = e.entries.filter(row => row.date.startsWith(month) && (!ebView.bank || e.statements.find(s => s.id === row.statement)?.bank === ebView.bank));
  const imports = statements.map(s => {
    const [status, tone, pending] = ebRule.statementStatus(s, e.entries);
    const lines = e.entries.filter(row => row.statement === s.id);
    return '<article class="eb-statement"><div><small>' + esc(s.bank) + '</small><h3>Izvod ' + esc(s.number) + '</h3><small>' + 
      ebDate(s.date) + ' · ' + esc(s.account) + '</small></div><div>' + ebBadge(status, tone) + (pending ? '<small>' + pending + ' za pregled</small>' : '') +
      (s.error ? '<small>' + esc(s.error) + '</small>' : '') + '</div><div><small>Prilivi / odlivi</small><strong>' +
      currency(ebRule.total(lines.filter(row => row.direction === 'in'))) + ' / ' + currency(ebRule.total(lines.filter(row => row.direction === 'out'))) + '</strong></div>' +
      ebBtn('Otvori izvod', 'statement-open', s.id) + '</article>';
  }).join('');
  const cash = e.cashExpenses.filter(row => row.date.startsWith(month) && (!ebView.bank ||
    e.statements.find(s => s.id === e.entries.find(source => source.id === row.withdrawal)?.statement)?.bank === ebView.bank));
  const outgoing = rows.filter(row => row.direction === 'out');
  const expenses = [...outgoing.filter(row => ebExpense(row.category)), ...cash];
  const categories = [...new Set(expenses.map(row => row.category))].sort();
  return heading('Banka', 'Izvodi, usaglašavanje uplata i pregled troškova.', ebActions(ebBtn('Prijem izvoda preko mejla','connection','email'),ebBtn('Obaveze prema dobavljačima','suppliers'),ebBtn('Uvezi izvod', 'bank-import', '', 'primary'))) +
    ebTabs('Pregled banke', [['statements','Izvodi banke'],['costs','Troškovi i odlivi']], statementMode ? 'statements' : 'costs') +
    '<div class="eb-filters"><label>Mesec <input type="month" data-eb-filter="month" ' + ebValue(month) + '></label><label>Banka <select data-eb-filter="bank">' +
    ebOption('', 'Sve banke', ebView.bank || '') + ebOptions(banks, ebView.bank) + '</select></label></div>' +
    (statementMode ? ebCard('Izvodi po bankama', imports || '<p class="empty">Nema izvoda za izabrani mesec.</p>') :
      '<section class="eb-cost-total"><div><small>Ukupni evidentirani troškovi</small><strong>' + currency(ebRule.total(expenses)) + '</strong></div><div><small>Ukupni bankarski odlivi</small><strong>' +
      currency(ebRule.total(outgoing)) + '</strong></div></section>' +
      '<div class="eb-columns">' + ebCard('Kategorije troškova', ebTable(['Kategorija','Iznos'], categories.map(category =>
        ebRow([ebBtn(esc(category), 'bank-category', category), currency(ebRule.total(expenses.filter(row => row.category === category)))])))) +
      ebCard(ebView.costCategory ? 'Kategorija · ' + esc(ebView.costCategory) : 'Odlivi i gotovinski troškovi', ebTable(['Datum','Iznos','Kategorija',''], [...outgoing, ...cash].filter(row => !ebView.costCategory || row.category === ebView.costCategory).sort(ebSort).map(row =>
        ebRow([ebDate(row.date), currency(row.amount), esc(row.category || 'Za kategorizaciju'),
          ebBtn('Detalji', row.withdrawal ? 'cash-expense-open' : 'entry', row.id)]))), ebView.costCategory ? ebBtn('Sve kategorije', 'bank-category') : '') + '</div>');
}
function ebBankImport(id = '') {
  const s = ebState().statements.find(row => row.id === id);
  show(s ? 'Ponovi uvoz izvoda' : 'Uvezi izvod banke', ebForm('bank', ebPair(
    ebField('Naziv banke', 'bank', 'required maxlength="80" ' + ebValue(s?.bank)),
    ebField('Račun firme', 'account', 'required maxlength="24" ' + ebValue(s?.account))) +
    ebPair(ebField('Broj izvoda', 'number', 'required inputmode="numeric" pattern="[0-9]{1,18}" ' + ebValue(s?.number)),
      ebField('Datum izvoda', 'date', 'type="date" required ' + ebValue(s?.date || dateOffset(0)))) +
    '<label>Izvorni fajl<input type="file" name="file" ' + (s?.file ? '' : 'required') +
    ' accept=".csv,.xml,.pdf,.eml"><small>Podržani su CSV iz šablona i XML camt.053. PDF i EML možeš sačuvati uz izvod za pregled.</small></label>' +
    ebActions(ebBtn('Preuzmi CSV šablon', 'bank-template')) +
    '<p class="secondary">Koristi testne izvode do 512 kB. Automatski prijem iz banke ili sa e-pošte nije povezan.</p>', 'Uvezi izvod', id));
}
function ebStatementOpen(id, entryId = '') {
  const e = ebState();
  const s = e.statements.find(row => row.id === id);
  if (!s) return;
  const lines = e.entries.filter(row => row.statement === id).sort(ebSort);
  const selected = lines.find(row => row.id === entryId) || lines.find(ebRule.entryNeedsReview) || lines[0];
  const [status,tone,pending] = ebRule.statementStatus(s, e.entries);
  const canAutoMatch = lines.some(row => !row.invoice && !row.reviewed);
  const previous = dialog.open ? dialog.querySelector('.eb-statement-workspace') : null;
  const scrollTop = previous?.dataset.statement === id ? previous.querySelector('.table-wrap')?.scrollTop : 0;
  const rows = lines.map(row => {
    const description = row.description || row.name || 'Stavka izvoda';
    const active = row === selected;
    return ebRow([
      '<strong>' + esc(description) + '</strong><small>' + ebDate(row.date) + '</small>',
      '<strong>' + currency(row.amount) + '</strong><small>' + (row.direction === 'in' ? 'Priliv' : 'Odliv') + '</small>',
      ebRule.entryNeedsReview(row) ? ebBadge('Za proveru','warn') : ebBadge('Obrađeno','good'),
      '<button type="button" class="button small" data-action="eb-statement-entry" ' + dataId(row.id) +
      ' aria-pressed="' + active + '" aria-label="Izaberi stavku ' + esc(description) + '">' + (active ? 'Izabrano' : 'Izaberi') + '</button>'
    ]);
  });
  show('Izvod ' + esc(s.number), '<div class="eb-statement-workspace" data-statement="' + esc(id) + '">' +
    '<section class="eb-statement-pane" aria-labelledby="statement-summary-title"><h3 id="statement-summary-title" tabindex="-1">Stavke izvoda</h3>' +
    ebDetails([['Banka',esc(s.bank)],['Račun firme',esc(s.account)],['Datum',ebDate(s.date)],
      ['Status',ebBadge(status,tone) + (pending ? ' <span class="secondary">' + pending + ' za pregled</span>' : '')]]) +
    (s.error ? '<div class="eb-notice" role="status">' + esc(s.error) + '</div>' : '') +
    ebTable(['Stavka','Iznos','Obrada','<span class="visually-hidden">Izbor</span>'], rows, 'Nema učitanih stavki.') +
    ebActions(s.file ? ebBtn('Preuzmi original','statement-file',id) : '',
      s.error ? ebBtn('Pokušaj ponovo','bank-import',id,'primary') :
        canAutoMatch ? ebBtn('Automatski poveži stavke','statement-reconcile',id) : '') + '</section>' +
    '<section class="eb-statement-pane" aria-labelledby="statement-entry-title"><h3 id="statement-entry-title" tabindex="-1">Rasknjižavanje</h3>' +
    (selected ? '<h4>' + (selected.direction === 'in' ? 'Priliv i usaglašavanje' : 'Odliv i kategorizacija') + '</h4>' +
      ebEntryEditor(selected,e,true) : '<p class="empty">Rasknjižavanje je dostupno kada izvod ima učitane stavke.</p>') +
    '</section></div>');
  const table = dialog.querySelector('.eb-statement-workspace .table-wrap');
  if (table && scrollTop) table.scrollTop = scrollTop;
}
function ebEntryEditor(row, e, inStatement = false) {
  const inbound = row.direction === 'in';
  const available = e.entries.filter(entry => entry.id !== row.id);
  const invoices = db.invoices.filter(i => ebRule.isFinal(i) && (i.id === row.invoice || ebRule.balance(i, available) >= row.amount));
  const bills = e.supplierInvoices.filter(i => i.id === row.invoice || ebSupplierBalance(i, available) >= row.amount);
  const used = ebRule.total(e.cashExpenses.filter(expense => expense.withdrawal === row.id));
  const parent = e.statements.find(s => s.id === row.statement);
  return ebDetails([['Datum',ebDate(row.date)],['Iznos',currency(row.amount)],
    ['Opis',esc(row.description || '—')],['Račun druge strane',esc(row.bankAccount || '—')],['Referenca',esc(row.reference || '—')],
    ...(inStatement ? [] : [['Izvor',parent ? ebBtn('Izvod ' + esc(parent.number), 'statement-open', parent.id) : 'Ručna evidencija']])]) +
    ebForm('entry', ebSelect('Partner', 'partner', ebPartnerOptions(row.partner || '', true)) +
      (inbound ? ebSelect('Povezani račun', 'invoice', ebOption('', 'Bez povezivanja', row.invoice || '') + invoices.map(i =>
        ebOption(i.id, i.number + ' · ' + ebBuyer(i), row.invoice)).join('')) +
        '<label class="eb-check"><input type="checkbox" name="reviewed" ' + (row.reviewed ? 'checked' : '') + '> Potvrdi pregled priliva bez računa</label>' :
        ebSelect('Kategorija', 'category', ebOption('', 'Izaberi kategoriju', row.category || '') + ebOptions(ebCategories, row.category)) +
        ebSelect('Račun dobavljača', 'invoice', ebOption('', 'Bez povezivanja', row.invoice || '') + bills.map(i =>
          ebOption(i.id, i.number + ' · ' + (ebPartner(i.partner)?.name || '—'), row.invoice)).join(''))),
    inStatement ? 'Sačuvaj rasknjižavanje' : 'Sačuvaj', row.id) +
    (row.category === 'Podizanje gotovine' ? '<p class="secondary">Raspoloživo za evidentiranje ' + currency(ebRule.amount(row.amount - used)) + '</p>' +
      ebActions(ebBtn('Evidentiraj trošenje gotovine', 'cash-expense-new', row.id)) : '');
}
function ebEntryOpen(id) {
  const e = ebState();
  const row = e.entries.find(entry => entry.id === id);
  if (row) show(row.direction === 'in' ? 'Priliv i usaglašavanje' : 'Odliv i kategorizacija', ebEntryEditor(row,e));
}
function ebCashExpenseForm(id) {
  const e = ebState();
  const row = e.entries.find(entry => entry.id === id && entry.category === 'Podizanje gotovine');
  if (!row) return;
  const remaining = ebRule.amount(row.amount - ebRule.total(e.cashExpenses.filter(x => x.withdrawal === id)));
  if (!remaining) { say('Cela isplata gotovine je već raspoređena.'); return; }
  show('Evidentiraj trošenje gotovine', ebForm('cash-expense', ebPair(
    ebField('Datum', 'date', 'type="date" required min="' + esc(row.date) + '" ' + ebValue(dateOffset(0))),
    ebField('Iznos (RSD)', 'amount', 'type="number" min="0.01" max="' + remaining + '" step="0.01" required')) +
    ebSelect('Kategorija', 'category', ebOptions(ebCategories.filter(ebExpense))) +
    ebField('Opis troška', 'description', 'required maxlength="160"'), 'Sačuvaj trošak', id));
}
function ebCashExpenseOpen(id) {
  const e = ebState();
  const row = e.cashExpenses.find(entry => entry.id === id);
  if (!row) return;
  show('Gotovinski trošak', ebDetails([['Datum',ebDate(row.date)],['Iznos',currency(row.amount)],
    ['Opis',esc(row.description)],['Kategorija',esc(row.category)],
    ['Izvor',ebBtn('Otvori podizanje gotovine', 'entry', row.withdrawal)]]));
}
function ebXml(text, defaults) {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  const get = (el, tag) => el?.getElementsByTagNameNS('*', tag)[0];
  const content = (el, tag) => get(el, tag)?.textContent.trim() || '';
  const statements = [...xml.getElementsByTagNameNS('*','Stmt')];
  if (xml.querySelector('parsererror') || !xml.documentElement.namespaceURI?.includes('camt.053') || statements.length !== 1) {
    throw Error('XML mora sadržati jedan camt.053 bankarski izvod.');
  }
  const entries = [...statements[0].getElementsByTagNameNS('*','Ntry')];
  if (!entries.length || entries.length > 500) throw Error('Izvod mora imati od 1 do 500 stavki.');
  const rows = entries.map((entry, index) => {
    const direction = { CRDT:'in', DBIT:'out' }[content(entry,'CdtDbtInd')];
    const sum = get(entry,'Amt');
    const date = (content(get(entry,'BookgDt'),'Dt') || content(get(entry,'BookgDt'),'DtTm')).slice(0,10);
    const value = Number(sum?.textContent);
    const details = [...entry.getElementsByTagNameNS('*','TxDtls')];
    if (!direction || sum?.getAttribute('Ccy') !== 'RSD' || !ebRule.validDate(date) || !(value > 0 && value <= 100000000000) || details.length > 1) {
      throw Error('XML stavka ' + (index + 1) + ' mora sadržati jednu knjiženu RSD transakciju sa datumom.');
    }
    const party = direction === 'in' ? 'Dbtr' : 'Cdtr';
    const counterparty = get(entry, party + 'Acct');
    return { direction, date, amount: ebRule.amount(value), bankAccount: ebRule.account(content(counterparty,'IBAN') || content(counterparty,'Id')),
      name: content(get(entry,party),'Nm'), description: content(entry,'Ustrd') || content(entry,'AddtlNtryInf'),
      reference: content(get(entry,'CdtrRefInf'),'Ref') || content(entry,'EndToEndId'), bankId: content(entry,'AcctSvcrRef') || content(entry,'NtryRef') };
  });
  return { ...defaults, rows };
}
async function ebReadFile(file, max = 512 * 1024) {
  if (!file?.size || file.size > max) throw Error('Izaberi testni fajl do ' + Math.round(max / 1024) + ' kB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: reader.result });
    reader.onerror = () => reject(Error('Fajl nije moguće pročitati.'));
    reader.readAsDataURL(file);
  });
}
function ebSavedText(file) {
  const body = file.data.slice(file.data.indexOf(',') + 1);
  return new TextDecoder().decode(Uint8Array.from(atob(body), character => character.charCodeAt(0)));
}
async function ebImport(f, id, e, data) {
  const account = ebRule.account(f.account);
  if (!account || !f.bank.trim() || !/^\d{1,18}$/.test(f.number)) throw Error('Unesi banku, broj izvoda i ispravan račun firme.');
  const number = f.number.replace(/^0+(?=\d)/,'');
  const identity = { bank: f.bank.trim(), account, number, date: f.date };
  const previous = e.statements.find(s => s.id === id && s.error);
  const file = f.file?.size ? await ebReadFile(f.file) : previous?.file;
  if (!file) throw Error('Izaberi originalni fajl izvoda.');
  const statementId = previous?.id || uid();
  if (e.statements.some(s => s.id !== statementId && s.account === account && s.number === number && s.date.slice(0,4) === f.date.slice(0,4))) {
    throw Error('Izvod za ovaj račun, godinu i broj je već u arhivi.');
  }
  if (e.statements.some(s => s.id !== statementId && !s.error && s.account === account && s.file?.data === file.data)) {
    throw Error('Isti original izvoda je već obrađen za ovaj račun.');
  }
  const statement = { ...identity, id: statementId, file };
  const csv = /\.csv$/i.test(file.name);
  const xml = /\.xml$/i.test(file.name);
  try {
    if (!csv && !xml) throw Error('Original je sačuvan. Za automatsku obradu dodaj CSV iz šablona ili XML camt.053.');
    const imported = csv ? ebRule.parseCSV(ebSavedText(file), identity) : ebXml(ebSavedText(file), identity);
    const seen = new Set(e.entries.filter(r => r.bankId && r.account === account).map(r => r.bankId));
    const next = [];
    for (const row of imported.rows) {
      if (row.bankId && seen.has(row.bankId)) continue;
      if (row.bankId) seen.add(row.bankId);
      const entry = ebRule.matchRow({ ...row, account, id: uid(), statement: statementId }, e.partners, data.invoices, [...e.entries, ...next]);
      ebMatchSupplier(entry, e.supplierInvoices, [...e.entries, ...next]);
      next.push(entry);
    }
    e.entries.push(...next);
    if (next.length !== imported.rows.length) statement.skipped = imported.rows.length - next.length;
  } catch (error) { statement.error = error.message; }
  const existing = e.statements.findIndex(s => s.id === statement.id);
  if (existing < 0) e.statements.push(statement);
  else e.statements[existing] = statement;
  return statement;
}
function ebCash() {
  const e = ebState();
  const list = e.receipts.sort(ebSort);
  const issued = list.filter(r => r.number && r.type === 'Prodaja');
  const refunds = list.filter(r => r.type === 'Refundacija');
  return heading('Fiskalna kasa', 'Artikli, prodaja i evidencija demonstracionih fiskalnih računa.',
    ebBtn('Izdaj fiskalni račun', 'sale-new', '', 'primary')) +
    '<div class="eb-notice"><strong>Demo kasa</strong><span>' + (e.fiscal.ready ? 'Podešavanje je završeno.' : 'Pokreni demo podešavanje kase.') +
    ' Računi se ne šalju Poreskoj upravi.</span>' + ebPage('Podešavanja fiskalizacije', 'settings') + '</div>' +
    ebTiles([['Promet demo kase', currency(ebRule.amount(ebRule.total(issued) - ebRule.total(refunds)))], ['Izdati računi', issued.length],
      ['Refundacije', refunds.length]]) +
    '<div class="eb-columns">' + ebCard('Računi iz kase', ebTable(['Broj','Datum','Iznos','Status',''], list.map(r => ebRow([
      esc(r.number || 'Nacrt'), ebDate(r.date), currency(r.amount), ebBadge(r.status, r.number ? 'good' : 'neutral'), ebBtn('Otvori', 'sale-open', r.id)
    ])))) + ebCard('Artikli i usluge', ebTable(['Naziv','Cena',''], e.items.map(item =>
      ebRow([esc(item.name), currency(item.price), ebBtn('Izmeni', 'item-new', item.id)]))), ebBtn('Dodaj artikal', 'item-new')) + '</div>';
}
function ebSettings() {
  const e = ebState();
  const settings = e.fiscal;
  const company = e.company;
  return heading('Podešavanja', 'Podaci firme, fiskalizacija i integracije.',
    role === 'accounting' ? ebActions(buttons('Pristup radnji','workspace-access',{glyph:'users'}),
      client().status === 'Aktivan' ? ebBtn('Dodaj radnju','workspace-add','','primary') : '') : '') +
    '<div class="eb-columns">' + ebCard('Podaci firme', ebForm('company', ebPair(
      ebField('Naziv izdavaoca', 'name', 'required maxlength="120" ' + ebValue(company.name || client().name)),
      ebField('PIB', 'pib', 'inputmode="numeric" pattern="[0-9]{9}" ' + ebValue(company.pib))) +
      ebPair(ebField('Matični broj', 'registry', 'inputmode="numeric" pattern="[0-9]{8}" ' + ebValue(company.registry)),
        ebField('Račun firme', 'account', 'maxlength="24" ' + ebValue(company.account))) +
      ebField('Adresa', 'address', 'maxlength="140" ' + ebValue(company.address)), 'Sačuvaj podatke')) +
    ebCard('Vodič za fiskalizaciju', '<ol class="eb-steps"><li><strong>Bezbednosni element</strong><small>Zatraži ga za odgovarajući poslovni prostor.</small></li>' +
      '<li><strong>Priprema sertifikata</strong><small>Preuzmi ZIP prema uputstvu iz PDF-a Poreske uprave. Fajl označen brojem 2 sa „chain“ u nazivu ima format .pfx ili .p12. Pripremi i lozinku sertifikata, PAK i JID.</small></li>' +
      '<li><strong>Kasiri i izgled računa</strong><small>Dodaj najmanje jednog kasira. Po želji unesi tekst pri dnu računa.</small></li></ol>' +
      ebActions(ebBtn(settings.ready ? 'Pregled demo podešavanja' : 'Pokreni podešavanje', 'fiscal-setup', '', 'primary')) +
      '<p class="secondary">Koristi izmišljene parametre. Sertifikat i pristupni podaci se ne čuvaju.</p>') + '</div>' +
    '<div class="eb-columns">' + ebCard('Kasiri', ebTable(['Ime i prezime','Šifra'], e.cashiers.map(c => ebRow([esc(c.name),esc(c.code)]))),
      ebBtn('Dodaj kasira', 'cashier-new')) + '</div>' + ebCard('Integracije',ebConnectionCards());
}
function ebFiscalSetup() {
  const e = ebState();
  show('Podešavanje demo fiskalizacije', ebForm('fiscal', '<div class="eb-notice">Unesi testne vrednosti i, po želji, izaberi testni .pfx ili .p12. Fajl se ne učitava.</div>' +
    '<label class="eb-check"><input name="prepared" type="checkbox" required ' + (e.fiscal.ready ? 'checked' : '') + '> Bezbednosni element je pripremljen za demonstraciju</label>' +
    '<label>Testni sertifikat <input type="file" name="certificate" accept=".pfx,.p12"></label>' +
    ebPair(ebField('Demo lozinka sertifikata', 'password', 'type="password" required maxlength="80" autocomplete="off"'),
      ebField('Demo PAK', 'pak', 'type="password" required maxlength="40" autocomplete="off"')) +
    ebField('Demo JID', 'jid', 'required maxlength="40" autocomplete="off"') +
    (e.cashiers.length ? '' : ebPair(ebField('Ime i prezime kasira', 'cashier', 'required maxlength="80"'), ebField('Šifra kasira', 'code','required maxlength="20"'))) +
    ebField('Tekst pri dnu računa', 'footer', 'maxlength="140" ' + ebValue(e.fiscal.footer)), 'Završi demo podešavanje'));
}
function ebItemForm(id) {
  const item = ebState().items.find(row => row.id === id);
  show(item ? 'Izmeni artikal' : 'Dodaj artikal', ebForm('item', ebField('Naziv artikla ili usluge', 'name', 'required maxlength="100" ' + ebValue(item?.name)) +
    ebField('Jedinična cena (RSD)', 'price', 'type="number" required min="0.01" max="100000000" step="0.01" ' + ebValue(item?.price)), 'Sačuvaj artikal', id));
}
function ebSaleLine(line = {}) {
  return '<div class="eb-line eb-sale-line">' + ebSelect('Artikal', 'item', ebOption('', 'Izaberi artikal', line.id) +
    ebState().items.map(item => ebOption(item.id, item.name + ' · ' + currency(item.price), line.id)).join(''), 'required') +
    ebField('Količina', 'qty', 'type="number" required min="0.01" max="100000" step="0.01" ' + ebValue(line.qty || 1)) +
    ebField('Izmena cene (RSD)', 'price', 'type="number" min="0.01" max="100000000" step="0.01" placeholder="Cena iz cenovnika" ' + ebValue(line.price)) +
    ebBtn('Ukloni', 'line-remove') + '</div>';
}
function ebSaleForm(id) {
  const e = ebState();
  if (!e.items.length) { ebItemForm(''); return; }
  const receipt = e.receipts.find(r => r.id === id && !r.number);
  show('Nova prodaja u demo kasi', ebForm('sale', ebPair(
    ebSelect('Način plaćanja', 'method', ebOptions(ebPaymentKinds, receipt?.method)),
    ebSelect('Kasir', 'cashier', (e.cashiers.length ? '' : ebOption('', 'Demo kasir', '')) + e.cashiers.map(c => ebOption(c.id,c.name,receipt?.cashier)).join(''))) +
    ebField('Primljeni iznos (RSD)', 'paid', 'type="number" min="0" max="100000000" step="0.01" placeholder="Prazno za pun iznos" ' + ebValue(receipt?.paid)) +
    '<div class="eb-lines">' + (receipt?.lines || [{}]).map(ebSaleLine).join('') + '</div>' +
    ebActions(ebBtn('Dodaj stavku', 'sale-add')) + '<p class="secondary">Pregledaj stavke i način plaćanja pre izdavanja.</p>', 'Pregledaj račun', receipt?.id || ''));
}
function ebSaleOpen(id) {
  const e = ebState();
  const receipt = e.receipts.find(r => r.id === id);
  if (!receipt) return;
  const refunded = e.receipts.some(r => r.original === id);
  show((receipt.number ? 'Račun ' + esc(receipt.number) : 'Pregled prodaje') + ' · demo',
    ebDetails([['Tip',esc(receipt.type)],['Status',ebBadge(receipt.status)],['Datum',ebDate(receipt.date)],['Plaćanje',esc(receipt.method)],
      ['Kasir',esc(receipt.cashierName || 'Demo kasir')],['Ukupno',currency(receipt.amount)],
      ['Naplaćeno',currency(receipt.paid ?? receipt.amount)],
      ...(receipt.original ? [['Original',ebBtn('Otvori original', 'sale-open', receipt.original)]] : [])]) +
    ebTable(['Artikal','Količina','Cena'], receipt.lines.map(line => ebRow([esc(line.name),esc(line.qty),currency(line.price)]))) +
    ebActions(!receipt.number ? ebBtn('Izmeni nacrt', 'sale-new', id) + ebBtn('Izdaj demo fiskalni račun', 'sale-issue', id, 'primary') :
      ebBtn('Preuzmi PDF', 'sale-pdf', id) + ebBtn('Preuzmi kopiju', 'sale-copy', id) +
      (receipt.type === 'Prodaja' && !refunded ? ebBtn('Refundacija', 'sale-refund-confirm', id) : '')));
}
function ebEmployees() {
  const e = ebState();
  return heading('Zaposleni', 'Dosijei zaposlenih, ugovori o radu, aneksi i prilozi.', ebBtn('Novi zaposleni', 'employee-form', '', 'primary')) +
    ebCard('Dosijei zaposlenih', ebTable(['Ime i prezime','Radno mesto','Početak','Status',''], e.employees.map(p => ebRow([
      '<strong>' + esc(p.name) + '</strong>', esc(p.position), ebDate(p.start), ebBadge(p.end && p.end <= dateOffset(0) ? 'Završen radni odnos' : 'Aktivan','good'),
      ebBtn('Otvori dosije', 'employee-open', p.id)
    ])), 'Još nema zaposlenih.'));
}
function ebEmployeeForm(id) {
  const p = ebState().employees.find(row => row.id === id);
  show(p ? 'Izmeni dosije' : 'Novi zaposleni', ebForm('employee', ebField('Ime i prezime', 'name', 'required maxlength="100" ' + ebValue(p?.name)) +
    ebField('Radno mesto', 'position', 'required maxlength="100" ' + ebValue(p?.position)) +
    ebPair(ebField('Početak radnog odnosa', 'start', 'type="date" required ' + ebValue(p?.start || dateOffset(0))),
      ebField('Prestanak radnog odnosa', 'end', 'type="date" ' + ebValue(p?.end))) +
    ebField('Adresa', 'address', 'maxlength="140" ' + ebValue(p?.address)), 'Sačuvaj dosije', id));
}
function ebEmployeeOpen(id) {
  const e = ebState();
  const p = e.employees.find(row => row.id === id);
  if (!p) return;
  show(esc(p.name), ebDetails([['Radno mesto',esc(p.position)],['Adresa',esc(p.address || '—')],['Početak',ebDate(p.start)],['Prestanak',ebDate(p.end)]]) +
    ebArchiveTable(e.archive.filter(item => item.employee === id)) +
    ebActions(ebBtn('Izmeni dosije', 'employee-form', id), ebBtn('Dodaj potpisani dokument', 'archive-form', 'employee:' + id), ebBtn('Pripremi ugovor ili aneks', 'contract-form', id)));
}
function ebArchiveTable(items) {
  return ebTable(['Dokument','Tip','Važi od','Važi do',''], items.sort(ebSort).map(record => ebRow([
    esc(record.title), esc(record.kind), ebDate(record.from), ebDate(record.until), ebBtn('Otvori', 'archive-open', record.id)
  ])), 'Još nema dokumenata.');
}
function ebArchive() {
  const e = ebState();
  const list = e.archive.filter(item => (!ebView.archiveKind || item.kind === ebView.archiveKind) &&
    (!ebView.archivePartner || item.partner === ebView.archivePartner) && (!ebView.archiveEmployee || item.employee === ebView.archiveEmployee) &&
    (!ebView.archiveFrom || !item.until || item.until >= ebView.archiveFrom) && (!ebView.archiveUntil || !item.from || item.from <= ebView.archiveUntil));
  return heading('Arhiva ugovora', 'Ugovori, aneksi, ponude i potpisani dokumenti.', ebBtn('Dodaj u arhivu', 'archive-form', '', 'primary')) +
    '<div class="eb-filters">' + ebSelect('Tip', 'kind', ebOption('', 'Svi tipovi', ebView.archiveKind || '') + ebOptions(ebDocKinds, ebView.archiveKind), 'data-eb-filter="archiveKind"') +
    ebSelect('Partner', 'partner', ebOption('', 'Svi partneri', ebView.archivePartner || '') + e.partners.map(p => ebOption(p.id,p.name,ebView.archivePartner)).join(''), 'data-eb-filter="archivePartner"') +
    ebSelect('Zaposleni', 'employee', ebOption('', 'Svi zaposleni', ebView.archiveEmployee || '') + e.employees.map(p => ebOption(p.id,p.name,ebView.archiveEmployee)).join(''), 'data-eb-filter="archiveEmployee"') +
    ebField('Važenje od', 'from', 'type="date" data-eb-filter="archiveFrom" ' + ebValue(ebView.archiveFrom)) +
    ebField('Važenje do', 'until', 'type="date" data-eb-filter="archiveUntil" ' + ebValue(ebView.archiveUntil)) +
    '</div>' + ebCard('Dokumenti u arhivi', ebArchiveTable(list));
}
function ebArchiveForm(context) {
  const [type, id] = context.split(':');
  const e = ebState();
  show('Dodaj dokument u arhivu', ebForm('archive', ebField('Naziv dokumenta', 'title', 'required maxlength="140"') +
    ebSelect('Tip dokumenta', 'kind', ebOptions(ebDocKinds, type === 'employee' ? 'Ugovor o radu' : 'Ugovor o saradnji')) +
    ebPair(ebSelect('Partner', 'partner', ebPartnerOptions(type === 'partner' ? id : '', true)),
      ebSelect('Zaposleni', 'employee', ebOption('', 'Bez zaposlenog', '') + e.employees.map(p => ebOption(p.id,p.name,type === 'employee' ? id : '')).join(''))) +
    ebPair(ebField('Važi od', 'from', 'type="date"'), ebField('Važi do', 'until', 'type="date"')) +
    '<label>Dokument<input type="file" name="file" required accept=".pdf,.docx,.png,.jpg,.jpeg,.txt"><small>Testni fajl do 512 kB.</small></label>', 'Sačuvaj dokument'));
}
function ebArchiveOpen(id) {
  const record = ebState().archive.find(item => item.id === id);
  if (!record) return;
  show(esc(record.title), ebDetails([['Tip',esc(record.kind)],['Važi od',ebDate(record.from)],['Važi do',ebDate(record.until)],
    ['Partner',esc(ebPartner(record.partner)?.name || '—')], ['Zaposleni',esc(ebState().employees.find(p => p.id === record.employee)?.name || '—')]]) +
    ebActions(ebBtn('Preuzmi ' + (record.template ? 'PDF nacrta' : 'dokument'), 'archive-download', id)));
}
function ebContractForm(id) {
  const p = ebState().employees.find(row => row.id === id);
  if (!p) return;
  show('Pripremi dokument za ' + esc(p.name), ebForm('contract', ebSelect('Tip dokumenta', 'kind', ebOptions(['Ugovor o radu','Aneks ugovora'])) +
    ebPair(ebField('Važi od', 'from', 'type="date" required ' + ebValue(p.start)), ebField('Važi do', 'until', 'type="date"')) +
    ebPair(ebField('Radno vreme', 'hours', 'maxlength="80"'), ebField('Ugovorena naknada (RSD)', 'salary', 'type="number" min="0" max="100000000" step="0.01"')) +
    '<label>Opis posla ili izmena<textarea name="note" required maxlength="1500" rows="4"></textarea></label>' +
    '<p class="secondary">Pripremljeni dokument je radni nacrt za pregled i dopunu.</p>', 'Sačuvaj nacrt u arhivu', id));
}
function ebCalendarExport() {
  const ical = value => String(value || '').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g,'');
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//eBox//Kalendar//SR','CALSCALE:GREGORIAN'];
  for (const task of db.tasks) {
    const monthlyDay = Number(task.date.slice(-2));
    const recurrence = task.repeat === 'MONTHLY' && monthlyDay > 28 ?
      'FREQ=MONTHLY;BYMONTHDAY=' + Array.from({length:monthlyDay - 27}, (_, index) => 28 + index).join(',') + ';BYSETPOS=-1' :
      'FREQ=' + task.repeat;
    lines.push('BEGIN:VEVENT','UID:' + encodeURIComponent(workspace + '-' + task.id) + '@ebox.invalid','DTSTAMP:' + stamp,
      (task.time ? 'DTSTART:' + task.date.replaceAll('-','') + 'T' + task.time.replace(':','') + '00' : 'DTSTART;VALUE=DATE:' + task.date.replaceAll('-','')),'SEQUENCE:' + (task.sequence || 0),'SUMMARY:' + ical(task.title),
      'DESCRIPTION:' + ical(task.note), 'STATUS:' + (task.status === 'Otkazano' ? 'CANCELLED' : 'CONFIRMED'));
    if (['WEEKLY','MONTHLY'].includes(task.repeat)) lines.push('RRULE:' + recurrence);
    if (ecIsActive(task)) {
      const eventTime = task.time || '00:00';
      const [hours,minutes] = (task.notifyTime || '09:00').split(':').map(Number);
      const [eventHours,eventMinutes] = eventTime.split(':').map(Number);
      for (const days of ecDaysFor(task)) {
        const offset = (hours-eventHours)*60 + minutes-eventMinutes - days*1440;
        lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+ical(task.title),'TRIGGER:'+(offset<0?'-':'')+'PT'+Math.abs(offset)+'M','END:VALARM');
      }
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  const encoder = new TextEncoder();
  function fold(line) {
    let count = 0;
    let output = '';
    for (const char of line) {
      const length = encoder.encode(char).length;
      if (count + length > 75) { output += '\r\n '; count = 1; }
      output += char; count += length;
    }
    return output;
  }
  downloadBlob(lines.map(fold).join('\r\n') + '\r\n','text/calendar;charset=utf-8','ebox-kalendar.ics');
}
const ebDemoTaxPayments = [
  { id:'porez', label:'Paušalni porez', glyph:'doc', amount:11500 },
  { id:'pio', label:'Penzijsko i invalidsko osiguranje (PIO)', glyph:'wallet', amount:17250 },
  { id:'zdravstveno', label:'Zdravstveno osiguranje', glyph:'doc', amount:5500 },
  { id:'nezaposlenost', label:'Osiguranje za slučaj nezaposlenosti', glyph:'doc', amount:500 }
];
function ebDemoTaxTask() {
  if (workspace !== 'sever') return;
  const task = db?.tasks.find(item => item.id === 'tax');
  if (task && task.status !== 'Otkazano' && task.amount === ebRule.total(ebDemoTaxPayments)) return task;
}
function ebDemoTaxPanel(task, section) {
  const status = paymentStatus(task);
  const addedOrders = section?.orders ?? [];
  const rows = [...ebDemoTaxPayments, ...addedOrders].map(payment => '<li><span class="overview-stat-icon is-rose">' + icon(payment.glyph) +
    '</span><strong>' + esc(payment.label) + '</strong><span class="demo-tax-amount">' + esc(currency(payment.amount)) + '</span>' +
    (status === 'Za uplatu' || payment.due ? ebBtn('Prikaži QR','payment-qr',payment.id,'small primary') : '') + '</li>').join('');
  return '<section class="card demo-tax-card" aria-labelledby="demo-tax-heading"><div class="demo-tax-header"><div>' +
    '<h2 id="demo-tax-heading">Porez i doprinosi</h2><p class="secondary">Rok za uplatu ' + formatDate(task.date) +
    '</p></div><div class="demo-tax-total"><span>Ukupno</span><strong>' + esc(currency(task.amount + ebRule.total(addedOrders))) + '</strong></div></div>' +
    '<div class="demo-tax-notice"><strong>Demo podaci</strong><span>QR kodovi služe za prikaz i ne mogu da pokrenu uplatu.</span></div>' +
    '<ul class="demo-tax-list">' + rows + '</ul><div class="demo-tax-footer">' +
    (status === 'Za uplatu' ? '<p class="secondary">U banci se koristi opcija IPS Skeniraj. Na istom telefonu možeš učitati sačuvani QR iz galerije ako banka to podržava.</p>' : tag(status)) +
    (section && role === 'accounting' ? ebBtn('Pripremi IPS QR kod','ips-form',section.title) : '') +
    buttons('Detalji obaveze','task',{style:'small',data:dataId(task.id)}) + '</div></section>';
}
const ebPaymentSectionNames = ['Porez i doprinosi','Plate','Takse','Ostalo'];
function ebAvailablePaymentSections() {
  const sections = ebState().paymentSections;
  return ebPaymentSectionNames.filter(title => !sections.some(section => section.title === title));
}
function ebPaymentSectionForm() {
  if (role !== 'accounting') return;
  const options = ebAvailablePaymentSections();
  if (options.length) show('Dodaj sekciju', ebForm('payment-section', ebSelect('Vrsta sekcije','title',ebOptions(options,options[0])), 'Dodaj sekciju'));
}
function ebSavedPaymentPanels(sections) {
  return sections.map(section => ebCard(esc(section.title),
    ebTable(['Nalog','Rok','Iznos','QR kod'], section.orders.map(order => ebRow([
      esc(order.label), formatDate(order.due), currency(order.amount), ebBtn('Prikaži QR','payment-qr',order.id)
    ])), 'Još nema pripremljenih naloga u ovoj sekciji.'),
    role === 'accounting' ? ebBtn('Pripremi IPS QR kod','ips-form',section.title) : '')).join('');
}
function ebPaymentOrder(id) {
  const saved = ebState().paymentSections.flatMap(section => section.orders).find(order => order.id === id);
  if (saved) return saved;
  const task = ebDemoTaxTask();
  const example = ebDemoTaxPayments.find(payment => payment.id === id);
  if (example && task && paymentStatus(task) === 'Za uplatu') return { ...example, due:task.date };
}
function ebPaymentDetails(order) {
  return [['Radnja',client().name],['Iznos',currency(order.amount)],['Rok',formatDate(order.due)],
    ['Primalac',order.recipient || 'Prema poreskom rešenju'],['Račun primaoca',order.account || 'Prema poreskom rešenju'],
    ['Poziv na broj',order.reference ? order.model + ' / ' + order.reference : 'Prema poreskom rešenju']];
}
function ebPaymentQrCanvas(order) {
  return ebQrCanvas('eBox DEMO | ' + order.label + ' | ' + order.amount + ' RSD | ' + order.id);
}
function ebShowPaymentQr(id) {
  const order = ebPaymentOrder(id);
  if (!order) return;
  const image = ebPaymentQrCanvas(order).toDataURL();
  show(esc(order.label), '<div class="demo-tax-notice"><strong>Primer IPS QR koda</strong><span>Probni QR za prikaz. Uplata nije moguća.</span></div>' +
    '<div class="demo-tax-qr-layout"><img class="eb-qr" src="' + image + '" alt="Demo QR kod za ' + esc(order.label) + '">' +
    '<div>' + ebDetails(ebPaymentDetails(order).map(([label,value]) => [label,esc(value)])) +
    '<div class="form-actions"><a class="button" download="ebox-demo-' + esc(order.id) + '.png" href="' + image +
    '">' + icon('download') + 'Preuzmi QR (PNG)</a>' + ebBtn('Preuzmi nalog (PDF)','payment-pdf',order.id,'primary') + '</div></div></div>');
}
function ebDownloadPaymentPdf(id) {
  const order = ebPaymentOrder(id);
  if (!order) return;
  const details = ebPaymentDetails(order).map(([label,value]) => label + ': ' + value);
  if (order.code) details.push('Šifra plaćanja: ' + order.code);
  ebPdf('Nalog za plaćanje', [order.label, 'Demo nalog · Uplata nije moguća.', '', ...details],
    'ebox-nalog-' + order.id + '.pdf', ebPaymentQrCanvas(order));
}
function ebIpsForm(title) {
  if (role !== 'accounting') return;
  const section = ebState().paymentSections.find(item => item.title === title);
  if (!section) return;
  show('Pripremi IPS QR nalog', ebForm('ips', '<p class="secondary">Sekcija ' + esc(title) +
    '. Koristi probne podatke. Nalog će biti dostupan paušalcu u prikazu ove radnje.</p>' +
    ebField('Naziv naloga', 'label', 'required maxlength="70"') +
    ebPair(ebField('Primalac', 'recipient', 'required maxlength="70"'),
      ebField('Račun primaoca', 'account', 'required maxlength="24"')) +
    ebPair(ebField('Iznos (RSD)', 'amount', 'required type="number" min="0.01" max="300000" step="0.01"'),
      ebField('Rok za uplatu', 'due', 'required type="date" ' + ebValue(ebBusinessDay()))) +
    ebPair(ebField('Šifra plaćanja', 'code', 'required inputmode="numeric" pattern="[0-9]{3}"'),
      ebSelect('Model', 'model', ebOptions(['00','97'],'00'))) +
    ebField('Poziv na broj', 'reference', 'maxlength="20"'), 'Sačuvaj demo nalog', title));
}
function ebQrCanvas(payload) {
  const qr = new EBoxQRCode(-1, 0);
  qr.addData(String.fromCharCode(...new TextEncoder().encode(payload)));
  qr.make();
  const count = qr.getModuleCount();
  const canvas = document.createElement('canvas');
  const scale = 6;
  canvas.width = canvas.height = (count + 8) * scale;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      if (qr.isDark(y, x)) context.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
    }
  }
  return canvas;
}
function ebPdf(title, groups, name, qr) {
  const canvas = document.createElement('canvas');
  canvas.width = 1190;
  canvas.height = 1684;
  const ctx = canvas.getContext('2d');
  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [];
  const kids = [];
  let bytes = 0;
  function write(value) {
    const chunk = typeof value === 'string' ? encoder.encode(value) : value;
    chunks.push(chunk); bytes += chunk.length;
  }
  function object(index, body) {
    offsets[index] = bytes;
    write(index + ' 0 obj\n');
    if (typeof body === 'function') body();
    else write(body);
    write('\nendobj\n');
  }
  function wrapped(value, width) {
    const result = [];
    for (const paragraph of String(value).split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const proposed = line ? line + ' ' + word : word;
        if (ctx.measureText(proposed).width <= width) { line = proposed; continue; }
        if (line) result.push(line);
        line = '';
        for (const char of word) {
          if (ctx.measureText(line + char).width > width) { result.push(line); line = ''; }
          line += char;
        }
      }
      result.push(line);
    }
    return result;
  }
  ctx.font = '28px sans-serif';
  const lines = groups.flatMap(group => wrapped(group, 1010));
  write('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const pageCount = Math.max(1, Math.ceil(lines.length / 28));
  for (let page = 0; page < pageCount; page++) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = '#123d39'; ctx.font = 'bold 45px sans-serif'; ctx.fillText('eBox',80,106);
    ctx.fillStyle = '#4d675f'; ctx.font = '24px sans-serif'; ctx.fillText('DEMO DOKUMENT  ·  ' + (page + 1) + ' / ' + pageCount,80,151);
    ctx.fillStyle = '#172f30'; ctx.font = 'bold 39px sans-serif'; ctx.fillText(title,80,247,1020);
    ctx.strokeStyle = '#b4c9bf'; ctx.beginPath(); ctx.moveTo(80,278); ctx.lineTo(1110,278); ctx.stroke();
    ctx.font = '28px sans-serif';
    lines.slice(page * 28, (page + 1) * 28).forEach((line,index) => ctx.fillText(line,80,335+index*44));
    if (page === 0 && qr) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qr, 80, 335 + lines.length * 44 + 24);
    }
    const image = Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.86).split(',')[1]), x => x.charCodeAt(0));
    const p = 3 + page * 3, imageId = p + 1, content = p + 2;
    kids.push(p + ' 0 R');
    object(p, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im ' + imageId + ' 0 R >> >> /Contents ' + content + ' 0 R >>');
    object(imageId, () => { write('<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + image.length + ' >>\nstream\n'); write(image); write('\nendstream'); });
    const drawing = 'q\n595 0 0 842 0 0 cm\n/Im Do\nQ\n';
    object(content,'<< /Length ' + drawing.length + ' >>\nstream\n' + drawing + 'endstream');
  }
  object(2, '<< /Type /Pages /Count ' + pageCount + ' /Kids [' + kids.join(' ') + '] >>');
  const xref = bytes;
  write('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (let index = 1; index < offsets.length; index++) write(String(offsets[index]).padStart(10,'0') + ' 00000 n \n');
  write('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  const url = URL.createObjectURL(new Blob(chunks,{type:'application/pdf'}));
  download(url,name);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function ebClick(button) {
  const action = button.dataset.action;
  if (!action?.startsWith('eb-')) return false;
  if (!db) return true;
  const { id } = button.dataset;
  const e = ebState();
  const invoice = () => db.invoices.find(i => i.id === id);
  const sale = () => e.receipts.find(r => r.id === id);
  const issueSale = () => 'FK-' + dateOffset(0).slice(0,4) + '-' + String(e.receipts.filter(r => r.number).length + 1).padStart(3,'0');
  try {
    switch (action.slice(3)) {
      case 'tab': {
        const field = { bank:'bankTab', calendar:'calendarTab', invoices:'kind', notifications:'notifTab' }[page];
        if (field) { ebView[field] = id; render(); app.querySelector('.eb-tabs [aria-pressed="true"]')?.focus(); }
        break;
      }
      case 'overview-limits': {
        const limits = document.getElementById('overview-limits');
        limits?.focus({preventScroll:true});
        limits?.scrollIntoView({block:'start'});
        break;
      }
      case 'turnover-list':
        if(role === 'accounting') ebTurnoverList();
        break;
      case 'turnover-add':
        if(role === 'accounting') ebTurnoverForm();
        break;
      case 'overview-period': {
        delete ebView.asOf;
        delete ebView.from;
        ebView.overviewPreset = id;
        render();
        app.querySelector('.overview-period summary')?.focus();
        break;
      }
      case 'invoice-new': ebInvoiceForm(id); break;
      case 'pib-apply': ebPibApply(button); break;
      case 'workspace-add': workspaceAddForm(); break;
      case 'invoice-open': ebShowInvoice(id); break;
      case 'invoice-issue': {
        const i = invoice();
        if (i?.state !== 'Nacrt') break;
        ebIssueInvoice(i, e.company);
        ebCommit('Demo dokument ' + i.number + ' je izdat.', false); ebShowInvoice(id);
        break;
      }
      case 'invoice-send': {
        const i = invoice();
        if (!i?.number || i.kind !== 'E-otpremnica' || i.exchange) break;
        i.exchange = 'Poslat · demo';
        i.channel = 'e-Otpremnica · demo';
        ebCommit('Simulirano slanje je evidentirano.', false); ebShowInvoice(id);
        break;
      }
      case 'invoice-exchange': {
        const i = invoice();
        if (i?.exchange === 'Poslat · demo' || i?.exchange === 'Pregledan · demo') {
          i.exchange = ebUsesSef(i.kind) && i.exchange === 'Poslat · demo' ? 'Pregledan · demo' : 'Prihvaćen · demo';
          ebCommit('Demo status je osvežen.', false); ebShowInvoice(id);
        }
        break;
      }
      case 'invoice-pdf': {
        const i = invoice();
        if (!i) break;
        const issuer = i.issuer || { name: client().name, ...e.company };
        const buyer = i.buyer || ebPartner(i.partner);
        const showPrice = i.kind !== 'E-otpremnica';
        ebPdf(i.kind + ' ' + (i.number || '· nacrt'), [
          'Izdavalac: ' + issuer.name + (issuer.pib ? '  ·  PIB ' + issuer.pib : ''),
          issuer.address || '', issuer.account ? 'Račun: ' + issuer.account : '', 'Kupac: ' + (buyer?.name || ebBuyer(i)),
          buyer?.pib ? 'PIB kupca: ' + buyer.pib : '', buyer?.registry ? 'Matični broj kupca: ' + buyer.registry : '',
          buyer?.address || '', 'Datum dokumenta: ' + ebDate(i.date), i.due ? 'Rok: ' + ebDate(i.due) : '', '',
          ...ebInvoiceLines(i).map(line => line.qty + ' × ' + line.name + (showPrice ? '  /  ' + currency(line.price) : '')),
          ...(showPrice ? ['', 'Ukupno: ' + currency(i.amount)] : []), i.note || ''
        ], 'ebox-' + (i.number || 'nacrt') + '.pdf');
        break;
      }
      case 'line-add': case 'sale-add': {
        const lines = button.closest('form').querySelector('.eb-lines');
        if (lines.children.length >= 30) { say('Dokument može imati do 30 stavki.'); break; }
        lines.insertAdjacentHTML('beforeend', action === 'eb-line-add' ? ebLine() : ebSaleLine());
        lines.lastElementChild.querySelector('input, select').focus();
        break;
      }
      case 'line-remove': {
        const row = button.closest('.eb-line');
        if (row.parentElement.children.length > 1) { const group = row.parentElement; row.remove(); group.lastElementChild.querySelector('input, select').focus(); }
        break;
      }
      case 'kpo-export': {
        const year = ebView.kpoYear || dateOffset(0).slice(0,4);
        const list = db.invoices.filter(i => ebRule.isFinal(i) && i.date.startsWith(year)).sort(byDate);
        const quote = value => '"' + String(value).replaceAll('"','""') + '"';
        downloadBlob('\uFEFF' + [['Datum','Račun','Kanal','Iznos RSD'],...list.map(i => [i.date,i.number,i.channel || 'eBox',i.amount])]
          .map(row => row.map(quote).join(';')).join('\r\n'), 'text/csv;charset=utf-8', 'ebox-kpo-' + year + '.csv');
        break;
      }
      case 'partner-open': ebPartnerOpen(id); break;
      case 'partner-edit': ebPartnerForm(id); break;
      case 'debtor-open': ebDebtorOpen(id); break;
      case 'bank-import': ebBankImport(id); break;
      case 'bank-category': ebView.costCategory = id; render(); break;
      case 'statement-reconcile': {
        const statement = e.statements.find(s => s.id === id);
        if (!statement || statement.error) break;
        for (const row of e.entries.filter(entry => entry.statement === id && !entry.invoice && !entry.reviewed)) {
          ebRule.matchRow(row, e.partners, db.invoices, e.entries);
          ebMatchSupplier(row, e.supplierInvoices, e.entries);
        }
        const selected = dialog.querySelector('.eb-statement-workspace [aria-pressed="true"]')?.dataset.id;
        ebCommit('Stavke izvoda su proverene.', false);
        ebStatementOpen(id, selected);
        dialog.querySelector('#statement-summary-title')?.focus();
        break;
      }
      case 'bank-template':
        downloadBlob('datum;smer;iznos;racun;partner;referenca;opis;id\n' + dateOffset(0) + ';in;12000,00;990-1001-01;Studio Kadar;RN-012;Demo uplata;DEMO-1\n',
          'text/csv;charset=utf-8', 'ebox-izvod-sablon.csv');
        break;
      case 'suppliers': ebSuppliers(); break;
      case 'supplier-form': ebSupplierForm(); break;
      case 'statement-open': ebStatementOpen(id); break;
      case 'statement-entry': {
        const statementId = button.closest('.eb-statement-workspace')?.dataset.statement;
        if (!statementId || !e.entries.some(row => row.id === id && row.statement === statementId)) break;
        ebStatementOpen(statementId, id);
        dialog.querySelector('#statement-entry-title')?.focus();
        break;
      }
      case 'statement-file': {
        const file = e.statements.find(s => s.id === id)?.file;
        if (file) download(file.data, file.name);
        break;
      }
      case 'entry': ebEntryOpen(id); break;
      case 'cash-expense-new': ebCashExpenseForm(id); break;
      case 'cash-expense-open': ebCashExpenseOpen(id); break;
      case 'fiscal-setup': ebFiscalSetup(); break;
      case 'item-new': ebItemForm(id); break;
      case 'cashier-new':
        show('Dodaj kasira', ebForm('cashier', ebField('Ime i prezime','name','required maxlength="80"') +
          ebField('Šifra kasira','code','required maxlength="20"'), 'Sačuvaj kasira')); break;
      case 'sale-new': ebSaleForm(id); break;
      case 'sale-open': ebSaleOpen(id); break;
      case 'sale-issue': {
        const r = sale();
        if (!r || r.number) break;
        if (!e.fiscal.ready) { say('Prvo završi demo podešavanje fiskalizacije.'); ebFiscalSetup(); break; }
        r.number = issueSale();
        r.status = r.paid === 0 ? 'Izdat · demo' : r.paid < r.amount ? 'Delimično naplaćen · demo' : 'Naplaćen · demo';
        r.footer = e.fiscal.footer;
        ebCommit('Demo fiskalni račun je izdat.', false); ebSaleOpen(id); break;
      }
      case 'sale-refund-confirm':
        show('Potvrdi demo refundaciju', '<p>Refundacija će biti povezana sa originalnim računom.</p>' + ebActions(ebBtn('Potvrdi refundaciju','sale-refund',id,'primary'))); break;
      case 'sale-refund': {
        const original = sale();
        if (!original?.number || original.type !== 'Prodaja' || e.receipts.some(r => r.original === id)) break;
        const r = { ...original, id:uid(), number:issueSale(), date:dateOffset(0), type:'Refundacija', status:'Refundiran · demo', original:id };
        e.receipts.push(r);
        ebCommit('Demo refundacija je evidentirana.', false); ebSaleOpen(r.id); break;
      }
      case 'sale-pdf': case 'sale-copy': {
        const r = sale();
        if (!r) break;
        ebPdf((action === 'eb-sale-copy' ? 'Kopija · ' : '') + r.type + ' ' + r.number, [
          e.company.name || client().name, 'Datum: ' + ebDate(r.date), 'Plaćanje: ' + r.method, 'Kasir: ' + (r.cashierName || 'Demo kasir'), '',
          ...r.lines.map(line => line.qty + ' × ' + line.name + ' · ' + currency(line.price)), '', 'Ukupno: ' + currency(r.amount), r.footer || ''
        ], 'ebox-' + r.number + (action === 'eb-sale-copy' ? '-kopija' : '') + '.pdf');
        break;
      }
      case 'employee-form': ebEmployeeForm(id); break;
      case 'employee-open': ebEmployeeOpen(id); break;
      case 'archive-form': ebArchiveForm(id); break;
      case 'archive-open': ebArchiveOpen(id); break;
      case 'archive-download': {
        const doc = e.archive.find(item => item.id === id);
        if (doc?.file) download(doc.file.data, doc.file.name);
        else if (doc?.template) ebPdf(doc.title, doc.template, 'ebox-' + doc.id + '.pdf');
        break;
      }
      case 'contract-form': ebContractForm(id); break;
      case 'calendar-day':
        ebView.calendarDay = id;
        render();
        app.querySelector('.calendar-day[aria-pressed="true"]')?.focus();
        break;
      case 'event-form': ebEventForm(ebRule.validDate(id) ? '' : id, ebRule.validDate(id) ? id : ''); break;
      case 'event-open': ebEventOpen(id,button.dataset.date); break;
      case 'event-cancel-confirm': {
        const event=db.tasks.find(item=>item.id===id);
        if(!event||!ecCanEdit(event)) break;
        show('Otkaži unos', '<p>Zakazani podsetnici se obustavljaju.'+(event.notifyTo?' Primalac dobija notifikaciju o otkazivanju.':'')+'</p>'+ebActions(ebBtn('Potvrdi otkazivanje','event-cancel',id,'primary')));
        break;
      }
      case 'event-cancel': {
        const t=db.tasks.find(item=>item.id===id);
        if(!t||!ecCanEdit(t)||t.status==='Otkazano') break;
        t.status='Otkazano';
        t.sequence=(t.sequence||0)+1;
        ecAnnounce(t,'Otkazano');
        ebCommit('Unos je otkazan.');
        break;
      }
      case 'notification-open': ecReadNotifications(id); break;
      case 'notification-read-all': ecReadNotifications(); break;
      case 'calendar-export': ebCalendarExport(); break;
      case 'connection': ebConnectionForm(id); break;
      case 'connection-test':
        if(e.connections?.[id]){
          e.connections[id].preview=true;
          persist('Probni tok je završen.');
          ebConnectionForm(id);
        }
        break;
      case 'tax-payments':
        if (ebDemoTaxTask()) {
          if (dialog.open) dialog.close();
          go('payments');
        }
        break;
      case 'payment-section-form': ebPaymentSectionForm(); break;
      case 'payment-qr': ebShowPaymentQr(id); break;
      case 'payment-pdf': ebDownloadPaymentPdf(id); break;
      case 'ips-form': ebIpsForm(id); break;
      case 'chat-download': {
        const file = db.messages.find(m => m.id === id)?.file;
        if (file) download(file.data, file.name);
        break;
      }
    }
  } catch (error) { say(error.message); }
  return true;
}
async function ebSubmit(form, submitter) {
  if (!db || !form.id?.startsWith('eb-')) return;
  const values = new FormData(form);
  const f = Object.fromEntries(values);
  const id = form.dataset.id;
  const e = ebState();
  const data = db;
  const button = submitter || form.querySelector('button[type="submit"]');
  if (button?.disabled) return;
  if (button) button.disabled = true;
  const check = (valid, message) => { if (!valid) throw Error(message); };
  const finish = (message, callback) => {
    if (data === db && form.isConnected) { ebCommit(message, !callback); if (callback) callback(); }
    else persist(message);
  };
  try {
    switch (form.id.slice(3)) {
      case 'turnover': {
        if(role !== 'accounting') break;
        const amount = ebRule.amount(Number(f.amount));
        check(ebRule.validDate(f.date) && f.date <= ebBusinessDay() && Number.isFinite(amount) && amount !== 0 && f.note.trim(),
          'Unesi datum, opis i iznos različit od nule.');
        e.turnoverAdjustments.push({ id:uid(), date:f.date, amount, note:f.note.trim() });
        ebCommit('Dopuna prometa je sačuvana.', false);
        ebTurnoverList();
        break;
      }
      case 'overview-period':
        check(ebRule.validDate(f.from) && ebRule.validDate(f.asOf) && f.from <= f.asOf, 'Datum početka mora biti pre ili na datum završetka.');
        ebView.from = f.from;
        if (f.asOf === ebBusinessDay()) delete ebView.asOf;
        else ebView.asOf = f.asOf;
        render();
        app.querySelector('.overview-period summary')?.focus();
        break;
      case 'invoice': {
        const sendToSef = submitter?.value === 'sef';
        check(ebPartner(f.partner) && Object.hasOwn(ebRule.types,f.kind), 'Izaberi kupca i tip dokumenta.');
        check(ebRule.validDate(f.date) && (!f.due || ebRule.validDate(f.due) && f.due >= f.date), 'Proveri datum dokumenta i rok.');
        check(!sendToSef || ebUsesSef(f.kind), 'SEF slanje je dostupno za račun ili avansni račun.');
        const quantities = values.getAll('qty'), prices = values.getAll('price');
        const lines = values.getAll('item').map((name,index) => ({ name:name.trim(), qty:Number(quantities[index]), price: f.kind === 'E-otpremnica' ? 0 : Number(prices[index]) }));
        check(lines.every(line => line.name && line.qty > 0 && line.price >= 0), 'Proveri stavke dokumenta.');
        const record = { id:id || uid(), state:'Nacrt', kind:f.kind, partner:f.partner, client:ebPartner(f.partner).name, date:f.date,
          due:f.due, note:f.note.trim(), lines, amount:ebRule.total(lines.map(line => ({amount:ebRule.amount(line.qty * line.price)}))) };
        const existing = data.invoices.findIndex(i => i.id === id && i.state === 'Nacrt');
        check(!id || existing >= 0, 'Nacrt više nije dostupan za izmenu.');
        if (sendToSef) {
          ebIssueInvoice(record, e.company);
          record.channel = 'SEF · demo';
          record.exchange = 'Poslat · demo';
        }
        if (existing >= 0) data.invoices[existing] = record;
        else data.invoices.unshift(record);
        finish(sendToSef ? 'Demo dokument je izdat i slanje u SEF je evidentirano.' : 'Nacrt je sačuvan.', () => ebShowInvoice(record.id));
        break;
      }
      case 'partner': {
        const accounts = f.accounts.split(/[\n,;]+/).map(line => line.trim()).filter(Boolean).map(ebRule.account);
        check(f.name.trim() && accounts.every(Boolean),'Proveri naziv i format računa.');
        check(!e.partners.some(p => p.id !== id && p.pib && p.pib === f.pib),'Partner sa ovim PIB-om već postoji.');
        const record = { ...f, name:f.name.trim(), accounts:[...new Set(accounts)], id:id || uid() };
        const existing = e.partners.findIndex(p => p.id === id);
        if (existing >= 0) e.partners[existing] = record; else e.partners.push(record);
        finish('Partner je sačuvan.', () => ebPartnerOpen(record.id)); break;
      }
      case 'supplier': {
        check(ebPartner(f.partner) && f.number.trim() && Number(f.amount) > 0, 'Proveri podatke računa dobavljača.');
        check(!e.supplierInvoices.some(i => i.partner === f.partner && i.number.toUpperCase() === f.number.trim().toUpperCase()), 'Račun tog dobavljača već postoji.');
        e.supplierInvoices.push({ ...f, id:uid(), amount:ebRule.amount(f.amount), number:f.number.trim() });
        finish('Račun dobavljača je evidentiran.', ebSuppliers); break;
      }
      case 'bank': {
        const record = await ebImport(f, id, e, data);
        if (data === db) { ebView.month = f.date.slice(0,7); ebView.bank = ''; ebView.bankTab = 'statements'; }
        finish(record.error ? 'Izvod je sačuvan za pregled.' : record.skipped ? 'Izvod je obrađen. Preskočeno duplikata: ' + record.skipped : 'Izvod je uvezen.',
          () => ebStatementOpen(record.id)); break;
      }
      case 'entry': {
        const row = e.entries.find(entry => entry.id === id);
        if (!row) break;
        const source = row.direction === 'in' ? data.invoices : e.supplierInvoices;
        const i = source.find(invoice => invoice.id === f.invoice);
        check(row.direction !== 'out' || !e.cashExpenses.some(expense => expense.withdrawal === id) || f.category === 'Podizanje gotovine',
          'Za ovu isplatu postoje evidentirani gotovinski troškovi.');
        check(!f.invoice || !['Interni prenos','Podizanje gotovine'].includes(f.category),'Prenos ili podizanje gotovine nisu plaćanje računa dobavljača.');
        if (f.invoice) {
          const other = e.entries.filter(entry => entry.id !== id);
          check(i && (row.direction === 'in' ? ebRule.isFinal(i) && row.amount <= ebRule.balance(i, other) : row.amount <= ebSupplierBalance(i, other)),
            'Iznos priliva prelazi otvoreni iznos računa.');
          const owner = i.partner || e.partners.find(p => p.name === i.client)?.id;
          check(!owner || !f.partner || owner === f.partner, 'Izabrani račun pripada drugom partneru.');
          row.partner = owner || f.partner;
        } else row.partner = f.partner;
        if (row.direction === 'out') {
          row.category = f.category || (f.invoice ? 'Dobavljači' : '');
          row.invoice = f.invoice;
        } else { row.invoice = f.invoice; row.reviewed = !f.invoice && f.reviewed === 'on'; }
        const inStatement = !!form.closest('.eb-statement-workspace');
        finish('Stavka je sačuvana.', () => {
          if (inStatement) {
            ebStatementOpen(row.statement, id);
            dialog.querySelector('#statement-entry-title')?.focus();
          } else ebEntryOpen(id);
        });
        break;
      }
      case 'cash-expense': {
        const source = e.entries.find(row => row.id === id && row.category === 'Podizanje gotovine');
        const remaining = ebRule.amount((source?.amount || 0) - ebRule.total(e.cashExpenses.filter(row => row.withdrawal === id)));
        const amount = ebRule.amount(f.amount);
        check(source && f.date >= source.date && amount > 0 && amount <= remaining && f.description.trim(), 'Proveri iznos, datum i opis troška.');
        e.cashExpenses.push({ id:uid(), withdrawal:id, amount, date:f.date, category:f.category, description:f.description.trim() });
        finish('Gotovinski trošak je evidentiran.'); break;
      }
      case 'company': {
        const account = f.account ? ebRule.account(f.account) : '';
        check(f.name.trim() && (!f.account || account),'Proveri naziv firme i račun.');
        e.company = { ...f, name:f.name.trim(), account };
        finish('Podaci firme su sačuvani.'); break;
      }
      case 'fiscal': {
        check(f.prepared && f.password && f.pak && f.jid && (!f.certificate?.size || /\.(pfx|p12)$/i.test(f.certificate.name)), 'Proveri demonstracione parametre sertifikata.');
        if (!e.cashiers.length) {
          check(f.cashier?.trim() && f.code?.trim(),'Dodaj kasira.');
          e.cashiers.push({ id:uid(),name:f.cashier.trim(),code:f.code.trim() });
        }
        e.fiscal = { ready:true,footer:f.footer.trim() };
        finish('Demo kasa je podešena.'); break;
      }
      case 'cashier':
        check(f.name.trim() && f.code.trim() && !e.cashiers.some(c => c.code === f.code.trim()), 'Unesi ime i jedinstvenu šifru kasira.');
        e.cashiers.push({ id:uid(),name:f.name.trim(),code:f.code.trim() }); finish('Kasir je dodat.'); break;
      case 'item': {
        check(f.name.trim() && Number(f.price) > 0,'Unesi naziv i cenu artikla.');
        const record = { id:id || uid(),name:f.name.trim(),price:ebRule.amount(f.price) };
        const existing = e.items.findIndex(item => item.id === id);
        if (existing >= 0) e.items[existing] = record; else e.items.push(record);
        finish('Artikal je sačuvan.'); break;
      }
      case 'sale': {
        const quantities = values.getAll('qty');
        const prices = values.getAll('price');
        const lines = values.getAll('item').map((key,index) => {
          const item = e.items.find(row => row.id === key);
          return { ...item, qty:Number(quantities[index]), price:prices[index] ? ebRule.amount(prices[index]) : item?.price };
        });
        check(lines.every(item => item.name && item.qty > 0),'Proveri artikle i količine.');
        const record = { id:id || uid(), type:'Prodaja', status:'Nacrt', date:dateOffset(0), cashier:f.cashier,
          cashierName:e.cashiers.find(c => c.id === f.cashier)?.name, method:f.method, lines,
          amount:ebRule.total(lines.map(item => ({amount:ebRule.amount(item.price * item.qty)}))) };
        record.paid = f.paid === '' ? record.amount : ebRule.amount(f.paid);
        check(record.paid >= 0 && record.paid <= record.amount,'Primljeni iznos ne može biti veći od vrednosti računa.');
        const index = e.receipts.findIndex(r => r.id === id && !r.number);
        if (index >= 0) e.receipts[index] = record; else if (!id) e.receipts.push(record);
        finish('Nacrt prodaje je sačuvan.', () => ebSaleOpen(record.id)); break;
      }
      case 'employee': {
        check(f.name.trim() && f.position.trim() && (!f.end || f.end >= f.start),'Proveri ime, radno mesto i datume.');
        const record = { ...f,id:id || uid(),name:f.name.trim(),position:f.position.trim() };
        const existing = e.employees.findIndex(p => p.id === id);
        if (existing >= 0) e.employees[existing] = record; else e.employees.push(record);
        finish('Dosije je sačuvan.', () => ebEmployeeOpen(record.id)); break;
      }
      case 'archive': {
        check(f.title.trim() && (!f.from || !f.until || f.until >= f.from),'Proveri naziv dokumenta i period važenja.');
        check(/\.(pdf|docx|png|jpe?g|txt)$/i.test(f.file.name),'Izaberi podržani testni fajl.');
        const file = await ebReadFile(f.file);
        const record = { ...f, file, id:uid(), date:dateOffset(0) };
        e.archive.push(record);
        finish('Dokument je sačuvan u arhivi.', () => ebArchiveOpen(record.id)); break;
      }
      case 'contract': {
        const p = e.employees.find(employee => employee.id === id);
        check(p && f.note.trim() && (!f.until || f.until >= f.from),'Proveri napomenu i period važenja.');
        const title = f.kind + ' · ' + p.name;
        const record = { id:uid(), employee:id, kind:f.kind,title,from:f.from,until:f.until,date:dateOffset(0),
          template:['Poslodavac: ' + (e.company.name || client().name), 'Zaposleni: ' + p.name, 'Radno mesto: ' + p.position,
            'Adresa zaposlenog: ' + (p.address || '—'),'Važi od: ' + ebDate(f.from),'Važi do: ' + ebDate(f.until),
            'Radno vreme: ' + (f.hours || '—'),'Ugovorena naknada: ' + (f.salary ? currency(Number(f.salary)) : '—'),'',
            f.note.trim(),'','Potpis poslodavca: ____________________','Potpis zaposlenog: ____________________'] };
        e.archive.push(record);
        finish('Nacrt je sačuvan u arhivi.', () => ebArchiveOpen(record.id)); break;
      }
      case 'event': ecSaveEvent(f,values,id); break;
      case 'connection': ebSaveConnection(id,f,values); break;
      case 'workspace-access': workspaceGrant(f.email); break;
      case 'workspace-add': workspaceAdd(f.pib); break;
      case 'payment-section':
        if (role !== 'accounting') break;
        check(ebAvailablePaymentSections().includes(f.title),'Izaberi dostupnu vrstu sekcije.');
        e.paymentSections.push({ title:f.title, orders:[] });
        finish('Sekcija je dodata.');
        break;
      case 'ips': {
        if (role !== 'accounting') break;
        const section = e.paymentSections.find(item => item.title === id);
        check(section && f.label.trim() && f.label.length <= 70 && ebRule.validDate(f.due),'Proveri sekciju, naziv i rok.');
        ebRule.transferPayload(f);
        const order = { id:uid(), label:f.label.trim(), due:f.due, amount:ebRule.amount(f.amount),
          recipient:f.recipient.trim(), account:ebRule.account(f.account), code:f.code, model:f.model, reference:f.reference.trim() };
        section.orders.push(order);
        finish('Demo nalog je sačuvan.', () => ebShowPaymentQr(order.id));
        break;
      }
    }
  } catch (error) { say(error.message); }
  finally { if (button) button.disabled = false; }
}
function ebChange(target) {
  if (target.name === 'kind' && target.form?.id === 'eb-invoice') {
    target.form.querySelector('[data-invoice-sef]').hidden = !ebUsesSef(target.value);
    return true;
  }
  const field = target.dataset.ebFilter;
  if (!field) return false;
  if (target.value || !['asOf','from','month'].includes(field)) ebView[field] = target.value;
  if (field === 'asOf' && ebView.from > ebView.asOf) ebView.from = ebView.asOf.slice(0,7) + '-01';
  if (field === 'from' && ebView.from > (ebView.asOf || dateOffset(0))) ebView.asOf = ebView.from;
  render();
  app.querySelector('[data-eb-filter="' + field + '"]')?.focus();
  return true;
}
function ebSupplierBalance(invoice, entries) {
  return ebRule.amount(Math.max(0, invoice.amount - ebRule.total(entries.filter(row => row.direction === 'out' && row.invoice === invoice.id))));
}
function ebMatchSupplier(row, invoices, entries) {
  if (row.direction !== 'out' || !row.partner || !row.reference || ['Interni prenos','Podizanje gotovine'].includes(row.category)) return;
  const matches = invoices.filter(i => i.partner === row.partner && i.number.toUpperCase() === row.reference.toUpperCase() && row.amount <= ebSupplierBalance(i, entries));
  if (matches.length === 1) { row.invoice = matches[0].id; row.category ||= 'Dobavljači'; }
}
function ebSuppliers() {
  const e = ebState();
  show('Obaveze prema dobavljačima', ebTable(['Dobavljač','Račun','Iznos','Za plaćanje'], e.supplierInvoices.sort(ebSort).map(i =>
    ebRow([esc(ebPartner(i.partner)?.name || '—'),esc(i.number),currency(i.amount),currency(ebSupplierBalance(i,e.entries))]))) +
    ebActions(ebBtn('Evidentiraj ulazni račun','supplier-form','','primary')));
}
function ebSupplierForm() {
  const options = ebOption('', 'Izaberi dobavljača', '') + ebState().partners.filter(p => p.type !== 'Kupac').map(p => ebOption(p.id,p.name,'')).join('');
  show('Evidentiraj ulazni račun', ebForm('supplier', ebSelect('Dobavljač','partner',options,'required') +
    ebPair(ebField('Broj ili referenca računa', 'number', 'required maxlength="80"'), ebField('Datum računa','date','type="date" required ' + ebValue(dateOffset(0)))) +
    ebField('Iznos (RSD)','amount','type="number" required min="0.01" max="100000000" step="0.01"'), 'Sačuvaj ulazni račun'));
}
