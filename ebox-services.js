'use strict';

const serviceReasons = {
  subscription:'Neizmirena pretplata',
  obligations:'Neizvršene obaveze',
  other:'Drugi razlog'
};

function latestServiceChange(data) {
  return data?.serviceChanges?.at(-1);
}

function servicePaused(data = db) {
  return latestServiceChange(data)?.paused === true;
}

function serviceRestricted(data = db, accountRole = role) {
  return accountRole === 'owner' && servicePaused(data);
}

function serviceCanSend(data = db, accountRole = role) {
  if (!serviceRestricted(data,accountRole)) return true;
  say('Usluge knjigovođe su pauzirane za ovu radnju.');
  return false;
}

function serviceAction(key) {
  const paused = servicePaused(book[key]);
  return buttons(paused ? 'Aktiviraj usluge' : 'Pauziraj usluge','service-manage',{
    style:paused ? 'small primary' : 'small service-pause-button',data:dataId(key)
  });
}

function serviceBar() {
  if (!db || (!servicePaused() && role !== 'accounting')) return '';
  const paused = servicePaused();
  const change = latestServiceChange(db);
  const title = paused ? 'Usluge knjigovođe su pauzirane' : 'Usluge knjigovođe su aktivne';
  const explanation = paused
    ? '<small>' + esc(serviceReasons[change.reason]) + ' · ' + ebDate(change.at.slice(0,10)) + '</small>' +
      (change.note ? '<p class="service-note">' + esc(change.note) + '</p>' : '') +
      (role === 'owner' ? '<small>Slanje poruka i dokumenata knjigovođi je privremeno pauzirano.</small>' : '')
    : '';
  return '<section class="service-bar' + (paused ? ' is-paused' : '') + '" aria-label="Status usluga knjigovođe">' +
    '<span class="calendar-kind-icon' + (paused ? ' urgent' : '') + '">' + icon(paused ? 'clock' : 'check') + '</span>' +
    '<div><strong>' + title + '</strong>' + explanation + '</div>' +
    (role === 'accounting' ? serviceAction(workspace) : '') + '</section>';
}

function serviceManage(key) {
  if (!authorizedWorkspace(key,role,activeSession?.email) || role !== 'accounting' || clients[key].status !== 'Aktivan') return;
  const company = esc(clients[key].name);
  const change = latestServiceChange(book[key]);
  if (change?.paused) {
    show('Aktiviraj usluge · ' + company, '<p>Klijent će ponovo moći da šalje poruke i dokumente knjigovođi.</p>' +
      '<p class="secondary">Razlog pauze: ' + esc(serviceReasons[change.reason]) + '</p>' +
      ebForm('service-resume','', 'Potvrdi aktiviranje',key));
    return;
  }
  show('Pauziraj usluge · ' + company, '<p>Klijent će videti status i razlog pauze. Prethodne poruke i dokumenti ostaju dostupni za pregled.</p>' +
    ebForm('service-pause',ebSelect('Razlog pauze','reason',
      Object.entries(serviceReasons).map(([value,label])=>ebOption(value,label,'')).join('')) +
      '<label>Poruka klijentu (opciono)<textarea name="note" rows="3" maxlength="400"></textarea></label>',
    'Potvrdi pauziranje',key));
}

function serviceSave(key, paused, fields) {
  if (role !== 'accounting' || !authorizedWorkspace(key,role,activeSession?.email) || clients[key].status !== 'Aktivan') return;
  const data = book[key];
  if (servicePaused(data) === paused) return;
  const reason = paused ? fields.reason : '';
  if (paused && !Object.hasOwn(serviceReasons,reason)) throw Error('Izaberi razlog pauze.');
  const entry = {id:uid(),paused,reason,note:paused ? fields.note.trim() : '',at:ecStamp()};
  (data.serviceChanges ||= []).push(entry);
  dialog.close();
  persist(paused ? 'Usluge su pauzirane.' : 'Usluge su ponovo aktivne.');
  render();
  const action = [...app.querySelectorAll('[data-action="service-manage"]')].find(button=>button.dataset.id===key);
  action?.focus({preventScroll:true});
}

function serviceNotices() {
  return (db.serviceChanges || []).map(change=>{
    const reason = serviceReasons[change.reason];
    return {id:'service:'+change.id,at:change.at,date:change.at.slice(0,10),
      kind:change.paused ? 'warning' : 'notice',priority:change.paused ? 'urgent' : 'normal',source:'accounting',
      title:change.paused ? 'Usluge knjigovođe su pauzirane' : 'Usluge knjigovođe su ponovo aktivne',
      detail:change.paused ? [reason,change.note].filter(Boolean).join(' · ') : 'Ponovo možeš da šalješ poruke i dokumente knjigovođi.'};
  });
}
