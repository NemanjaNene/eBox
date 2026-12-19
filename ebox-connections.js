'use strict';

const ebConnections = {
  sef: { label:'Sistem elektronskih faktura', short:'SEF', icon:'doc', description:'Podešavanje po firmi i statusi slanja izlaznih dokumenata.',
    steps:['Odaberi firmu i okruženje za razmenu.','Poveži pristup iz SEF-a.','Prati prijem i status poslatih dokumenata u Fakturama.'],
    example:['Primljen demo dokument','Prihvaćen demo dokument'], destination:'invoices' },
  dispatch: { label:'Sistem e-Otpremnica', short:'e-Otpremnica', icon:'receipt', description:'Slanje otpremnice i praćenje statusa isporuke.',
    steps:['Odaberi firmu i okruženje za razmenu.','Poveži pristup sistemu e-Otpremnica.','Kreiraj otpremnicu i proveri status slanja.'],
    example:['Demo otpremnica je poslata','Demo otpremnica je primljena'], destination:'invoices' },
  bank: { label:'Povezivanje banke', short:'Banka', icon:'wallet', description:'Računi firme i dozvole za prijem izvoda.',
    steps:['Izaberi banku i račun firme.','Tvoja banka prikazuje dozvole i traži potvrdu.','Pristigli izvodi se pojavljuju u Banci za pregled i rasknjižavanje.'],
    example:['Demo saglasnost evidentirana','Demo izvod je dostupan za pregled'], destination:'bank' },
  email: { label:'Prijem izvoda preko mejla', short:'Izvodi preko mejla', icon:'mail', description:'Prosleđivanje i pregled izvoda po firmi.',
    steps:['Preuzmi namensku adresu firme.','Na tu adresu prosleđuješ izvode ili podesiš automatsko prosleđivanje.','Proveri banku, period i izvod pre rasknjižavanja.'],
    example:['Demo poruka sa izvodom primljena','Demo izvod je izdvojen bez dupliranja'], destination:'bank' },
  calendar: { label:'Sinhronizacija kalendara', short:'Kalendar na telefonu', icon:'calendar',
    description:'Prikaz odabranih događaja na telefonu, uz dozvolu korisnika.',
    steps:['Izaberi Google Calendar ili Apple Kalendar.','Potvrdi kojim vrstama događaja daješ pristup.','Proveri kako se prikazuje termin, njegova izmena ili otkazivanje.'],
    example:['Demo događaj dodat u povezani kalendar','Demo promena termina je primenjena'], destination:'calendar' }
};
function ebConnectionCards() {
  return '<div class="connection-grid">'+Object.entries(ebConnections).map(([key,item])=>{
    const saved=ebState().connections?.[key];
    return '<article class="connection-card"><span class="calendar-kind-icon">'+icon(item.icon)+'</span><div><h3>'+item.label+'</h3><p>'+
      esc(item.description)+'</p>'+ebBadge(saved?'Demo konfiguracija sačuvana':'Za podešavanje',saved?'good':'neutral')+'</div>'+
      ebBtn('Otvori podešavanja','connection',key)+'</article>';
  }).join('')+'</div>';
}
function ebConnectionForm(key) {
  if(!Object.hasOwn(ebConnections,key)) return;
  const item=ebConnections[key];
  const value=ebState().connections?.[key] || {};
  const choice=key==='calendar' ? ebSelect('Kalendar','provider',ebOptions(['Google Calendar','Apple Kalendar'],value.provider)) :
    key==='bank' ? ebPair(ebField('Naziv banke','bank','required maxlength="80" '+ebValue(value.bank||'Demo banka')),
      ebField('Testni račun','account','required maxlength="24" '+ebValue(value.account||'990-1010-10'))) :
    key==='email' ? ebDetails([['Demo adresa','izvodi-'+esc(workspace)+'@example.test']])+
      ebField('Adresa pošiljaoca','sender','type="email" required '+ebValue(value.sender||'izvodi@example.test')) :
    ebSelect('Okruženje','environment',ebOptions(['Testno','Produkcijsko'],value.environment));
  const permission = key==='calendar' ? '<fieldset class="calendar-notify-settings"><legend>Događaji za sinhronizaciju</legend>'+
    Object.entries(ecKinds).map(([type,label])=>'<label class="eb-check"><input type="checkbox" name="scope" value="'+type+'"'+
      ((value.scope || ['deadline','meeting']).includes(type)?' checked':'')+'> '+label+'</label>').join('')+'</fieldset>' :
    key==='bank'?'<label class="eb-check"><input name="consent" type="checkbox" required> Dozvoli prijem testnih izvoda</label>':'';
  show(item.label, '<div class="eb-notice"><strong>Demo podešavanje</strong><span>Prikaz koraka i statusa veze sa spoljnim servisom.</span></div>'+
    '<ol class="eb-steps">'+item.steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol>'+
    ebForm('connection',choice+permission,'Sačuvaj probno podešavanje',key)+
    (value.preview?'<div class="connection-preview"><h3>Rezultat simulacije</h3><ol>'+item.example.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ol></div>':'')+
    ebActions(value.provider||value.sender||value.bank||value.environment ? ebBtn('Pokreni probu','connection-test',key) : '',ebPage('Otvori '+item.short,item.destination)));
}
function ebSaveConnection(key,f,values) {
  if(!Object.hasOwn(ebConnections,key)) return;
  const e=ebState();
  const config=e.connections ||= {};
  if(key==='bank' && !ebRule.account(f.account)) throw Error('Proveri broj testnog računa.');
  if(key==='calendar' && !values.getAll('scope').length) throw Error('Izaberi bar jednu vrstu događaja.');
  config[key]={provider:f.provider,sender:f.sender,bank:f.bank,account:f.account,environment:f.environment,
    scope:values.getAll('scope'),preview:false};
  persist('Demo konfiguracija je sačuvana.');
  render();
  ebConnectionForm(key);
}
