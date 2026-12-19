'use strict';

function authorizedWorkspace(key, userRole, email) {
  if (!Object.hasOwn(clients,key) || !Object.hasOwn(book,key)) return false;
  const company = clients[key];
  return userRole === 'accounting' ||
    (userRole === 'owner' && company.status === 'Aktivan' && !!email &&
      (company.email === email || company.accessEmails?.includes(email)));
}
function savedWorkspaceSession() {
  try { sessionStorage.setItem(sessionKey,JSON.stringify(activeSession)); } catch {}
}
function workspaceAccount() {
  if (role === 'accounting') return people.accounting;
  const email = activeSession?.email;
  const primaryCompany = Object.values(clients).find(company => company.email === email);
  return { ...people.owner, ...primaryCompany, email, label:'Paušalac' };
}
function workspaceRelationship(company) {
  if (role === 'accounting') return company.status === 'Aktivan' ? 'Klijent biroa' : company.status;
  return company.email === activeSession?.email ? 'Tvoja radnja' : 'Ovlašćeni pristup';
}
function workspaceOptions(query = '') {
  const eligible = Object.keys(clients).filter(key => authorizedWorkspace(key,role,activeSession?.email));
  const hits = eligible.filter(key => matches(clients[key].name + ' ' + clients[key].email,query));
  hits.sort((first,second) => {
    const selected = Number(second === workspace)-Number(first === workspace);
    if (selected) return selected;
    const ownFirst = clients[first].email === activeSession?.email;
    const ownSecond = clients[second].email === activeSession?.email;
    return Number(ownSecond)-Number(ownFirst) || clients[first].name.localeCompare(clients[second].name,'sr');
  });
  const list = hits.slice(0,12).map(key => {
    const company = clients[key];
    const active = workspace === key;
    return '<li><button type="button" class="workspace-option" data-action="workspace-switch" ' + dataId(key) +
      (active ? ' aria-current="true"' : '') + '><span class="avatar" aria-hidden="true">' + esc(company.initial) +
      '</span><span><strong>' + esc(company.name) + '</strong><small>' + esc(workspaceRelationship(company)) +
      '</small></span>' + (active ? '<span class="workspace-picked">'+icon('check')+'<span class="visually-hidden">Trenutno izabrana</span></span>' : '') + '</button></li>';
  }).join('');
  return (list ? '<ul class="workspace-options">' + list + '</ul>' : '<p class="empty">Nema radnji za ovaj upit.</p>') +
    (hits.length > 12 ? '<small class="workspace-result-count">Prikazano 12 od ' + hits.length + '. Pretraži naziv radnje.</small>' : '');
}
function workspaceSwitcher() {
  const company = client();
  const label = company?.name || 'Izaberi radnju';
  const labelPrefix = role === 'accounting' && !company ? 'Klijenti biroa' : 'Aktivna radnja';
  return '<details class="workspace-switch"><summary aria-label="Izaberi radnju' + (company ? ' · ' + esc(company.name) : '') + '">' +
    '<span class="workspace-switch-avatar" aria-hidden="true">' + (company ? esc(company.initial) : icon('users')) + '</span>' +
    '<span class="workspace-switch-value"><small>' + labelPrefix + '</small><strong>' + esc(label) + '</strong></span>' +
    '<span class="workspace-switch-chevron">' + icon('chevron') + '</span></summary>' +
    '<div class="workspace-switch-panel"><div class="workspace-switch-heading"><strong>' + (role === 'accounting' ? 'Radnje klijenata' : 'Radnje kojima imaš pristup') +
    '</strong></div>' + (role === 'accounting' ? '<label class="workspace-switch-search">'+icon('search')+
      '<input id="workspace-switch-query" type="search" placeholder="Pretraži radnje po nazivu ili mejlu" aria-label="Pretraži radnje" maxlength="120"></label>' : '') +
    '<div id="workspace-switch-options">' + workspaceOptions() + '</div>' +
    (role === 'accounting' ? '<div class="workspace-switch-footer">' + ebPage('Portfolio klijenata','clients') + '</div>' : '') +
    '</div></details>';
}
function switchWorkspace(key, nextPage = 'overview') {
  if (!authorizedWorkspace(key,role,activeSession?.email)) return false;
  workspace = key;
  db = book[key];
  activeSession.workspace = key;
  savedWorkspaceSession();
  docQuery = '';
  docFilter = 'all';
  taskFilter = 'all';
  monthShown = new Date();
  go(nextPage);
  return true;
}
function workspaceSwitchClick(key) {
  if (key === workspace) {
    const menu = app.querySelector('.workspace-switch');
    menu.open = false;
    menu.querySelector('summary').focus();
    return;
  }
  const next = Object.hasOwn(pages,page) ? page : 'overview';
  if (switchWorkspace(key,next)) {
    window.scrollTo(0,0);
    app.querySelector('.workspace-switch summary')?.focus({preventScroll:true});
    say('Aktivna radnja je ' + client().name + '.');
  }
}
function workspaceAccessForm() {
  if (role !== 'accounting' || !db) return;
  const company = client();
  const delegates = company.accessEmails || [];
  const table = ebTable(['Nalog','Pristup'],[
    ebRow([esc(company.email),ebBadge('Vlasnik','good')]),
    ...delegates.map(email => ebRow([esc(email),ebBadge('Ovlašćeni pristup')]))
  ]);
  show('Pristup radnji · ' + esc(company.name),table+ebForm('workspace-access',
    ebField('E-adresa postojećeg demo naloga','email','type="email" maxlength="160" placeholder="nalog@example.test" required') +
    '<p class="secondary">Ovlašćeni nalog će ovu radnju videti u svom izboru radnji.</p>','Dodaj pristup'));
}
function workspaceGrant(email) {
  if (role !== 'accounting' || !db) return;
  const value = email.trim().toLowerCase();
  const company = client();
  if (!Object.values(clients).some(item=>item.status === 'Aktivan' && item.email === value)) throw Error('Izaberi e-adresu postojećeg aktivnog demo naloga.');
  if (company.status !== 'Aktivan') throw Error('Radnja još nije aktivna.');
  if (company.email === value || company.accessEmails?.includes(value)) throw Error('Ovaj nalog već ima pristup radnji.');
  (company.accessEmails ||= []).push(value);
  persist('Demo pristup radnji je dodat.');
  workspaceAccessForm();
}
