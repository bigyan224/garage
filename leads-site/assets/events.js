/* GarageKhata Field Leads — actions, event wiring & init */

function logOutcome(outcomeKey) {
  if (!callCtx) return;
  const l = LEAD_MAP.get(callCtx.id); if (!l) return;
  const o = OUTCOMES.find(function (x) { return x.key === outcomeKey; }); if (!o) return;
  const lang = callCtx.lang || 'en';
  const noteEl = $('#callNote');
  const note = noteEl ? noteEl.value.trim() : '';
  const t = ensureTrack(l.id);
  const now = nowISO();
  const follow = o.days > 0 ? addDaysISO(o.days) : '';
  const ph = primaryPhone(l);

  t.status = o.status;
  t.attempts = (t.attempts || 0) + 1;
  t.lastCalledAt = now;
  t.nextFollowUp = follow;
  (t.callLog = t.callLog || []).push({ id: uid(), ts: now, outcome: o.key, status: o.status, note: note, phone: ph ? ph.display : '', followUp: follow });
  if (note) (t.notes = t.notes || []).push({ id: uid(), ts: now, text: note });
  t.updatedAt = now;
  saveState();

  const next = getQueue().filter(function (x) { return x.id !== l.id; })[0];
  if (next) {
    callCtx = { id: next.id, lang: lang };
    renderCallModal();
    toast('Logged ' + l.name + ' → ' + o.label + ' · next: ' + next.name, 'good');
  } else {
    closeCall();
    toast('Logged ' + l.name + ' → ' + o.label + ' · queue is clear', 'good');
  }
  if (drawerId) renderDrawer();
  renderAll();
}

function clearFilters() {
  FILTER_KEYS.forEach(function (k) { ui[k] = DEFAULT_UI[k]; });
  persistUI();
  renderView();
}

function handleImportFile(file) {
  if (!file) return;
  const modeEl = $('#importMode');
  const mode = modeEl ? modeEl.value : 'merge';
  const reader = new FileReader();
  reader.onload = function () {
    const text = String(reader.result || '');
    try {
      if (/\.json$/i.test(file.name) || text.trim().charAt(0) === '{') {
        const p = JSON.parse(text);
        const st = p && p.state ? p.state : p;
        if (!st || !st.leads || typeof st.leads !== 'object') {
          importResult = { ok: false, msg: 'That JSON does not look like a GarageKhata backup (missing “state.leads”).' };
        } else if (mode === 'replace' && !confirm('Replace ALL tracking data in this browser with this backup? Current statuses, notes and call logs will be overwritten.')) {
          importResult = { ok: false, msg: 'Import cancelled — nothing was changed.' };
        } else {
          importResult = importState(st, mode);
        }
      } else if (mode === 'replace') {
        importResult = { ok: false, msg: 'CSV files can only be merged. Choose “Merge with my tracking”, or use a JSON backup to replace.' };
      } else {
        importResult = importCSV(text);
      }
    } catch (err) {
      importResult = { ok: false, msg: 'Could not read that file: ' + (err && err.message ? err.message : err) };
    }
    renderAll();
    if (importResult && importResult.ok) toast('Import complete', 'good');
    else if (importResult) toast(importResult.msg, 'warn');
  };
  reader.onerror = function () {
    importResult = { ok: false, msg: 'Could not read the file.' };
    renderAll();
  };
  reader.readAsText(file);
}

function handleAction(act, el, e) {
  const id = el.getAttribute('data-id');
  switch (act) {
    case 'open': openDrawer(id); break;
    case 'close-drawer': closeDrawer(); break;
    case 'call': openCall(id); break;
    case 'close-call': closeCall(); break;
    case 'close-call-back':
      if (e.target && e.target.classList && e.target.classList.contains('modal-back')) closeCall();
      break;
    case 'call-lang':
      if (callCtx) { callLang = el.getAttribute('data-lang') || 'en'; callCtx.lang = callLang; renderCallModal(); }
      break;
    case 'copy-opener':
      if (callCtx) {
        const l = LEAD_MAP.get(callCtx.id);
        if (l) copyText(callCtx.lang === 'ne' ? openerNe(l) : openerEn(l), 'Opener copied');
      }
      break;
    case 'open-scripts': closeCall(); setView('scripts'); break;
    case 'open-drawer-from-call': closeCall(); openDrawer(id); break;
    case 'log-outcome': logOutcome(el.getAttribute('data-outcome')); break;
    case 'set-status': {
      const st = el.getAttribute('data-st');
      if (id && STATUS_LABEL[st]) { patchTrack(id, { status: st }); renderDrawer(); renderAll(); }
      break;
    }
    case 'set-priority': {
      const p = el.getAttribute('data-p');
      if (id && 'ABC'.indexOf(p) !== -1) { patchTrack(id, { priority: p }); renderDrawer(); renderAll(); }
      break;
    }
    case 'clear-followup':
      if (id) { patchTrack(id, { nextFollowUp: '' }); renderDrawer(); renderAll(); }
      break;
    case 'del-note': {
      const nid = el.getAttribute('data-nid');
      const t = state.leads[id];
      if (t && Array.isArray(t.notes)) {
        t.notes = t.notes.filter(function (n) { return n.id !== nid; });
        t.updatedAt = nowISO();
        saveState();
        renderDrawer(); renderAll(); toast('Note deleted', 'warn');
      }
      break;
    }
    case 'copy-primary': {
      const l = LEAD_MAP.get(id); const ph = l ? primaryPhone(l) : null;
      if (ph) copyText(ph.display, 'Copied ' + ph.display);
      break;
    }
    case 'copy': {
      const text = el.getAttribute('data-text') || '';
      if (text) copyText(text, 'Copied ' + text);
      break;
    }
    case 'start-queue': {
      const q = getQueue();
      if (!q.length) { toast('Queue is clear — nothing callable left', 'warn'); break; }
      openCall(q[0].id);
      break;
    }
    case 'queue-more': queueLimit += 25; renderView(); break;
    case 'export-json': exportJSON(); break;
    case 'export-csv': exportCSV(LEADS); break;
    case 'export-filtered': exportCSV(filteredLeads()); break;
    case 'export-queue': exportQueueCSV(); break;
    case 'set-area':
      ui.area = el.getAttribute('data-area') || 'All';
      persistUI(); renderView();
      break;
    case 'set-layout':
      ui.view = el.getAttribute('data-view') === 'table' ? 'table' : 'cards';
      persistUI(); renderView();
      break;
    case 'clear-q': {
      ui.q = ''; persistUI();
      const inp = $('#leadSearch');
      if (inp) {
        inp.value = '';
        const cb = inp.parentNode.querySelector('.search-clear'); if (cb) cb.hidden = true;
        inp.focus();
        renderLeadResults();
      } else renderView();
      break;
    }
    case 'clear-filters': clearFilters(); break;
    case 'goto-cat':
      ui.cat = el.getAttribute('data-cat') || 'All';
      persistUI(); setView('leads');
      break;
    case 'script-lang':
      scriptLang = el.getAttribute('data-lang') === 'ne' ? 'ne' : 'en';
      renderView();
      break;
    case 'copy-script': {
      const i = parseInt(el.getAttribute('data-i'), 10);
      const b = (SCRIPTS[scriptLang] || SCRIPTS.en)[i];
      if (b) copyText(b.t, 'Copied: ' + b.k);
      break;
    }
    case 'copy-all-script': {
      const blocks = SCRIPTS[scriptLang] || SCRIPTS.en;
      copyText(blocks.map(function (b) { return b.k.toUpperCase() + '\n' + b.t; }).join('\n\n'), 'Full call flow copied');
      break;
    }
    case 'copy-template': {
      const i = parseInt(el.getAttribute('data-i'), 10);
      const tp = SCRIPTS.templates[i];
      if (tp) copyText(tp.text, 'Copied: ' + tp.title);
      break;
    }
    case 'set-act-filter':
      ui.actFilter = el.getAttribute('data-f') || 'all';
      actLimit = 60; persistUI(); renderView();
      break;
    case 'act-more': actLimit += 60; renderView(); break;
    case 'reset-tracking':
      if (confirm('Delete ALL tracking data saved in this browser (statuses, notes, call logs, follow-ups, owners, DNC)?\n\nThe 190 built-in leads are not affected. This cannot be undone — export a JSON backup first.')) resetAllTracking();
      break;
    default: break;
  }
}

/* ---------- delegated events ---------- */
document.addEventListener('click', function (e) {
  const ov = e.target.closest ? e.target.closest('#overlay') : null;
  if (ov) { closeDrawer(); return; }

  const actEl = e.target.closest ? e.target.closest('[data-act]') : null;
  if (actEl) { handleAction(actEl.getAttribute('data-act'), actEl, e); return; }

  const navEl = e.target.closest ? e.target.closest('[data-nav]') : null;
  if (navEl) { setView(navEl.getAttribute('data-nav')); return; }

  const openEl = e.target.closest ? e.target.closest('[data-open]') : null;
  if (openEl) {
    if (e.target.closest('a, button, input, select, textarea, label')) return;
    openDrawer(openEl.getAttribute('data-open'));
  }
});

document.addEventListener('change', function (e) {
  const t = e.target;
  if (!t || !t.matches) return;
  if (t.matches('select[data-ui]')) {
    const k = t.getAttribute('data-ui');
    ui[k] = t.value; persistUI();
    renderLeadResults();
    return;
  }
  if (t.matches('[data-owner]')) {
    patchTrack(t.getAttribute('data-owner'), { assigned: t.value.trim() });
    return;
  }
  if (t.matches('[data-followup]')) {
    const id = t.getAttribute('data-followup');
    const v = t.value || '';
    patchTrack(id, { nextFollowUp: v });
    toast(v ? 'Follow-up saved: ' + fmtDate(v) : 'Follow-up date cleared', 'good');
    renderDrawer(); renderAll();
    return;
  }
  if (t.matches('[data-dnc]')) {
    const id = t.getAttribute('data-dnc');
    patchTrack(id, { doNotCall: t.checked });
    toast(t.checked ? 'Marked do-not-call' : 'Removed from do-not-call', t.checked ? 'warn' : 'good');
    renderDrawer(); renderAll();
    return;
  }
  if (t.id === 'importFile') {
    const f = t.files && t.files[0];
    handleImportFile(f);
    t.value = '';
  }
});

document.addEventListener('input', function (e) {
  const t = e.target;
  if (!t || t.id !== 'leadSearch') return;
  ui.q = t.value;
  persistUI();
  const cb = t.parentNode.querySelector('.search-clear');
  if (cb) cb.hidden = !ui.q;
  renderLeadResults();
});

document.addEventListener('submit', function (e) {
  if (e.target.id === 'noteForm') {
    e.preventDefault();
    const id = e.target.getAttribute('data-id');
    const ta = $('#noteInput');
    const text = ta ? ta.value.trim() : '';
    if (!text) { toast('Write a note first', 'warn'); if (ta) ta.focus(); return; }
    const t = ensureTrack(id);
    (t.notes = t.notes || []).push({ id: uid(), ts: nowISO(), text: text });
    t.updatedAt = nowISO();
    saveState();
    renderDrawer(); renderAll();
    toast('Note added', 'good');
    const ta2 = $('#noteInput'); if (ta2) ta2.focus();
    return;
  }
  if (e.target.id === 'globalSearchForm') {
    e.preventDefault();
    const inp = $('#globalSearch');
    ui.q = inp ? inp.value.trim() : '';
    persistUI();
    if (view !== 'leads') setView('leads'); else renderView();
    const ls = $('#leadSearch'); if (ls) { ls.focus(); const v = ls.value; ls.value = ''; ls.value = v; }
  }
});

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if (callCtx) { closeCall(); return; }
    if (drawerId) closeDrawer();
  }
});

/* ---------- boot ---------- */
function init() {
  if (!LEADS.length) {
    const v = $('#view');
    if (v) v.innerHTML = '<div class="card empty"><div class="em-icon">' + ic('alert', 22) + '</div><b>Lead data did not load</b><p>Make sure <code>assets/leads-data.js</code> sits next to this page, then reload.</p></div>';
    const sub = $('#pageSub'); if (sub) sub.textContent = 'Data file missing';
    renderSidebar();
    return;
  }
  renderAll();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
