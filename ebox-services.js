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

const serviceRequestTitle = 'Zahtev za ponovnu aktivaciju';

function serviceLock(key, update) {
  return navigator.locks ? navigator.locks.request('ebox-service:' + key,update) : update();
}

function serviceRequestFor(data, pauseId) {
  return data.messages.find(message => message.servicePauseId === pauseId);
}

function servicePauseDetails(change) {
  const details = [serviceReasons[change.reason], ebDate(change.at.slice(0,10))].filter(Boolean);
  return '<p class="secondary">' + esc(details.join(' · ')) + '</p>';
}

function renderServiceLock() {
  if (dialog.open) dialog.close();
  EBoxSelect.close();
  app.classList.remove('nav-open');
  const pause = latestServiceChange(db);
  const request = serviceRequestFor(db,pause.id);
  const response = request ?
    '<p class="service-request-sent" role="status" tabindex="-1">' + icon('check') +
      '<span><strong>Zahtev je poslat knjigovođi.</strong><br>Pristup će biti dostupan kada ponovo aktivira usluge.</span></p>' :
    '<form id="service-reactivation" class="form service-reactivation" ' + dataId(pause.id) + '>' +
      '<label>Poruka knjigovođi<textarea name="text" rows="3" maxlength="1400" required>' +
      'Poštovani, uplata je izvršena. Molim vas da proverite uplatu i ponovo aktivirate usluge.</textarea></label>' +
      '<small>Možeš poslati jedan zahtev tokom ove pauze.</small>' +
      '<div>' + submitButton('Pošalji zahtev za aktivaciju') + '</div></form>';
  app.innerHTML = '<main id="main" class="service-lock"><section class="service-lock-panel" aria-labelledby="service-lock-title">' +
    brand() + '<h1 id="service-lock-title" tabindex="-1">Usluge knjigovođe su pauzirane</h1>' +
    '<div class="service-lock-note">' + servicePauseDetails(pause) +
    (pause.note ? '<p class="service-note">' + esc(pause.note) + '</p>' : '') + '</div>' + response + '</section></main>';
}

async function serviceSendRequest(form, button) {
  if (!app.contains(form) || button.disabled || !serviceRestricted()) return;
  const text = form.elements.text.value.trim();
  if (!text || text.length > 1400) { say('Unesi poruku do 1.400 znakova.'); return; }
  const key = workspace, pauseId = form.dataset.id;
  button.disabled = true;
  const send = () => {
    if (role !== 'owner' || workspace !== key || !app.contains(form)) return;
    const saved = localStorage.getItem(storageKey);
    const snapshot = saved ? JSON.parse(saved) : storeData;
    const data = snapshot.book[key];
    if (!data || !servicePaused(data) || latestServiceChange(data).id !== pauseId) throw Error('Status usluga se promenio. Osveži stranicu.');
    if (!serviceRequestFor(data,pauseId)) {
      data.messages.push({id:uid(),role:'owner',task:'',text,date:timestamp(),read:false,servicePauseId:pauseId});
      try { localStorage.setItem(storageKey,JSON.stringify(snapshot)); }
      catch (error) { data.messages.pop(); throw error; }
    }
    storeData = snapshot;
    ({book,clients,invites} = snapshot);
    db = data;
    render();
    app.querySelector('.service-request-sent').focus({preventScroll:true});
  };
  try {
    await serviceLock(key,send);
  } catch (error) {
    say(error.name === 'Error' ? error.message : 'Zahtev nije sačuvan. Pokušaj ponovo.');
  } finally {
    button.disabled = false;
  }
}

function serviceBar() {
  if (!db || role !== 'accounting') return '';
  const change = latestServiceChange(db);
  const paused = change?.paused;
  const title = paused ? 'Usluge knjigovođe su pauzirane' : 'Usluge knjigovođe su aktivne';
  return '<section class="service-bar' + (paused ? ' is-paused' : '') + '" aria-label="Status usluga knjigovođe">' +
    '<span class="calendar-kind-icon' + (paused ? ' urgent' : '') + '">' + icon(paused ? 'clock' : 'check') + '</span>' +
    '<div><strong>' + title + '</strong>' + (paused ? servicePauseDetails(change) : '') + '</div>' +
    serviceAction(workspace) + '</section>';
}

function serviceManage(key) {
  if (!authorizedWorkspace(key,role,activeSession?.email) || role !== 'accounting' || clients[key].status !== 'Aktivan') return;
  const company = esc(clients[key].name);
  const change = latestServiceChange(book[key]);
  if (change?.paused) {
    show('Aktiviraj usluge · ' + company, '<p>Klijent će ponovo imati pristup portalu.</p>' +
      '<p class="secondary">Razlog pauze: ' + esc(serviceReasons[change.reason]) + '</p>' +
      ebForm('service-resume','', 'Potvrdi aktiviranje',key));
    return;
  }
  show('Pauziraj usluge · ' + company, '<p>Do ponovne aktivacije, klijent će videti samo obaveštenje o pauzi i moći će da pošalje jedan zahtev za aktivaciju.</p>' +
    ebForm('service-pause',ebSelect('Razlog pauze','reason',
      Object.entries(serviceReasons).map(([value,label])=>ebOption(value,label,'')).join('')) +
      '<label>Poruka klijentu (opciono)<textarea name="note" rows="3" maxlength="400"></textarea></label>',
    'Potvrdi pauziranje',key));
}

async function serviceSave(key, paused, fields) {
  await serviceLock(key,() => {
    if (role !== 'accounting' || !authorizedWorkspace(key,role,activeSession?.email) || clients[key].status !== 'Aktivan') return;
    const saved = localStorage.getItem(storageKey);
    const snapshot = saved ? JSON.parse(saved) : storeData;
    const data = snapshot.book[key];
    if (snapshot.clients[key]?.status !== 'Aktivan' || !data || servicePaused(data) === paused) return;
    const reason = paused ? fields.reason : '';
    if (paused && !Object.hasOwn(serviceReasons,reason)) throw Error('Izaberi razlog pauze.');
    const entry = {id:uid(),paused,reason,note:paused ? fields.note.trim() : '',at:ecStamp()};
    (data.serviceChanges ||= []).push(entry);
    storeData = snapshot;
    ({book,clients,invites} = snapshot);
    if (workspace) db = book[workspace];
    dialog.close();
    persist(paused ? 'Usluge su pauzirane.' : 'Usluge su ponovo aktivne.');
    render();
    const action = [...app.querySelectorAll('[data-action="service-manage"]')].find(button=>button.dataset.id===key);
    action?.focus({preventScroll:true});
  });
}

function serviceNotices() {
  return (db.serviceChanges || []).map(change=>{
    const reason = serviceReasons[change.reason];
    return {id:'service:'+change.id,at:change.at,date:change.at.slice(0,10),
      kind:change.paused ? 'warning' : 'notice',priority:change.paused ? 'urgent' : 'normal',source:'accounting',
      title:change.paused ? 'Usluge knjigovođe su pauzirane' : 'Usluge knjigovođe su ponovo aktivne',
      detail:change.paused ? [reason,role === 'owner' ? change.note : ''].filter(Boolean).join(' · ') : 'Ponovo imaš pristup portalu.'};
  });
}
