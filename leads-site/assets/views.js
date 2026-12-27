/* GarageKhata Field Leads — views: shell, dashboard, leads, call queue */

const VIEW_META = {
  dashboard: { title: 'Dashboard', sub: 'Sainamaina & Butwal garage outreach — overview' },
  leads: { title: 'Leads', sub: 'Every garage & workshop in the database' },
  queue: { title: 'Call Queue', sub: 'Follow-ups first, then untouched leads in priority order' },
  scripts: { title: 'Call Scripts & Templates', sub: 'English + नेपाली call flow, objection handling, WhatsApp messages' },
  activity: { title: 'Activity', sub: 'Every call and note you have logged (newest first)' },
  data: { title: 'Data & Sources', sub: 'Backup, restore, and where this database comes from' }
};

/* ---------- small shared renderers ---------- */
function statusPill(st) {
  const k = STATUS_LABEL[st] ? st : 'new';
  return '<span class="status-pill st-' + k + '"><span class="dot"></span>' + esc(STATUS_LABEL[k]) + '</span>';
}
function catBadge(c) { return '<span class="badge badge-' + esc(c) + '">' + esc(CAT_SHORT[c] || c) + '</span>'; }
function prioBadge(p) { return '<span class="badge badge-prio prio-' + esc(p) + '" title="Priority ' + esc(p) + '">' + esc(p) + '</span>'; }
function areaBadge(l) {
  return l.area === 'Nearby'
    ? '<span class="badge badge-area nearby">Nearby · ' + esc(l.nearby_area || 'Tilottama area') + '</span>'
    : '<span class="badge badge-area">' + esc(l.area) + '</span>';
}
function confBadge(l) {
  if (l.confidence === 'high') return '<span class="badge badge-verified">High confidence</span>';
  if (l.confidence === 'medium') return '<span class="badge badge-unverified">Medium confidence</span>';
  return '<span class="badge badge-flag">Low confidence</span>';
}
function ratingHtml(l) {
  if (l.rating == null) return '<span class="lc-rating none">No rating</span>';
  return '<span class="lc-rating">★ ' + esc(l.rating) + (l.reviews != null ? ' <span style="font-weight:600;opacity:.75">(' + esc(l.reviews) + ')</span>' : '') + '</span>';
}
function flagBadges(l, compact) {
  const flags = l.flags || [];
  if (!flags.length) return '';
  return flags.map(function (f) {
    if (f === 'duplicate_listing_merged' && compact) return '';
    return '<span class="badge badge-flag' + (f === 'duplicate_listing_merged' ? ' info' : '') + '" title="' + esc(FLAG_INFO[f] || f) + '">' + esc(FLAG_INFO[f] || f) + '</span>';
  }).join('');
}
function locLabel(key) {
  const p = String(key).split('|');
  if (p[0] === 'Nearby') return 'Nearby · ' + p[1];
  return p[0] + ' · ' + p[1];
}
function outcomeLabel(key) {
  const o = OUTCOMES.find(function (x) { return x.key === key; });
  return o ? o.label : (key || 'Call');
}
function activityItems() {
  const out = [];
  Object.keys(state.leads).forEach(function (id) {
    const l = LEAD_MAP.get(id); if (!l) return;
    const t = state.leads[id];
    (t.callLog || []).forEach(function (c) {
      out.push({ kind: 'call', id: c.id || (id + c.ts), leadId: id, name: l.name, ts: c.ts || '', outcome: c.outcome || '', status: c.status || 'new', text: c.note || '', followUp: c.followUp || '', phone: c.phone || '' });
    });
    (t.notes || []).forEach(function (n) {
      out.push({ kind: 'note', id: n.id || (id + n.ts), leadId: id, name: l.name, ts: n.ts || '', outcome: '', status: '', text: n.text || '', followUp: '' });
    });
  });
  out.sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); });
  return out;
}

/* ---------- shell ---------- */
function renderSidebar() {
  const el = $('#sidebar'); if (!el) return;
  const s = computeStats();
  const dueCount = s.overdue + s.dueToday;
  const qLen = getQueue().length;
  const nav = [
    { key: 'dashboard', icon: 'grid', label: 'Dashboard', badge: '' },
    { key: 'leads', icon: 'list', label: 'Leads', badge: String(LEADS.length) },
    { key: 'queue', icon: 'phone', label: 'Call Queue', badge: dueCount > 0 ? String(dueCount) : String(qLen), alert: dueCount > 0 },
    { key: 'scripts', icon: 'book', label: 'Call Scripts', badge: '' },
    { key: 'activity', icon: 'activity', label: 'Activity', badge: s.callsTotal ? String(s.callsTotal) : '' },
    { key: 'data', icon: 'database', label: 'Data & Sources', badge: '' }
  ];
  let last = '';
  Object.keys(state.leads).forEach(function (id) { const u = state.leads[id].updatedAt || ''; if (u > last) last = u; });

  el.innerHTML =
    '<div class="brand">' +
      '<div class="brand-mark">GK</div>' +
      '<div><div class="brand-name">GarageKhata</div><div class="brand-sub">Field Leads</div></div>' +
    '</div>' +
    '<div class="scope-pill">' + ic('pin', 16) +
      '<div><b>Butwal &amp; Sainamaina</b>Rupandehi, Nepal · ' + LEADS.length + ' leads</div>' +
    '</div>' +
    '<nav class="nav" aria-label="Sections">' +
      '<div class="nav-label">Workspace</div>' +
      nav.map(function (n) {
        return '<button class="nav-item' + (view === n.key ? ' active' : '') + '" data-nav="' + n.key + '"' + (view === n.key ? ' aria-current="page"' : '') + '>' +
          ic(n.icon, 17) + '<span>' + esc(n.label) + '</span>' +
          (n.badge ? '<span class="nav-count' + (n.alert ? ' alert' : '') + '">' + esc(n.badge) + '</span>' : '') + '</button>';
      }).join('') +
    '</nav>' +
    '<div class="sidebar-spacer"></div>' +
    '<div class="sidebar-foot">' +
      '<div class="side-actions">' +
        '<button class="side-btn" data-act="export-json" title="Download a full JSON backup of your tracking">' + ic('download', 14) + ' Backup</button>' +
        '<button class="side-btn" data-act="export-csv" title="Export all leads + tracking to CSV">' + ic('download', 14) + ' CSV</button>' +
      '</div>' +
      '<div class="meta-line"><b>Saved in this browser</b><br>' + (last ? 'Last change ' + esc(timeAgo(last)) : 'No changes yet') + ' · localStorage</div>' +
    '</div>';
}

function renderTopbar() {
  const m = VIEW_META[view] || VIEW_META.dashboard;
  const t = $('#pageTitle'), sub = $('#pageSub');
  if (t) t.textContent = m.title;
  if (sub) sub.textContent = m.sub;
  const gs = $('#globalSearch');
  if (gs && document.activeElement !== gs) gs.value = view === 'leads' ? ui.q : '';
  document.title = m.title + ' · GarageKhata Field Leads';
}

function renderView() {
  const root = $('#view'); if (!root) return;
  if (view === 'dashboard') root.innerHTML = viewDashboard();
  else if (view === 'leads') { root.innerHTML = viewLeads(); renderLeadResults(); }
  else if (view === 'queue') root.innerHTML = viewQueue();
  else if (view === 'scripts') root.innerHTML = viewScripts();
  else if (view === 'activity') root.innerHTML = viewActivity();
  else if (view === 'data') root.innerHTML = viewData();
  else root.innerHTML = viewDashboard();
}

function renderAll() {
  renderSidebar();
  renderTopbar();
  renderView();
}

function setView(v) {
  view = (VIEW_META[v] ? v : 'dashboard');
  if (v !== 'queue') queueLimit = 20;
  renderAll();
  const c = $('#view'); if (c) c.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

/* ---------- Dashboard ---------- */
function viewDashboard() {
  const s = computeStats();
  const sc = s.statusCounts;
  const today = todayISO();
  const h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const queue = getQueue();
  const acts = activityItems();
  const areas = s.byArea;
  const callable = Math.max(0, s.withPhone - s.dnc);
  const reached = LEADS.filter(function (l) { const t = track(l); return t.status !== 'new' && t.status !== 'no_answer'; }).length;
  const interestedPlus = sc.interested + sc.demo + sc.trial + sc.won;
  const demoTrial = sc.demo + sc.trial + sc.won;
  const activePipe = sc.interested + sc.demo + sc.trial;
  const untouched = s.untriedCallable;

  const hero =
    '<section class="hero">' +
      '<div class="hero-inner">' +
        '<div>' +
          '<h2>' + greet + ' — ready to put a few more garages on the map?</h2>' +
          '<p>' + esc(META.scope || 'Sainamaina & Butwal, Rupandehi') + '. ' + s.withPhone + ' leads have a phone number and <b style="color:#fff">' + untouched + '</b> callable garages haven’t been tried yet. Work the queue top-down — follow-ups first, then Priority A.</p>' +
          '<div class="hero-kpis">' +
            '<div class="hero-kpi"><b>' + s.overdue + '</b><span>Overdue</span></div>' +
            '<div class="hero-kpi"><b>' + s.dueToday + '</b><span>Due today</span></div>' +
            '<div class="hero-kpi"><b>' + s.upcoming + '</b><span>Upcoming</span></div>' +
            '<div class="hero-kpi"><b>' + s.callsToday + '</b><span>Calls today</span></div>' +
            '<div class="hero-kpi"><b>' + s.callsTotal + '</b><span>Calls logged</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="hero-actions">' +
          '<button class="btn btn-white btn-lg" data-act="start-queue">' + ic('phone', 16) + ' Start calling</button>' +
          '<button class="btn btn-ghost-white btn-lg" data-nav="leads">Browse leads ' + ic('arrowRight', 15) + '</button>' +
        '</div>' +
      '</div>' +
    '</section>';

  const stats =
    '<div class="grid stat-grid mt-16">' +
      '<div class="stat"><div class="stat-top"><div class="stat-icon blue">' + ic('database', 18) + '</div><div class="stat-label">Total leads</div></div>' +
        '<div class="stat-num">' + s.total + '</div><div class="stat-foot"><span>Butwal <b>' + (areas.Butwal || 0) + '</b> · Sainamaina <b>' + (areas.Sainamaina || 0) + '</b> · Nearby <b>' + (areas.Nearby || 0) + '</b></span></div></div>' +
      '<div class="stat"><div class="stat-top"><div class="stat-icon green">' + ic('phone', 18) + '</div><div class="stat-label">With phone</div></div>' +
        '<div class="stat-num">' + s.withPhone + ' <small>of ' + s.total + '</small></div><div class="stat-foot"><span><b>' + s.withMobile + '</b> mobile (WhatsApp) · <b>' + s.noPhone + '</b> no phone — visit in person</span></div></div>' +
      '<div class="stat"><div class="stat-top"><div class="stat-icon purple">' + ic('activity', 18) + '</div><div class="stat-label">Contacted</div></div>' +
        '<div class="stat-num">' + s.contacted + '</div><div class="stat-foot"><span><b>' + s.attempted + '</b> attempted · ' + pct(s.contacted, s.total) + '% of database</span></div></div>' +
      '<div class="stat"><div class="stat-top"><div class="stat-icon teal">' + ic('checkCircle', 18) + '</div><div class="stat-label">In pipeline</div></div>' +
        '<div class="stat-num">' + activePipe + '</div><div class="stat-foot"><span>Demo <b>' + sc.demo + '</b> · Trial <b>' + sc.trial + '</b> · Interested <b>' + sc.interested + '</b></span></div></div>' +
      '<div class="stat"><div class="stat-top"><div class="stat-icon amber">' + ic('check', 18) + '</div><div class="stat-label">Converted</div></div>' +
        '<div class="stat-num">' + s.won + '</div><div class="stat-foot"><span>Closed / not fit: <b>' + s.lost + '</b> · DNC: <b>' + s.dnc + '</b></span></div></div>' +
    '</div>';

  const funnelRows = [
    ['All leads', s.total, '#1f6feb'],
    ['Callable (has phone, not DNC)', callable, '#0ea5e9'],
    ['Attempted at least once', s.attempted, '#6366f1'],
    ['Reached (not new / no answer)', reached, '#7c3aed'],
    ['Interested or further', interestedPlus, '#0d9488'],
    ['Demo / trial / converted', demoTrial, '#16a34a'],
    ['Converted', s.won, '#15803d']
  ];
  const funnel =
    '<div class="card"><div class="card-head"><div><h3>Outreach funnel</h3><div class="sub">Progress of your calling — updates as you log outcomes</div></div></div>' +
    '<div class="card-pad"><div class="funnel">' +
      funnelRows.map(function (r) {
        return '<div class="funnel-row"><div class="lbl">' + esc(r[0]) + '</div><div class="bar"><i style="width:' + Math.max(r[1] ? 3 : 0, pct(r[1], s.total)) + '%;background:' + r[2] + '"></i></div><div class="val">' + r[1] + '</div></div>';
      }).join('') +
    '</div></div></div>';

  const maxCat = Math.max.apply(null, CAT_ORDER.map(function (c) { return s.byCat[c] || 0; }).concat([1]));
  const catBars =
    '<div class="card"><div class="card-head"><div><h3>Leads by workshop type</h3><div class="sub">Tap a type to filter the leads list</div></div></div>' +
    '<div class="card-pad"><div class="cat-bars">' +
      CAT_ORDER.filter(function (c) { return s.byCat[c]; }).map(function (c) {
        const n = s.byCat[c];
        return '<div class="cat-bar-row" data-act="goto-cat" data-cat="' + c + '" style="cursor:pointer" title="Show ' + esc(CAT_LABEL[c] || c) + ' leads">' +
          '<div class="lbl">' + esc(CAT_SHORT[c] || c) + '</div><div class="bar"><i style="width:' + Math.max(3, Math.round(n / maxCat * 100)) + '%;background:' + (CAT_COLORS[c] || '#64748b') + '"></i></div><div class="val">' + n + '</div></div>';
      }).join('') +
    '</div></div></div>';

  const qMini = queue.length
    ? '<div class="queue-mini" style="margin-top:8px">' + queue.slice(0, 6).map(function (l) {
        const t = track(l);
        const due = t.nextFollowUp && !TERMINAL.has(t.status) ? (t.nextFollowUp < today ? ' · overdue ' + fmtDate(t.nextFollowUp) : t.nextFollowUp === today ? ' · due today' : ' · ' + fmtDate(t.nextFollowUp)) : '';
        return '<div class="queue-mini-item">' +
          '<div class="avatar">' + esc(initials(l.name)) + '</div>' +
          '<div class="qm-main"><div class="qm-name">' + esc(l.name) + '</div>' +
          '<div class="qm-sub">' + esc(placeShort(l)) + ' · ' + esc(CAT_SHORT[l.category] || l.category) + ' · ' + esc(primaryPhone(l) ? primaryPhone(l).display : '') + esc(due) + '</div></div>' +
          '<div class="qm-actions">' + prioBadge(effPriority(l)) + '<button class="btn btn-sm btn-primary" data-act="call" data-id="' + l.id + '">' + ic('phone', 13) + ' Call</button></div>' +
        '</div>';
      }).join('') + '</div>'
    : '<div class="empty" style="padding:26px 20px"><div class="em-icon">' + ic('checkCircle', 22) + '</div><b>Queue is clear</b><p>No callable leads left — everything is converted, closed or marked do-not-call.</p></div>';

  const aMini = acts.length
    ? '<div class="activity-list" style="margin-top:8px">' + acts.slice(0, 6).map(activityMiniHtml).join('') + '</div>'
    : '<div class="empty" style="padding:26px 20px"><div class="em-icon">' + ic('activity', 22) + '</div><b>No activity yet</b><p>Calls and notes you log will show up here. Open a lead or hit “Start calling” to begin.</p></div>';

  return hero + stats +
    '<div class="grid two-col mt-16">' +
      '<div class="stack">' + funnel + catBars + '</div>' +
      '<div class="stack">' +
        '<div class="card"><div class="card-head"><div><h3>Up next in the call queue</h3><div class="sub">' + queue.length + ' callable lead' + (queue.length === 1 ? '' : 's') + ' waiting</div></div>' +
          '<div class="right"><button class="btn btn-sm btn-soft" data-nav="queue">Full queue ' + ic('arrowRight', 13) + '</button></div></div>' + qMini + '</div>' +
        '<div class="card"><div class="card-head"><div><h3>Recent activity</h3><div class="sub">Your latest calls &amp; notes</div></div>' +
          '<div class="right">' + (acts.length ? '<button class="btn btn-sm btn-soft" data-nav="activity">All activity ' + ic('arrowRight', 13) + '</button>' : '') + '</div></div>' + aMini + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="coverage-note mt-16">' + ic('info', 13) + ' <b>Data note:</b> ' + esc(META.generated ? 'Compiled ' + META.generated + ' from public sources.' : '') + ' Phone numbers, hours and ratings can change — confirm on the first call. ' + s.noPhone + ' leads have no phone number yet; mark them for a field visit or skip them. ' + pct(s.withPhone - s.dnc, s.withPhone) + '% of phone-holding leads are still callable.</div>';
}

function activityMiniHtml(a) {
  const head = a.kind === 'call' ? outcomeLabel(a.outcome) : 'Note added';
  return '<div class="activity-item">' +
    '<div class="act-icon ' + (a.kind === 'call' ? 'call' : 'note') + '">' + ic(a.kind === 'call' ? 'phone' : 'note', 15) + '</div>' +
    '<div class="act-main"><div class="act-title"><b>' + esc(a.name) + '</b> — ' + esc(head) + (a.kind === 'call' && a.status ? ' · ' + statusPill(a.status) : '') + '</div>' +
    (a.text ? '<div class="act-sub">' + esc(a.text.length > 120 ? a.text.slice(0, 120) + '…' : a.text) + '</div>' : '') +
    '</div><div class="act-time">' + esc(timeAgo(a.ts)) + '</div></div>';
}

/* ---------- Leads ---------- */
function selectHtml(key, label, pairs) {
  return '<select class="select" data-ui="' + key + '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' +
    pairs.map(function (p) {
      return '<option value="' + esc(p[0]) + '"' + (String(ui[key]) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>';
    }).join('') + '</select>';
}

function viewLeads() {
  const s = computeStats();
  const prioCount = { A: 0, B: 0, C: 0 };
  const srcCount = {};
  const locCount = {};
  LEADS.forEach(function (l) {
    prioCount[effPriority(l)]++;
    sourceKeys(l).forEach(function (k) { srcCount[k] = (srcCount[k] || 0) + 1; });
    const lk = locKey(l); locCount[lk] = (locCount[lk] || 0) + 1;
  });
  const areaChips = [['All', 'All areas', LEADS.length], ['Butwal', 'Butwal', s.byArea.Butwal || 0], ['Sainamaina', 'Sainamaina', s.byArea.Sainamaina || 0], ['Nearby', 'Nearby bonus', s.byArea.Nearby || 0]]
    .map(function (a) {
      return '<button class="chip' + (ui.area === a[0] ? ' active' : '') + '" data-act="set-area" data-area="' + a[0] + '">' + esc(a[1]) + ' <span class="n">' + a[2] + '</span></button>';
    }).join('');

  const locKeys = Object.keys(locCount).sort(function (a, b) {
    const na = a.indexOf('Nearby|') === 0 ? 1 : 0, nb = b.indexOf('Nearby|') === 0 ? 1 : 0;
    if (na !== nb) return na - nb;
    return a.localeCompare(b);
  });
  const catPairs = [['All', 'All types']].concat(CAT_ORDER.filter(function (c) { return s.byCat[c]; }).map(function (c) { return [c, (CAT_SHORT[c] || c) + ' (' + s.byCat[c] + ')']; }));
  const stPairs = [['All', 'Any status']].concat(STATUSES.map(function (x) { return [x.key, x.label + ' (' + (s.statusCounts[x.key] || 0) + ')']; }));
  const prioPairs = [['All', 'Any priority'], ['A', 'A — hot (' + prioCount.A + ')'], ['B', 'B — warm (' + prioCount.B + ')'], ['C', 'C — cooler (' + prioCount.C + ')']];
  const confPairs = [['All', 'Any confidence'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
  const phonePairs = [['any', 'Any phone'], ['has', 'Has a phone'], ['mobile', 'Has mobile (WhatsApp)'], ['none', 'No phone (visit)']];
  const srcPairs = [['All', 'Any source']].concat(['Google Maps', 'NADA', 'AutoYas', 'A Biking World', 'Web / other'].filter(function (k) { return srcCount[k]; }).map(function (k) { return [k, k + ' (' + srcCount[k] + ')']; }));
  const ratingPairs = [['any', 'Any rating'], ['4.5', '4.5+ stars'], ['4', '4.0+ stars'], ['3.5', '3.5+ stars'], ['3', '3.0+ stars'], ['none', 'No rating yet']];
  const locPairs = [['All', 'All wards / areas']].concat(locKeys.map(function (k) { return [k, locLabel(k) + ' (' + locCount[k] + ')']; }));
  const duePairs = [['any', 'Any follow-up'], ['overdue', 'Overdue'], ['today', 'Due today'], ['week', 'Due in next 7 days'], ['has', 'Has a follow-up date'], ['none', 'No follow-up date']];
  const sortPairs = [['smart', 'Sort: Smart (priority, then reviews)'], ['rating', 'Sort: Rating (high → low)'], ['reviews', 'Sort: Most reviews'], ['name', 'Sort: Name (A → Z)'], ['updated', 'Sort: Recently updated'], ['followup', 'Sort: Next follow-up date']];

  return '' +
    '<div class="toolbar">' +
      '<div class="toolbar-row">' +
        '<div class="search-box">' + ic('search', 16) +
          '<input id="leadSearch" type="search" placeholder="Search name, phone, area, ward, address, notes…" value="' + esc(ui.q) + '" autocomplete="off" aria-label="Search leads">' +
          '<button class="search-clear" data-act="clear-q" aria-label="Clear search"' + (ui.q ? '' : ' hidden') + '>' + ic('x', 12) + '</button>' +
        '</div>' +
        '<div class="seg" role="group" aria-label="Layout">' +
          '<button data-act="set-layout" data-view="cards" class="' + (ui.view === 'cards' ? 'active' : '') + '">' + ic('grid', 14) + ' Cards</button>' +
          '<button data-act="set-layout" data-view="table" class="' + (ui.view === 'table' ? 'active' : '') + '">' + ic('list', 14) + ' Table</button>' +
        '</div>' +
      '</div>' +
      '<div class="toolbar-row">' +
        '<div class="chips">' + areaChips + '</div>' +
        '<span class="spacer"></span>' +
        selectHtml('sort', 'Sort leads', sortPairs) +
      '</div>' +
      '<div class="toolbar-row">' +
        selectHtml('cat', 'Workshop type', catPairs) +
        selectHtml('status', 'Status', stPairs) +
        selectHtml('priority', 'Priority', prioPairs) +
        selectHtml('phone', 'Phone filter', phonePairs) +
        selectHtml('loc', 'Ward or area', locPairs) +
        selectHtml('due', 'Follow-up', duePairs) +
        selectHtml('confidence', 'Confidence', confPairs) +
        selectHtml('rating', 'Rating', ratingPairs) +
        selectHtml('source', 'Source', srcPairs) +
      '</div>' +
    '</div>' +
    '<div id="leadResults"></div>';
}

function leadCardHtml(l) {
  const t = track(l); const ph = primaryPhone(l); const mob = firstMobile(l);
  const ds = dueState(t);
  const closed = TERMINAL.has(t.status);
  const lastNote = (t.notes || []).length ? t.notes[t.notes.length - 1] : null;
  const alt = altNames(l)[0];
  return '<article class="lead-card' + (t.attempts > 0 ? ' is-called' : '') + ((t.status === 'lost' || t.status === 'invalid') ? ' is-lost' : '') + '" data-open="' + esc(l.id) + '">' +
    '<div class="lc-top">' +
      '<div class="lc-title">' +
        '<div class="lc-name">' + esc(l.name) + '</div>' +
        '<div class="lc-sub">' + areaBadge(l) + '<span>' + esc(placeShort(l)) + '</span>' + (l.locality ? '<span>· ' + esc(l.locality) + '</span>' : '') + (alt ? '<span title="Also listed as">· ' + esc(alt) + '</span>' : '') + '</div>' +
      '</div>' +
      '<div class="lc-badges" style="flex-direction:column;align-items:flex-end;flex-wrap:nowrap">' + prioBadge(effPriority(l)) + ratingHtml(l) + '</div>' +
    '</div>' +
    '<div class="lc-badges">' + catBadge(l.category) + flagBadges(l, true) + '</div>' +
    (ph
      ? '<div class="lc-phone">' + ic('phone', 14) + '<span>' + esc(ph.display) + '</span>' +
          (ph.verified ? '<span class="badge badge-verified">verified</span>' : '<span class="badge badge-unverified">unverified</span>') +
          '<span class="ph-kind">' + esc(ph.kind === 'mobile' ? 'Mobile' : 'Landline') + '</span></div>'
      : '<div class="lc-phone none">' + ic('pin', 14) + 'No phone found — visit in person</div>') +
    '<div class="lc-info">' +
      '<div class="li">' + ic('pin', 13) + '<span>' + esc(l.address || (placeText(l) + ', Rupandehi')) + '</span></div>' +
      (l.hours ? '<div class="li">' + ic('clock', 13) + '<span>' + esc(l.hours) + '</span></div>' : '') +
      (l.contact_person ? '<div class="li">' + ic('user', 13) + '<span>' + esc(l.contact_person) + '</span></div>' : '') +
    '</div>' +
    (lastNote ? '<div class="lc-notes-preview">' + ic('note', 12) + ' ' + esc(lastNote.text) + '</div>' : '') +
    '<div class="lc-foot">' +
      statusPill(t.status) +
      (ds === 'overdue' ? '<span class="followup-flag overdue">' + ic('calendar', 12) + ' Overdue ' + esc(fmtDate(t.nextFollowUp)) + '</span>'
        : ds === 'today' ? '<span class="followup-flag today">' + ic('calendar', 12) + ' Call today</span>'
        : (t.nextFollowUp && !closed ? '<span class="followup-flag">' + ic('calendar', 12) + ' ' + esc(fmtDate(t.nextFollowUp)) + '</span>' : '')) +
      (t.doNotCall ? '<span class="badge badge-flag">DNC</span>' : '') +
      (t.attempts ? '<span class="tiny muted">' + t.attempts + ' call' + (t.attempts > 1 ? 's' : '') + '</span>' : '') +
      '<span class="spacer"></span>' +
      (ph ? '<button class="btn btn-sm btn-primary" data-act="call" data-id="' + esc(l.id) + '">' + ic('phone', 13) + ' Call</button>' : '') +
      (mob ? '<a class="btn btn-sm btn-green-soft" href="https://wa.me/' + esc(mob.wa) + '" target="_blank" rel="noopener" title="WhatsApp ' + esc(mob.display) + '">' + ic('chat', 13) + ' WA</a>' : '') +
      '<button class="btn btn-sm btn-outline" data-act="open" data-id="' + esc(l.id) + '">Details</button>' +
    '</div>' +
  '</article>';
}

function leadsTable(list) {
  const rows = list.map(function (l) {
    const t = track(l); const ph = primaryPhone(l);
    return '<tr data-open="' + esc(l.id) + '">' +
      '<td><div class="lt-name">' + esc(l.name) + '</div>' + (altNames(l)[0] ? '<div class="lt-sub">' + esc(altNames(l)[0]) + '</div>' : '') + '</td>' +
      '<td><span class="badge badge-area' + (l.area === 'Nearby' ? ' nearby' : '') + '">' + esc(l.area === 'Nearby' ? 'Nearby' : l.area) + '</span><div class="lt-sub">' + esc(placeShort(l)) + (l.locality ? ' · ' + esc(l.locality) : '') + '</div></td>' +
      '<td>' + catBadge(l.category) + '</td>' +
      '<td>' + (ph ? '<div class="lt-phone">' + esc(ph.display) + '</div><div class="lt-sub">' + esc(ph.kind === 'mobile' ? 'Mobile' : 'Landline') + (ph.verified ? ' · verified' : ' · unverified') + '</div>' : '<span class="muted small">No phone</span>') + '</td>' +
      '<td>' + (l.rating != null ? '★ ' + esc(l.rating) + ' <span class="muted tiny">(' + esc(l.reviews == null ? 0 : l.reviews) + ')</span>' : '<span class="muted small">—</span>') + '</td>' +
      '<td>' + prioBadge(effPriority(l)) + '</td>' +
      '<td>' + statusPill(t.status) + (t.nextFollowUp && !TERMINAL.has(t.status) ? '<div class="lt-sub">' + esc(fmtDate(t.nextFollowUp)) + '</div>' : '') + '</td>' +
      '<td><div class="lt-actions">' +
        (ph ? '<button class="btn btn-sm btn-primary btn-icon" data-act="call" data-id="' + esc(l.id) + '" title="Open call mode" aria-label="Call ' + esc(l.name) + '">' + ic('phone', 14) + '</button>' : '') +
        '<button class="btn btn-sm btn-outline btn-icon" data-act="open" data-id="' + esc(l.id) + '" title="Open details" aria-label="Open ' + esc(l.name) + '">' + ic('arrowRight', 14) + '</button>' +
      '</div></td>' +
    '</tr>';
  }).join('');
  return '<div class="table-wrap"><table class="lead-table"><thead><tr><th>Garage / workshop</th><th>Area · ward</th><th>Type</th><th>Phone</th><th>Rating</th><th>Prio</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
}

function renderLeadResults() {
  const box = $('#leadResults'); if (!box) return;
  const list = filteredLeads();
  const af = activeFilterCount();
  const head = '<div class="result-line" style="margin-top:14px">' +
    '<span>Showing <b>' + list.length + '</b> of ' + LEADS.length + ' leads</span>' +
    (af ? '<span class="filter-note">' + ic('filter', 12) + ' ' + af + ' filter' + (af > 1 ? 's' : '') + ' active</span><button class="clear-link" data-act="clear-filters">Clear filters</button>' : '') +
    '<span class="spacer"></span>' +
    '<button class="btn btn-sm btn-outline" data-act="export-filtered"' + (list.length ? '' : ' disabled') + '>' + ic('download', 13) + ' Export these ' + list.length + ' (CSV)</button>' +
  '</div>';
  if (!list.length) {
    box.innerHTML = head +
      '<div class="card empty mt-16"><div class="em-icon">' + ic('search', 22) + '</div><b>No leads match these filters</b>' +
      '<p>Try clearing a filter or searching for a different garage name, phone number, ward or area.</p>' +
      '<button class="btn btn-soft" data-act="clear-filters">' + ic('refresh', 14) + ' Clear all filters</button></div>';
    return;
  }
  box.innerHTML = head + (ui.view === 'table' ? leadsTable(list) : '<div class="lead-grid">' + list.map(leadCardHtml).join('') + '</div>');
}

/* ---------- Call queue ---------- */
function queueItemHtml(l, today) {
  const t = track(l); const ph = primaryPhone(l); const mob = firstMobile(l);
  const ds = dueState(t);
  const dueTxt = t.nextFollowUp
    ? (ds === 'overdue' ? 'Overdue: ' + fmtDate(t.nextFollowUp) : ds === 'today' ? 'Due today' : fmtDate(t.nextFollowUp))
    : (t.attempts ? t.attempts + ' attempt' + (t.attempts > 1 ? 's' : '') : 'Not called yet');
  return '<div class="queue-mini-item">' +
    '<div class="avatar">' + esc(initials(l.name)) + '</div>' +
    '<div class="qm-main">' +
      '<div class="qm-name">' + esc(l.name) + ' ' + prioBadge(effPriority(l)) + '</div>' +
      '<div class="qm-sub">' + esc(placeShort(l)) + ' · ' + esc(CAT_SHORT[l.category] || l.category) + ' · ' + esc(ph ? ph.display : 'No phone') + ' · ' + esc(dueTxt) + (t.doNotCall ? ' · DNC' : '') + '</div>' +
      '<div class="row" style="gap:6px;margin-top:5px">' + statusPill(t.status) + (l.rating != null ? '<span class="tiny muted">★ ' + esc(l.rating) + ' (' + esc(l.reviews == null ? 0 : l.reviews) + ')</span>' : '') + '</div>' +
    '</div>' +
    '<div class="qm-actions">' +
      '<button class="btn btn-sm btn-primary" data-act="call" data-id="' + esc(l.id) + '">' + ic('phone', 13) + ' Call</button>' +
      '<button class="btn btn-sm btn-outline" data-act="open" data-id="' + esc(l.id) + '">Details</button>' +
    '</div>' +
  '</div>';
}

function viewQueue() {
  const s = computeStats();
  const today = todayISO();
  const q = getQueue();
  const groups = QUEUE_GROUPS.map(function () { return []; });
  q.forEach(function (l) { groups[queueGroup(l, today)].push(l); });

  let header =
    '<div class="card card-pad">' +
      '<div class="row-between">' +
        '<div>' +
          '<div class="row" style="gap:8px">' +
            '<span class="badge badge-flag">Overdue ' + s.overdue + '</span>' +
            '<span class="badge badge-verified">Due today ' + s.dueToday + '</span>' +
            '<span class="badge badge-area">Upcoming ' + s.upcoming + '</span>' +
            '<span class="badge badge-area">In queue ' + q.length + '</span>' +
          '</div>' +
          '<p class="muted small" style="margin:9px 0 0">Calls are ordered: <b>overdue → due today → upcoming → in conversation → untouched</b>. Within each group, Priority A comes first, then the best-rated workshops. Logging an outcome moves the lead automatically.</p>' +
        '</div>' +
        '<div class="row">' +
          '<button class="btn btn-outline" data-act="export-queue">' + ic('download', 15) + ' Export queue CSV</button>' +
          '<button class="btn btn-primary" data-act="start-queue"' + (q.length ? '' : ' disabled') + '>' + ic('phone', 15) + ' Start calling</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  if (!q.length) {
    return header + '<div class="card empty mt-16"><div class="em-icon">' + ic('checkCircle', 22) + '</div><b>Queue is clear</b><p>Every callable lead is converted, closed, or marked do-not-call. Check the Leads tab for no-phone workshops you could visit in person.</p><button class="btn btn-soft" data-nav="leads">' + ic('list', 14) + ' Open leads</button></div>';
  }

  let remaining = queueLimit, shown = 0, html = header;
  groups.forEach(function (items, gi) {
    if (!items.length) return;
    const take = Math.max(0, Math.min(items.length, remaining));
    if (take > 0) {
      remaining -= take; shown += take;
      html += '<div class="section-title"><h2>' + esc(QUEUE_GROUPS[gi].label) + ' <span class="muted" style="font-weight:600">(' + items.length + ')</span></h2><p>' + esc(QUEUE_GROUPS[gi].desc) + '</p></div>' +
        '<div class="card" style="overflow:hidden">' + items.slice(0, take).map(function (l) { return queueItemHtml(l, today); }).join('') + '</div>';
    }
  });
  if (shown < q.length) {
    html += '<div class="row" style="justify-content:center;margin-top:18px"><button class="btn btn-outline" data-act="queue-more">Show ' + Math.min(25, q.length - shown) + ' more of ' + q.length + '</button></div>';
  }
  return html;
}
