'use strict';

const EBoxDomain = (() => {
  const types = { 'Račun': 'RN', 'Avansni račun': 'AV', 'Predračun': 'PF', 'E-otpremnica': 'OT' };
  const amount = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  const total = (records, field = 'amount') => amount(records.reduce((sum, record) => sum + Number(record[field] || 0), 0));
  const account = value => {
    const text = String(value ?? '').trim();
    if (/^RS\d{20}$/i.test(text)) return text.slice(4);
    const parts = text.split('-');
    if (parts.length === 3 && /^\d{3}$/.test(parts[0]) && /^\d{1,13}$/.test(parts[1]) && /^\d{2}$/.test(parts[2])) {
      return parts[0] + parts[1].padStart(13, '0') + parts[2];
    }
    return /^\d{18}$/.test(text) ? text : '';
  };
  const iso = date => date.toISOString().slice(0, 10);
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && iso(new Date(value)) === value;
  function monthShift(value, months) {
    const base = new Date(value);
    const shifted = new Date(base);
    shifted.setUTCDate(1);
    shifted.setUTCMonth(shifted.getUTCMonth() + months + 1);
    shifted.setUTCDate(0);
    shifted.setUTCDate(Math.min(base.getUTCDate(), shifted.getUTCDate()));
    return iso(shifted);
  }
  function windowStarts(end) {
    const next = new Date(monthShift(end, -12));
    next.setUTCDate(next.getUTCDate() + 1);
    return [end.slice(0, 4) + '-01-01', iso(next)];
  }
  function number(invoices, kind, date) {
    const year = date.slice(0, 4);
    const prefix = types[kind];
    const used = invoices.filter(item => item.kind === kind).map(item => {
      const current = new RegExp('^' + prefix + '-' + year + '-(\\d+)$').exec(item.number);
      const oldPrefix = kind === 'Predračun' ? '(?:PR|PF)' : prefix;
      const old = new RegExp('^' + oldPrefix + '-(\\d+)$').exec(item.number);
      return Number(current?.[1] || (item.date?.startsWith(year) ? old?.[1] : 0) || 0);
    });
    return prefix + '-' + year + '-' + String(Math.max(0, ...used) + 1).padStart(3, '0');
  }
  const isFinal = invoice => invoice.kind === 'Račun' && invoice.state !== 'Nacrt';
  const settlements = (entries, id) => entries.filter(row => row.invoice === id && row.direction === 'in');
  function balance(invoice, entries) {
    return amount(Math.max(0, invoice.amount - (invoice.paid ? invoice.amount : total(settlements(entries, invoice.id)))));
  }
  function parseCSV(text, defaults) {
    const input = text.replace(/^\uFEFF/, '').trim();
    const first = input.split(/\r?\n/, 1)[0];
    const delimiter = first.includes(';') ? ';' : ',';
    const matrix = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < input.length; i++) {
      const char = input[i];
      if (char === '"') {
        if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
        else if (quoted || !cell) quoted = !quoted;
        else throw Error('Proveri navodnike u CSV fajlu.');
      } else if (!quoted && char === delimiter) { row.push(cell.trim()); cell = ''; }
      else if (!quoted && char === '\n') { matrix.push([...row, cell.trim()]); row = []; cell = ''; }
      else cell += char;
    }
    if (quoted) throw Error('Nedostaje završni navodnik u CSV fajlu.');
    matrix.push([...row, cell.trim()]);
    const [header, ...rows] = matrix;
    const columns = ['datum', 'smer', 'iznos', 'racun', 'partner', 'referenca', 'opis', 'id'];
    if (columns.some((column, index) => header[index]?.toLowerCase() !== column)) throw Error('Zaglavlje ne odgovara CSV šablonu.');
    if (!rows.length || rows.length > 500) throw Error('Izvod mora imati od 1 do 500 stavki.');
    return { ...defaults, rows: rows.map(([date, direction, value, bankAccount, name, reference, description, bankId], index) => {
      const number = /^\d+(?:[,.]\d{1,2})?$/.test(value) ? Number(value.replace(',', '.')) : NaN;
      if (!validDate(date) || !['in', 'out'].includes(direction) || !number || !Number.isFinite(number) || number > 100000000000) {
        throw Error('CSV red ' + (index + 2) + ' ima neispravan datum, smer ili iznos.');
      }
      return { date, direction, amount: amount(number), bankAccount: account(bankAccount), name, reference, description, bankId };
    }) };
  }
  function matchRow(row, partners, invoices, previous) {
    const candidates = row.bankAccount ? partners.filter(p => p.accounts.includes(row.bankAccount)) : [];
    if (candidates.length === 1) row.partner = candidates[0].id;
    if (row.direction === 'out' && !row.category) {
      const rules = [
        [/podizanje gotovine|cash withdrawal/i, 'Podizanje gotovine'],
        [/provizij|bankarsk[ae] naknad/i, 'Naknade banke'],
        [/zarada|plate zaposlen/i, 'Zarade'],
        [/plaćanje dobavlja|placanje dobavlja/i, 'Dobavljači']
      ];
      row.category = rules.find(([pattern]) => pattern.test(row.description || ''))?.[1];
    }
    if (row.direction !== 'in' || !row.partner || !row.reference) return row;
    const match = invoices.filter(i => isFinal(i) && (i.partner === row.partner || (!i.partner && i.client === candidates[0]?.name)) && i.number.toUpperCase() === row.reference.toUpperCase());
    if (match.length === 1 && row.amount <= balance(match[0], previous)) row.invoice = match[0].id;
    return row;
  }
  const entryNeedsReview = row => row.direction === 'in' ? !row.invoice && !row.reviewed : !row.category;
  const statementStatus = (statement, entries) => {
    if (statement.error) return ['Greška pri učitavanju', 'urgent', 0];
    const pending = entries.filter(row => row.statement === statement.id && entryNeedsReview(row)).length;
    return pending ? ['Za proveru', 'warn', pending] : ['Rasknjižen', 'good', 0];
  };
  function transferPayload(f) {
    const recipient = String(f.recipient || '').trim();
    const purpose = String(f.purpose || '').trim();
    const reference = String(f.reference || '').trim();
    const model = String(f.model || '00');
    const r = account(f.account);
    const cents = amount(f.amount);
    if (!r || !(cents > 0 && cents <= 300000) || !recipient || recipient.length > 70 || purpose.length > 35
      || /[|\r\n]/.test(recipient + purpose) || !/^\d{3}$/.test(f.code) || !/^(00|97)$/.test(model)
      || (reference && !/^[A-Za-z0-9-]{1,20}$/.test(reference)) || (model === '97' && !/^\d{3,20}$/.test(reference))) {
      throw Error('Proveri račun, iznos do 300.000 RSD, šifru plaćanja i poziv na broj.');
    }
    if (model === '97') {
      let remainder = 0;
      const check = reference.slice(2) + reference.slice(0, 2);
      for (const digit of check) remainder = (remainder * 10 + Number(digit)) % 97;
      if (remainder !== 1) throw Error('Kontrolni broj modela 97 nije ispravan.');
    }
    return ['K:PR', 'V:01', 'C:1', 'R:' + r, 'N:' + recipient, 'I:RSD' + cents.toFixed(2).replace('.', ','), 'SF:' + f.code,
      purpose && 'S:' + purpose, reference && 'RO:' + model + reference].filter(Boolean).join('|');
  }
  return { types, amount, total, account, iso, validDate, monthShift, windowStarts, number, isFinal, settlements, balance, parseCSV, matchRow, entryNeedsReview, statementStatus, transferPayload };
})();
