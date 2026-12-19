'use strict';

const EBoxSelect = (() => {
  const controls = new WeakMap();
  let active = null;
  let listNumber = 0;
  const unavailable = option => !option || option.disabled || option.parentElement?.disabled;
  const normalize = value => value.toLocaleLowerCase('sr-Latn-RS').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ','dj');
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 7"/></svg>';

  function labelText(select) {
    if (select.getAttribute('aria-label')) return select.getAttribute('aria-label');
    if (select.getAttribute('aria-labelledby')) {
      return select.getAttribute('aria-labelledby').split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' ').trim();
    }
    return [...(select.labels || [])].map(label => {
      const copy = label.cloneNode(true);
      copy.querySelectorAll('select, .ebox-select-control').forEach(element => element.remove());
      return copy.textContent.trim();
    }).filter(Boolean).join(' ') || select.name || 'Izbor';
  }

  function update(record) {
    const {select, trigger, value, error} = record;
    value.textContent = select.selectedOptions[0]?.label || 'Izaberi opciju';
    trigger.tabIndex = select.disabled ? -1 : 0;
    trigger.setAttribute('aria-disabled', String(select.disabled));
    if (select.validity.valid) {
      trigger.removeAttribute('aria-invalid');
      error.hidden = true;
    }
  }

  function enhance(select) {
    if (controls.has(select) || select.multiple || select.size > 1) return;
    const control = document.createElement('span');
    control.className = 'ebox-select-control';
    const trigger = document.createElement('span');
    trigger.className = 'ebox-select-trigger';
    trigger.setAttribute('role','combobox');
    trigger.setAttribute('aria-label',labelText(select));
    trigger.setAttribute('aria-haspopup','listbox');
    trigger.setAttribute('aria-expanded','false');
    if (select.required) trigger.setAttribute('aria-required','true');
    trigger.innerHTML = '<span class="ebox-select-value"></span>' + arrow;

    const error = document.createElement('span');
    error.className = 'ebox-select-error';
    error.textContent = 'Izaberi opciju.';
    error.hidden = true;
    error.setAttribute('aria-live','polite');
    const record = {select,trigger,value:trigger.firstElementChild,error,query:'',queryAt:0};
    controls.set(select,record);
    select.after(control);
    control.append(select,trigger,error);
    select.classList.add('ebox-select-input');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden','true');

    trigger.addEventListener('click', event => {
      event.preventDefault();
      if (select.disabled) return;
      trigger.focus({preventScroll:true});
      if (active?.record === record) close();
      else open(record);
    });
    trigger.addEventListener('keydown', event => handleKey(event,record));
    select.addEventListener('focus', () => trigger.focus({preventScroll:true}));
    select.addEventListener('input', () => update(record));
    select.addEventListener('change', () => update(record));
    select.addEventListener('invalid', event => {
      event.preventDefault();
      trigger.setAttribute('aria-invalid','true');
      error.hidden = false;
      trigger.focus();
    });
    update(record);
  }

  function place() {
    if (!active) return;
    const {record, list} = active;
    if (!record.trigger.isConnected || !record.trigger.getClientRects().length || record.select.disabled) {
      close();
      return;
    }
    const rect = record.trigger.getBoundingClientRect();
    const viewport = window.visualViewport;
    const x = viewport?.offsetLeft || 0, y = viewport?.offsetTop || 0;
    const w = viewport?.width || document.documentElement.clientWidth;
    const h = viewport?.height || window.innerHeight;
    const bounds = record.trigger.closest('dialog')?.getBoundingClientRect() || {top:y,bottom:y+h};
    if (rect.bottom <= Math.max(y,bounds.top) || rect.top >= Math.min(y+h,bounds.bottom)) {
      close();
      return;
    }
    const margin = 9;
    const gap = 6;
    const width = Math.min(Math.max(rect.width, 155), w - margin * 2);
    const below = y + h - rect.bottom - gap - margin;
    const above = rect.top - y - gap - margin;
    const natural = Math.min(288,list.scrollHeight + 2);
    const up = below < natural && above > below;
    list.style.width = width + 'px';
    list.style.maxHeight = Math.max(24, Math.min(288,up ? above : below)) + 'px';
    list.style.left = Math.max(x + margin, Math.min(rect.left,x + w - width - margin)) + 'px';
    list.style.top = (up ? Math.max(y + margin,rect.top - gap - list.offsetHeight) : rect.bottom + gap) + 'px';
  }

  function setCursor(index, scroll = true) {
    if (!active || index < 0 || unavailable(active.record.select.options[index])) return;
    const {record,rows} = active;
    active.cursor = index;
    rows.forEach((row,position) => row.classList.toggle('is-current',position === index));
    record.trigger.setAttribute('aria-activedescendant',rows[index].id);
    if (scroll) rows[index].scrollIntoView({block:'nearest'});
  }

  function open(record) {
    close();
    const {select,trigger} = record;
    if (select.disabled || !select.options.length) return;
    const list = document.createElement('div');
    list.className = 'ebox-select-menu';
    list.id = 'ebox-select-list-' + ++listNumber;
    list.setAttribute('role','listbox');
    list.setAttribute('aria-label',trigger.getAttribute('aria-label'));
    const rows = Array.from(select.options, (option,index) => {
      const row = document.createElement('div');
      row.id = list.id + '-option-' + index;
      row.dataset.option = index;
      row.className = 'ebox-select-option';
      row.setAttribute('role','option');
      row.setAttribute('aria-selected',String(index === select.selectedIndex));
      if (unavailable(option)) row.setAttribute('aria-disabled','true');
      const text = document.createElement('span');
      text.textContent = option.label;
      row.append(text);
      if (index === select.selectedIndex) row.insertAdjacentHTML('beforeend',tick);
      return row;
    });
    list.append(...rows);
    const host = trigger.closest('dialog[open]') || document.body;
    if (typeof list.showPopover === 'function') list.setAttribute('popover','manual');
    host.append(list);
    if (list.hasAttribute('popover')) list.showPopover();
    active = {record,list,rows,cursor:-1};
    trigger.setAttribute('aria-controls',list.id);
    trigger.setAttribute('aria-expanded','true');
    record.query = '';
    record.queryAt = 0;
    place();
    if (!active) return;
    const index = !unavailable(select.options[select.selectedIndex]) ? select.selectedIndex :
      Array.from(select.options).findIndex(option => !unavailable(option));
    setCursor(index);

    list.addEventListener('mousedown', event => event.preventDefault());
    list.addEventListener('pointerover', event => {
      const row = event.target.closest('[data-option]');
      if (row && active?.list === list) setCursor(Number(row.dataset.option),false);
    });
    list.addEventListener('click', event => {
      const row = event.target.closest('[data-option]');
      if (row && active?.list === list) choose(record,Number(row.dataset.option));
    });
  }

  function close() {
    if (!active) return;
    const {record,list} = active;
    active = null;
    list.remove();
    record.trigger.setAttribute('aria-expanded','false');
    record.trigger.removeAttribute('aria-controls');
    record.trigger.removeAttribute('aria-activedescendant');
  }

  function choose(record,index) {
    const {select,trigger} = record;
    if (select.disabled || unavailable(select.options[index])) return;
    close();
    trigger.focus({preventScroll:true});
    if (select.selectedIndex === index) return;
    select.selectedIndex = index;
    update(record);
    select.dispatchEvent(new Event('input',{bubbles:true}));
    select.dispatchEvent(new Event('change',{bubbles:true}));
  }

  function handleKey(event,record) {
    const {select} = record;
    if (select.disabled || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    const opened = active?.record === record;
    if (key === 'Tab') {
      if (opened) close();
      return;
    }
    if (key === 'Escape' && opened) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (key === 'Enter' || key === ' ' || key === 'F4') {
      event.preventDefault();
      if (opened && key === 'F4') close();
      else if (opened) choose(record,active.cursor);
      else open(record);
      return;
    }
    const available = Array.from(select.options).map((option,index)=>unavailable(option)?-1:index).filter(index=>index>=0);
    if (['ArrowDown','ArrowUp','Home','End'].includes(key)) {
      event.preventDefault();
      if (!opened) open(record);
      if (!active || !available.length) return;
      const index = available.indexOf(active.cursor);
      if (key === 'Home') setCursor(available[0]);
      else if (key === 'End') setCursor(available.at(-1));
      else if (opened && !event.altKey) setCursor(available[Math.max(0,Math.min(available.length-1,index+(key==='ArrowDown'?1:-1)))]);
      return;
    }
    if (key.length !== 1 || event.altKey) return;
    event.preventDefault();
    if (!opened) open(record);
    if (!active || !available.length) return;
    const now = Date.now();
    const search = normalize(key);
    const query = now - record.queryAt > 700 ? search : record.query + search;
    record.queryAt = now;
    record.query = query;
    const repeated = [...query].every(character=>character===search);
    const needle = repeated ? search : query;
    const index = available.indexOf(active.cursor);
    const start = repeated ? index+1 : Math.max(0,index);
    const order = available.slice(start).concat(available.slice(0,start));
    const match = order.find(position=>normalize(select.options[position].label).startsWith(needle));
    if (match !== undefined) setCursor(match);
  }

  function enhanceWithin(root) {
    if (root.matches?.('select')) enhance(root);
    root.querySelectorAll?.('select').forEach(enhance);
  }

  function start() {
    enhanceWithin(document);
    const observer = new MutationObserver(records => {
      if (active && !active.record.trigger.isConnected) close();
      records.forEach(change => {
        if (change.type === 'attributes') {
          const control = controls.get(change.target);
          if (control) update(control);
        } else change.addedNodes.forEach(node => { if (node.nodeType === 1) enhanceWithin(node); });
      });
    });
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled']});

    document.addEventListener('pointerdown', event => {
      if (active && !active.list.contains(event.target) && !active.record.trigger.contains(event.target)) close();
    },true);
    document.addEventListener('focusin', event => {
      if (active && event.target !== active.record.trigger && event.target !== active.record.select && !active.list.contains(event.target)) close();
    });
    document.addEventListener('scroll', event => {
      if (active && event.target !== active.list) place();
    },true);
    document.addEventListener('close', event => {
      if (active && event.target.contains(active.record.trigger)) close();
    },true);
    window.addEventListener('resize',place);
    window.visualViewport?.addEventListener('resize',place);
    window.visualViewport?.addEventListener('scroll',place);
  }

  return {start,enhanceWithin,close};
})();
