'use strict';

const ecKinds = { deadline:'Rok', task:'Zadatak', meeting:'Sastanak', warning:'Upozorenje', notice:'Obaveštenje' };
const ecPriorities = { normal:'Redovno', important:'Važno', urgent:'Hitno' };
const ecCategories = ['Porezi i doprinosi','Račun i plaćanje','Izvod banke','Dostava dokumentacije','Istek ugovora','Rata kredita','Obnova osiguranja','Registracija vozila','Sastanak','Ostalo'];
const ecSchedule = [[7,'7 dana ranije'],[3,'3 dana ranije'],[1,'Dan ranije'],[0,'Na dan događaja']];
const ecKindsWithStatus = ['deadline','task','meeting'];
const ecType = entry => entry.eventKind || 'deadline';
const ecIsAction = entry => ecKindsWithStatus.includes(ecType(entry));
const ecCanEdit = entry => role === 'accounting' || entry?.createdRole === 'owner';
const ecDateShift = (date, days) => ebRule.iso(new Date(Date.parse(date) + days * 86400000));
const ecLocalStamp = new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Europe/Belgrade',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
const ecStamp = () => ecLocalStamp.format(new Date()).replace(' ','T');
const ecIsActive = entry => !['Završeno','Otkazano'].includes(entry.status);
const ecRoleLabel = owner => owner === 'accounting' ? 'Knjigovođa' : 'Paušalac';
const ecDaysFor = entry => entry.notifyDays || (entry.reminder ? [Number(entry.reminder)] : []);
const ecIcon = kind => ({deadline:'calendar',task:'list',meeting:'users',warning:'bell',notice:'mail'})[kind] || 'bell';

function ecData() {
  if (db.calendar) return db.calendar;
  const data = db.calendar = { notices:[],read:{owner:[],accounting:[]} };
  if (workspace !== 'sever') return data;
  const today=ebBusinessDay();
  const examples=[
    {id:'calendar-demo-warning',eventKind:'warning',priority:'urgent',title:'Proveri stanje za sledeću uplatu',
      note:'Demo upozorenje knjigovođe. Proveri iznos iz rešenja pre uplate.',date:ecDateShift(today,1),notifyDays:[0],notifyTime:'09:00'},
    {id:'calendar-demo-notice',eventKind:'notice',priority:'normal',title:'Dostavi izvode i dokumentaciju',
      note:'Demo obaveštenje. U Dokumentima dodaj izvode i račune za pregled.',date:today,notifyDays:[]}
  ];
  for(const item of examples){
    db.tasks.push({...item,status:'Otvoreno',createdRole:'accounting',notifyTo:'owner',kind:'Dostava dokumentacije'});
    data.notices.push({id:item.id+':new',eventId:item.id,kind:item.eventKind,priority:item.priority,title:item.title,
      detail:item.note,at:ecStamp(),date:item.date,source:'accounting',recipient:'owner',reason:'Dodato u kalendar'});
  }
  return data;
}
function ecKindsOptions(selected) {
  return Object.entries(ecKinds).map(([key,label]) => ebOption(key,label,selected)).join('');
}
function ebOccurrences(task, start, end) {
  if (task.status === 'Otkazano') return [];
  if (!task.repeat || task.repeat === 'none') return ebRange(task, start, end) ? [task] : [];
  const dates = [];
  if (task.repeat === 'MONTHLY') {
    const startDelta = (Number(start.slice(0,4)) - Number(task.date.slice(0,4))) * 12 + Number(start.slice(5,7)) - Number(task.date.slice(5,7));
    const endDelta = (Number(end.slice(0,4)) - Number(task.date.slice(0,4))) * 12 + Number(end.slice(5,7)) - Number(task.date.slice(5,7));
    for (let index = Math.max(0,startDelta); index <= endDelta; index++) {
      const date = ebRule.monthShift(task.date,index);
      if (date >= start && date <= end) dates.push(date);
    }
  } else if (task.repeat === 'WEEKLY') {
    const week = 7 * 86400000;
    const base = Date.parse(task.date);
    const first = base + Math.max(0,Math.ceil((Date.parse(start) - base) / week)) * week;
    for (let time = first; time <= Date.parse(end); time += week) dates.push(ebRule.iso(new Date(time)));
  }
  return dates.map(date => ({...task,date}));
}
function ecNotifications(recipient, now = ecStamp(), preview = false) {
  const day = now.slice(0,10);
  const from = ecDateShift(day,-45);
  const until = preview ? ecDateShift(day,30) : day;
  const instant = ecData().notices.filter(item => item.recipient === recipient && (preview || item.at <= now));
  const timed = db.tasks.filter(task => ecIsActive(task) && (task.notifyTo || (task.reminder ? task.assignee || 'owner' : '')) === recipient)
    .flatMap(task => {
      const days = ecDaysFor(task);
      if (!days.length) return [];
      return ebOccurrences(task,from,ecDateShift(until,Math.max(...days))).flatMap(event => days.map(offset => {
        const at = ecDateShift(event.date,-offset) + 'T' + (task.notifyTime || '09:00');
        return { id:['reminder',task.id,task.scheduleVersion ?? task.sequence ?? 0,event.date,offset].join(':'), eventId:task.id,
          kind:ecType(task),priority:task.priority,title:task.title,detail:task.note,at,date:event.date,
          source:task.createdRole || 'accounting', reason:offset ? ecSchedule.find(([value]) => value===offset)?.[1] || 'Podsetnik' : 'Na dan događaja' };
      }));
    }).filter(item => item.at.slice(0,10) >= from && (preview ? item.at.slice(0,10) <= until : item.at <= now));
  return [...instant,...timed,...(recipient==='owner'?serviceNotices():[])].sort((a,b)=>{
    const aFuture=a.at>now, bFuture=b.at>now;
    if(aFuture!==bFuture) return Number(aFuture)-Number(bFuture);
    return aFuture?a.at.localeCompare(b.at):b.at.localeCompare(a.at);
  });
}
function ecAnnounce(entry, reason = '') {
  if (!entry.notifyTo || (entry.notifyTo==='accounting' && serviceRestricted())) return;
  ecData().notices.push({id:uid(),eventId:entry.id,kind:ecType(entry),priority:entry.priority,title:entry.title,
    detail:entry.note,at:ecStamp(),date:entry.date,source:role,recipient:entry.notifyTo,reason});
}
function ecUnread(recipient = role) {
  const count = new Set(ecData().read[recipient]);
  return ecNotifications(recipient).filter(item => !count.has(item.id)).length;
}
function ecBellRefresh() {
  const bell = app.querySelector('[data-action="reminders"]');
  if (!db || !bell) return;
  const count = ecUnread();
  bell.setAttribute('aria-label','Notifikacije (' + count + ')');
  bell.innerHTML = icon('bell') + (count ? '<span class="calendar-bell-count" aria-hidden="true">'+count+'</span>' : '');
}
function ecNotificationScreen(preview = false) {
  const read = new Set(ecData().read[preview ? 'owner' : role]);
  const items = ecNotifications(preview ? 'owner' : role,ecStamp(),preview);
  const shown = !preview && ebView.notifTab === 'unread' ? items.filter(item=>!read.has(item.id)) : items;
  return heading(preview ? 'Notifikacije klijenta' : 'Notifikacije',
    preview ? 'Kako će ' + esc(client().name) + ' videti upozorenja, obaveštenja i zakazane podsetnike.' :
      'Upozorenja, obaveštenja i podsetnici iz tvog kalendara.',
    preview ? ebPage('Kalendar', 'calendar') : (items.some(item=>!read.has(item.id)) ? ebBtn('Označi sve kao pročitano','notification-read-all','','') : '')) +
    (preview ? '' : ebTabs('Prikaz notifikacija',[['all','Sve'],['unread','Nepročitane']],ebView.notifTab || 'all')) +
    '<section class="card eb-panel calendar-notifications">' + (shown.length ? shown.map(item => ecNotificationRow(item,read,preview)).join('') :
      '<p class="empty">' + (ebView.notifTab === 'unread' && !preview ? 'Nema nepročitanih notifikacija.' : 'Još nema notifikacija iz kalendara.') + '</p>') + '</section>';
}
function ecNotificationRow(item, read, preview) {
  const future = item.at > ecStamp();
  const tone = item.priority === 'urgent' || item.kind === 'warning' ? 'urgent' : item.priority === 'important' ? 'warn' : 'neutral';
  return '<article class="calendar-notification ' + (!read.has(item.id) && !preview ? 'is-unread' : '') + '"><span class="calendar-kind-icon ' + tone + '">' +
    icon(ecIcon(item.kind)) + '</span><div><div class="calendar-notification-labels">' +
    ebBadge(ecKinds[item.kind],tone) + (future ? ebBadge('Zakazano') : '') + (item.reason ? '<small>'+esc(item.reason)+'</small>' : '') +
    '</div><h3>' + esc(item.title) + '</h3>' + (item.detail ? '<p>'+esc(item.detail)+'</p>' : '') +
    '<small>' + ecRoleLabel(item.source) + ' · ' + ebDate(item.at.slice(0,10)) + ' u ' + esc(item.at.slice(11,16)) + '</small></div>' +
    (preview ? (db.tasks.some(task => task.id === item.eventId) ? ebBtn('Otvori događaj','event-open',item.eventId) : '') :
      ebBtn('Otvori','notification-open',item.id)) + '</article>';
}
function ecReadNotifications(id = '') {
  const state = ecData();
  const rows = ecNotifications(role);
  const selected = id ? rows.find(item => item.id === id) : null;
  if (id && !selected) return;
  state.read[role] = [...new Set([...state.read[role],...(selected ? [selected.id] : rows.map(item=>item.id))])];
  if (!save()) say('Oznake čitanja važe u ovoj sesiji.');
  if (page === 'notifications') render();
  else ecBellRefresh();
  if (selected) {
    const task = db.tasks.find(item=>item.id===selected.eventId);
    if (task && task.status !== 'Otkazano') ebEventOpen(task.id,selected.date);
    else show(esc(selected.title),'<p>'+esc(selected.detail || selected.reason)+'</p><p class="secondary">'+ebDate(selected.date)+'</p>');
  }
}
function ecDayRows(occurrences) {
  return occurrences.length ? '<ul class="calendar-agenda">' + occurrences.map(entry => '<li>' +
    '<span class="calendar-kind-icon '+(ecType(entry)==='warning'?'urgent':'')+'">'+icon(ecIcon(ecType(entry)))+'</span>' +
    '<div><strong>'+esc(entry.title)+'</strong><small>'+ebDate(entry.date)+(entry.time?' u '+esc(entry.time):'')+
    ' · '+ecKinds[ecType(entry)]+(ecIsAction(entry)?' · '+ecRoleLabel(entry.assignee || 'owner'):'')+'</small></div>' +
    (ecIsAction(entry)?tag(taskStatus(entry)):ebBadge(ecPriorities[entry.priority || 'normal'],entry.priority==='urgent'?'urgent':'neutral')) +
    '<button type="button" class="button small" data-action="eb-event-open" '+dataId(entry.id)+' data-date="'+esc(entry.date)+'">Otvori</button></li>').join('')+'</ul>' :
    '<p class="empty">Nema događaja za ovaj prikaz.</p>';
}
function ebCalendar() {
  ebState();
  ecData();
  const year=monthShown.getFullYear(), month=monthShown.getMonth();
  const start=dateKey(new Date(year,month,1)), end=dateKey(new Date(year,month+1,0));
  const today=ebBusinessDay();
  const day=ebView.calendarDay?.startsWith(start.slice(0,7)) ? ebView.calendarDay : today.startsWith(start.slice(0,7)) ? today : start;
  const view=ebView.calendarTab || 'month';
  const filter=ebView.calendarKind || 'all';
  const occurrences=db.tasks.filter(event=>filter==='all'||ecType(event)===filter)
    .flatMap(event=>ebOccurrences(event,start,end)).sort((a,b)=>byDate(a,b)||(a.time||'').localeCompare(b.time||''));
  const selected=occurrences.filter(event=>event.date===day);
  const offset=(new Date(year,month,1).getDay()+6)%7;
  const days=Number(end.slice(-2));
  const cells=Array.from({length:Math.ceil((offset+days)/7)*7},(_, index)=>{
    const number=index-offset+1;
    if(number<1||number>days) return '<div class="calendar-day-empty" aria-hidden="true"></div>';
    const date=start.slice(0,8)+String(number).padStart(2,'0');
    const events=occurrences.filter(event=>event.date===date);
    return '<button class="calendar-day '+(date===day?'is-selected ':'')+(date===today?'is-today':'')+'" type="button" data-action="eb-calendar-day" '+
      dataId(date)+' aria-pressed="'+(date===day)+'" aria-label="'+ebDate(date)+', broj događaja: '+events.length+'"><strong>'+number+'</strong>'+
      '<span class="calendar-day-events" aria-hidden="true">'+events.slice(0,2).map(item=>'<span class="calendar-mini-event '+ecType(item)+'">'+esc(item.title)+'</span>').join('')+
      (events.length>2?'<small>+'+(events.length-2)+'</small>':'')+'</span></button>';
  }).join('');
  const monthly = '<div class="calendar-days">'+['Pon','Uto','Sre','Čet','Pet','Sub','Ned'].map(label=>'<span class="calendar-weekday">'+label+'</span>').join('')+cells+'</div>';
  const noticeAction = role==='accounting' ? ebPage('Prikaz za klijenta','calendar-preview') : ebPage('Notifikacije','notifications');
  return heading('Kalendar',role==='accounting'?'Rokovi, upozorenja i obaveštenja za '+esc(client().name)+'.':'Tvoji rokovi, sastanci i obaveštenja od knjigovođe.',
    ebActions(noticeAction,primary('Novi unos','eb-event-form'))) +
    '<div class="calendar-controls">'+ebTabs('Prikaz kalendara',[['month','Mesec'],['list','Lista']],view)+
    '<label class="eb-inline">Vrsta <select data-eb-filter="calendarKind">'+ebOption('all','Sve vrste',filter)+ecKindsOptions(filter)+'</select></label></div>'+
    '<div class="calendar-layout">'+
      ebCard(esc(monthName.format(monthShown)),view==='month'?monthly:ecDayRows(occurrences),
        ebActions(buttons('Prethodni','month-prev',{style:'small'}),buttons('Danas','month-today',{style:'small'}),buttons('Sledeći','month-next',{style:'small'})))+
      '<div>'+ebCard('Događaji · '+ebDate(day),ecDayRows(selected),ebBtn('Dodaj za ovaj dan','event-form',day))+
      ebCard('Kalendar na telefonu','<p class="secondary">Preuzmi događaje i podsetnike kao .ics.</p>',ebActions(ebBtn('Izvezi .ics','calendar-export'),ebBtn('Podešavanje sinhronizacije','connection','calendar')))+'</div></div>';
}
function ebEventForm(id = '', date = '') {
  const entry=db.tasks.find(task=>task.id===id);
  if(entry && (!ecCanEdit(entry)||entry.status==='Otkazano')) return;
  const kind=entry ? ecType(entry) : 'deadline';
  const checked=ecDaysFor(entry || {});
  const restricted=serviceRestricted();
  const notifyTo=restricted&&entry?.notifyTo==='accounting' ? 'owner' : entry?.notifyTo ?? 'owner';
  const accountingOption = selected => restricted ? '' : ebOption('accounting','Knjigovođa',selected);
  show(entry?'Izmeni unos':'Novi unos u kalendar',ebForm('event',
    (role==='accounting'?'<div class="calendar-client"><strong>Klijent</strong><span>'+esc(client().name)+'</span></div>':'')+
    ebPair(ebSelect('Vrsta unosa','eventKind',ecKindsOptions(kind)),
      ebSelect('Prioritet','priority',Object.entries(ecPriorities).map(([key,label])=>ebOption(key,label,entry?.priority||'normal')).join(''))) +
    ebField('Naslov','title','required maxlength="100" '+ebValue(entry?.title))+
    ebPair(ebField('Datum','date','required type="date" '+ebValue(entry?.date || date || ebView.calendarDay || ebBusinessDay())),
      ebField('Vreme termina','time','type="time" '+ebValue(entry?.time))) +
    ebPair(ebSelect('Kategorija','kind',ebOptions(ecCategories,entry?.kind || 'Ostalo')),
      ebSelect('Odgovorna osoba','assignee',ebOption('owner','Paušalac',entry?.assignee || 'owner')+accountingOption(entry?.assignee))) +
    ebPair(ebSelect('Ponavljanje','repeat',[['none','Jednom'],['WEEKLY','Nedeljno'],['MONTHLY','Mesečno']].map(([value,label])=>ebOption(value,label,entry?.repeat||'none')).join('')),
      ebField('Iznos ako postoji (RSD)','amount','type="number" min="0" max="100000000" step="0.01" '+ebValue(entry?.amount)))+
    '<label>Opis ili uputstvo<textarea name="note" maxlength="800" rows="3">'+esc(entry?.note)+'</textarea></label>'+
    '<fieldset class="calendar-notify-settings"><legend>Notifikacije</legend>'+
    ebPair(ebSelect('Primalac','notifyTo',ebOption('','Bez notifikacija',notifyTo)+ebOption('owner',role==='accounting'?'Klijent':'Meni',notifyTo)+accountingOption(notifyTo)),
      ebField('Vreme podsetnika','notifyTime','type="time" required '+ebValue(entry?.notifyTime || '09:00'))) +
    '<div class="calendar-checks">'+ecSchedule.map(([offset,label])=>'<label class="eb-check"><input name="notifyDays" type="checkbox" value="'+offset+'"'+
      (checked.includes(offset)?' checked':'')+'> '+label+'</label>').join('')+'</div>'+
    '<label class="eb-check"><input type="checkbox" name="publish" '+(!entry&&role==='accounting'?'checked':'')+'> '+(entry?'Obavesti primaoca o izmeni odmah':'Obavesti primaoca odmah')+'</label>'+
    '<p class="secondary">Podsetnici se pojavljuju u eBox-u kada dospeju po vremenu u Srbiji.</p></fieldset>', 'Sačuvaj unos', id));
}
function ecSaveEvent(f, values, id) {
  const entry=db.tasks.find(t=>t.id===id);
  if(serviceRestricted()&&(f.notifyTo==='accounting'||f.assignee==='accounting')) throw Error('Dodeljivanje obaveza knjigovođi je privremeno pauzirano.');
  if (entry && (!ecCanEdit(entry)||entry.status==='Otkazano')) throw Error('Ovaj unos može da izmeni knjigovođa ili osoba koja ga je dodala.');
  if (!f.title.trim() || !ebRule.validDate(f.date) || !Object.hasOwn(ecKinds,f.eventKind)) throw Error('Proveri naslov, datum i vrstu unosa.');
  const notifyTo=['owner','accounting'].includes(f.notifyTo)?f.notifyTo:'';
  const notifyDays=notifyTo ? [...new Set(values.getAll('notifyDays').map(Number))].filter(value=>ecSchedule.some(([offset])=>offset===value)) : [];
  const update={eventKind:f.eventKind,priority:f.priority,kind:f.kind,assignee:f.assignee,repeat:f.repeat,date:f.date,time:f.time,
    title:f.title.trim(),note:f.note.trim(),amount:ecKindsWithStatus.includes(f.eventKind)?ebRule.amount(f.amount||0):0,
    notifyTo,notifyTime:f.notifyTime,notifyDays,reminder:0};
  const record=entry || {id:uid(),status:'Otvoreno',createdRole:role};
  const scheduleChanged=!entry || ['date','notifyTo','notifyTime','repeat'].some(key=>entry[key]!==update[key]) ||
    JSON.stringify(ecDaysFor(entry))!==JSON.stringify(notifyDays);
  const sequence=(record.sequence||0)+1;
  const scheduleVersion=(record.scheduleVersion??record.sequence??0)+(scheduleChanged?1:0);
  Object.assign(record,update,{sequence,scheduleVersion});
  if(!entry) db.tasks.push(record);
  if(f.publish && notifyTo) ecAnnounce(record,entry?'Izmena u kalendaru':'Dodato u kalendar');
  monthShown=new Date(record.date+'T12:00:00');
  ebView.calendarDay=record.date;
  ebCommit(f.publish && notifyTo?'Unos je sačuvan. Notifikacija je dostupna primaocu.':'Unos je sačuvan.');
}
function ebEventOpen(id, date = '') {
  const entry=db.tasks.find(task=>task.id===id);
  if(!entry) return;
  const day=ebRule.validDate(date)?date:entry.date;
  const info=ebDetails([['Vrsta',esc(ecKinds[ecType(entry)])],['Datum',ebDate(day)+(entry.time?' u '+esc(entry.time):'')],
    ['Prioritet',esc(ecPriorities[entry.priority||'normal'])],['Primalac notifikacije',entry.notifyTo?ecRoleLabel(entry.notifyTo):'—'],
    ['Ponavljanje',esc({WEEKLY:'Nedeljno',MONTHLY:'Mesečno'}[entry.repeat]||'Jednom')],
    ['Podsetnici',ecDaysFor(entry).map(offset=>ecSchedule.find(([value])=>value===offset)?.[1]).filter(Boolean).join(', ')||'—']]);
  if(ecIsAction(entry)){
    taskDetails(id,day);
    dialog.querySelector('.dialog-body').insertAdjacentHTML('beforeend',info);
  } else show(esc(entry.title),'<p class="calendar-event-note">'+esc(entry.note||'')+'</p>'+info);
  if(ecCanEdit(entry)&&entry.status!=='Otkazano') dialog.querySelector('.dialog-body').insertAdjacentHTML('beforeend',
    ebActions(ebBtn('Izmeni unos','event-form',id),ebBtn('Otkaži unos','event-cancel-confirm',id)));
}
