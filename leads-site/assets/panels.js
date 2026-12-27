/* GarageKhata Field Leads — scripts, activity & data views */

let scriptLang = 'en';

function extUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  return /^https?:\/\//i.test(u) ? u : 'https://' + u.replace(/^\/+/, '');
}

/* ---------- Call scripts & templates ---------- */
function viewScripts() {
  const blocks = SCRIPTS[scriptLang] || SCRIPTS.en;
  const isNe = scriptLang === 'ne';

  const tabs = '<div class="script-tabs">' +
    '<button class="script-tab' + (!isNe ? ' active' : '') + '" data-act="script-lang" data-lang="en">' + ic('globe', 15) + ' English call flow</button>' +
    '<button class="script-tab' + (isNe ? ' active' : '') + '" data-act="script-lang" data-lang="ne">' + ic('globe', 15) + ' नेपाली कल फ्लो</button>' +
    '<span class="spacer"></span>' +
    '<button class="script-tab" data-nav="queue">' + ic('phone', 15) + ' Go to call queue</button>' +
  '</div>';

  const flow = '<div class="script-card">' +
    '<div class="sc-head"><div><h3>' + (isNe ? 'फोन स्क्रिप्ट — नेपाली' : 'Phone script — English') + '</h3>' +
      '<p>' + (isNe ? 'उहाँको ग्यारेजको नाम [व्यवसायको नाम] र तपाईंको नाम [तपाईंको नाम] राख्नुहोस्। कागज पढेजस्तो नगरी स्वाभाविक रूपमा बोल्नुहोस्।' : 'Use the workshop’s name for [business name] and your own name for [your name]. Keep it conversational — don’t read it like a notice.') + '</p></div>' +
      '<div class="right"><button class="btn btn-sm btn-soft" data-act="copy-all-script">' + ic('copy', 13) + ' Copy full flow</button></div></div>' +
    '<div class="sc-body">' +
      blocks.map(function (b, i) {
        const cls = 'script-block' + (isNe ? ' ne' : '') + (b.cls === 'warn' ? ' warn' : '');
        return '<div class="' + cls + '"><div class="sb-label">' + (i + 1) + '. ' + esc(b.k) +
          '<span style="margin-left:auto"><button class="btn btn-sm btn-ghost" data-act="copy-script" data-i="' + i + '" title="Copy this part">' + ic('copy', 12) + ' Copy</button></span></div>' +
          '<div class="sb-text">' + esc(b.t) + '</div></div>';
      }).join('') +
    '</div></div>';

  const templates = '<div class="script-card mt-16">' +
    '<div class="sc-head"><div><h3>WhatsApp templates</h3><p>Replace [your name], [name], [date] and [time]. Send from your own WhatsApp. GarageKhata onboarding support: <a href="https://wa.me/9779742906882" target="_blank" rel="noopener">wa.me/9779742906882</a>.</p></div></div>' +
    '<div class="sc-body"><div class="tmpl-grid">' +
      SCRIPTS.templates.map(function (tp, i) {
        return '<div class="tmpl"><div class="t-head">' + esc(tp.title) +
          '<button class="btn btn-sm btn-soft" data-act="copy-template" data-i="' + i + '">' + ic('copy', 12) + ' Copy</button></div>' +
          '<div class="t-text">' + esc(tp.text) + '</div></div>';
      }).join('') +
    '</div></div></div>';

  const objections = '<div class="script-card mt-16">' +
    '<div class="sc-head"><div><h3>Objection handling</h3><p>What owners actually say — and a calm reply that stays inside the documented facts.</p></div></div>' +
    '<div class="sc-body"><div class="obj-list">' +
      SCRIPTS.objections.map(function (o) {
        return '<div class="obj-item"><div class="obj-q"><span class="q">Q</span><span>' + esc(o.q) + '</span></div><div class="obj-a">' + esc(o.a) + '</div></div>';
      }).join('') +
    '</div></div></div>';

  const cols = '<div class="script-cols mt-16">' +
    '<div class="card card-pad"><div class="check-cols">' +
      '<div class="check-box do"><h5>' + ic('check', 13) + ' Do</h5><ul>' + SCRIPTS.dos.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="check-box dont"><h5>' + ic('x', 13) + ' Don’t</h5><ul>' + SCRIPTS.donts.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
    '</div></div>' +
    '<div class="card card-pad"><div class="card-head" style="padding:0 0 10px"><div><h3>GarageKhata facts you can quote</h3><div class="sub">From the product docs — don’t add features or prices beyond this</div></div></div>' +
      '<ul class="data-list">' + SCRIPTS.facts.map(function (x) { return '<li>' + ic('checkCircle', 15) + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="coverage-note mt-12">' + ic('info', 13) + ' <b>Pricing:</b> GarageKhata has no public price list. Never invent a price or plan — offer the <b>15-day free trial</b> and let the GarageKhata team confirm pricing. Support / onboarding: <a href="https://wa.me/9779742906882" target="_blank" rel="noopener">+977 9742906882</a>.</div>' +
    '</div>' +
  '</div>';

  return tabs + flow + templates + objections + cols;
}

/* ---------- Activity log ---------- */
function activityRowHtml(a) {
  const call = a.kind === 'call';
  const chips = call
    ? '<span class="badge badge-area">' + esc(outcomeLabel(a.outcome)) + '</span>' + (a.status ? statusPill(a.status) : '')
    : '<span class="badge badge-flag info">Note</span>';
  const meta = [fmtDateTime(a.ts)];
  if (call && a.followUp) meta.push('Next follow-up: ' + fmtDate(a.followUp));
  if (call && a.phone) meta.push('Number: ' + a.phone);
  return '<div class="act-row">' +
    '<div class="act-icon ' + (call ? 'call' : 'note') + '">' + ic(call ? 'phone' : 'note', 15) + '</div>' +
    '<div class="act-main">' +
      '<div class="row" style="gap:7px">' +
        '<button class="act-lead" data-open="' + esc(a.leadId) + '" style="border:0;background:none;padding:0;cursor:pointer;text-align:left" title="Open lead">' + esc(a.name) + '</button>' + chips +
      '</div>' +
      (a.text ? '<div class="act-quote">' + esc(a.text) + '</div>' : '') +
      '<div class="act-meta">' + meta.map(esc).join(' · ') + '</div>' +
    '</div>' +
    '<div class="act-time" title="' + esc(fmtDateTime(a.ts)) + '">' + esc(timeAgo(a.ts)) + '</div>' +
  '</div>';
}

function viewActivity() {
  const all = activityItems();
  const today = todayISO();
  const calls = all.filter(function (a) { return a.kind === 'call'; });
  const notes = all.filter(function (a) { return a.kind === 'note'; });
  const todayItems = all.filter(function (a) { return String(a.ts || '').slice(0, 10) === today; });
  const f = ui.actFilter || 'all';
  const list = f === 'calls' ? calls : f === 'notes' ? notes : f === 'today' ? todayItems : all;

  const chips = [
    ['all', 'Everything', all.length],
    ['calls', 'Calls', calls.length],
    ['notes', 'Notes', notes.length],
    ['today', 'Today', todayItems.length]
  ].map(function (c) {
    return '<button class="chip' + (f === c[0] ? ' active' : '') + '" data-act="set-act-filter" data-f="' + c[0] + '">' + esc(c[1]) + ' <span class="n">' + c[2] + '</span></button>';
  }).join('');

  const head = '<div class="card card-pad">' +
    '<div class="row-between">' +
      '<div class="chips">' + chips + '</div>' +
      '<div class="row"><span class="tiny muted">' + all.length + ' item' + (all.length === 1 ? '' : 's') + ' stored in this browser</span>' +
      (all.length ? '<button class="btn btn-sm btn-outline" data-act="export-csv">' + ic('download', 13) + ' Export CSV</button>' : '') + '</div>' +
    '</div>' +
  '</div>';

  if (!list.length) {
    const emptyMsg = all.length
      ? 'Nothing matches this filter yet. Switch to “Everything” to see all activity.'
      : 'Log a call or add a note on any lead and it will show up here, newest first.';
    return head + '<div class="card empty mt-16"><div class="em-icon">' + ic('activity', 22) + '</div><b>' + (all.length ? 'No activity in this filter' : 'No activity yet') + '</b><p>' + esc(emptyMsg) + '</p>' +
      (all.length ? '' : '<button class="btn btn-soft" data-act="start-queue">' + ic('phone', 14) + ' Start calling the queue</button>') + '</div>';
  }

  const shown = list.slice(0, actLimit);
  return head +
    '<div class="act-table-wrap mt-16">' + shown.map(activityRowHtml).join('') + '</div>' +
    (list.length > shown.length
      ? '<div class="row" style="justify-content:center;margin-top:18px"><button class="btn btn-outline" data-act="act-more">Show ' + Math.min(60, list.length - shown.length) + ' more of ' + list.length + '</button></div>'
      : '') +
    '<div class="coverage-note mt-16">' + ic('info', 13) + ' Activity is stored only in this browser. Download a JSON backup from <button class="clear-link" data-nav="data">Data &amp; Sources</button> before clearing browser data or switching devices.</div>';
}

/* ---------- Data & Sources ---------- */
function viewData() {
  const s = computeStats();
  const noPhone = LEADS.filter(function (l) { return !l.phones.length; }).length;
  const unverifiedLeads = LEADS.filter(function (l) { return l.phones.some(function (p) { return !p.verified; }); }).length;
  const wardUnconfirmed = LEADS.filter(function (l) { return /not confirmed/i.test(l.ward_label || ''); }).length;
  const lowConf = LEADS.filter(function (l) { return l.confidence === 'low'; }).length;
  const srcCount = {}; const srcUrl = {};
  LEADS.forEach(function (l) {
    const seen = {};
    (l.sources || []).forEach(function (x) {
      const k = sourceKeyOf(x.name || '');
      if (!srcUrl[k] && x.url) srcUrl[k] = x.url;
      if (!seen[k]) { seen[k] = true; srcCount[k] = (srcCount[k] || 0) + 1; }
    });
  });
  const mergedNames = LEADS.filter(function (l) { return (l.flags || []).indexOf('duplicate_listing_merged') !== -1 || (l.alt_names || []).length; }).length;

  const backup = '<div class="card">' +
    '<div class="card-head"><div><h3>' + ic('download', 15) + ' Backup &amp; restore</h3><div class="sub">Your tracking lives only in this browser — export it regularly</div></div></div>' +
    '<div class="card-pad">' +
      '<p class="mini-note" style="margin-top:0">Statuses, notes, call logs, follow-ups, owners, priority overrides and do-not-call flags are saved in <code>localStorage</code> on this device. Nothing is uploaded to a server. Clearing browser data or switching browser/device loses them unless you have a backup.</p>' +
      '<div class="backup-row mt-12">' +
        '<button class="btn btn-primary" data-act="export-json">' + ic('download', 15) + ' Download JSON backup</button>' +
        '<button class="btn btn-outline" data-act="export-csv">' + ic('download', 15) + ' Export all leads + tracking (CSV)</button>' +
      '</div>' +
      '<div class="import-box">' +
        '<div class="row-between"><b style="font-size:13px">Restore or merge a file</b>' +
          '<select class="select" id="importMode" aria-label="Import mode">' +
            '<option value="merge">Merge with my tracking (safe)</option>' +
            '<option value="replace">Replace all tracking with backup (JSON only)</option>' +
          '</select>' +
        '</div>' +
        '<input type="file" id="importFile" accept=".json,.csv,application/json,text/csv" aria-label="Choose backup or CSV file">' +
        '<div class="mini-note"><b>JSON backup</b> restores everything (status, notes, call log, follow-ups, owners, priority overrides, DNC). <b>CSV</b> merges the tracking columns from a CSV exported here: status, assigned, next_follow_up, attempts, do_not_call and latest_note. In merge mode the newest record wins and notes/call logs are combined.</div>' +
        (importResult ? '<div class="import-result' + (importResult.ok ? '' : ' err') + '">' + esc(importResult.msg) + '</div>' : '') +
      '</div>' +
    '</div>' +
  '</div>';

  const danger = '<div class="card card-pad danger-zone">' +
    '<h4 style="margin:0 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.07em;font-weight:800">Danger zone</h4>' +
    '<p class="mini-note" style="margin:0 0 10px">Clear every status, note, call log and follow-up saved in this browser. The built-in lead database is untouched. Download a JSON backup first — this cannot be undone.</p>' +
    '<button class="btn btn-red-soft btn-sm" data-act="reset-tracking">' + ic('trash', 14) + ' Reset all tracking data</button>' +
  '</div>';

  const how = '<div class="card">' +
    '<div class="card-head"><div><h3>How to work this list</h3><div class="sub">Three habits that keep the pipeline honest</div></div></div>' +
    '<div class="card-pad"><div class="how-steps">' +
      '<div class="how-step"><div class="num">1</div><div><b>Work the queue top-down</b><span>Overdue follow-ups come first, then due today, then untouched Priority A workshops. Call mode puts the number, opener and outcome buttons in one place.</span></div></div>' +
      '<div class="how-step"><div class="num">2</div><div><b>Log every outcome</b><span>Even “no answer” moves the lead and sets the next follow-up date. Add a quick note so the next call starts with context.</span></div></div>' +
      '<div class="how-step"><div class="num">3</div><div><b>Back up after each session</b><span>Download the JSON backup from this page. To move to another computer or phone, open this site there and import the JSON.</span></div></div>' +
    '</div></div>' +
  '</div>';

  const srcRows = [
    ['Google Maps', 'Public business listings found around Butwal and Sainamaina (plus a nearby Tilottama/Manigram ring). Used for name, category, address, listed phone, rating snapshot and map link.'],
    ['NADA', 'Public member directory of authorized dealers and service centres — used for authorized brand workshops and their listed numbers.'],
    ['AutoYas', 'Nepali automotive directory used for extra workshop phone numbers and addresses. Directory-only numbers are marked <b>unverified</b>.'],
    ['A Biking World', 'Motorcycle workshop directory used for extra bike-workshop numbers. Directory-only numbers are marked <b>unverified</b>.'],
    ['Web / other', 'Official brand service-centre locators, business websites, Facebook pages and public PDFs — used for branches, phones, hours and to confirm details.']
  ];
  const srcList = srcRows.map(function (r) {
    const n = srcCount[r[0]] || 0;
    return '<li>' + ic('database', 15) + '<span><b>' + esc(r[0]) + '</b> <span class="source-tag">' + n + ' lead' + (n === 1 ? '' : 's') + '</span><br>' + r[1] +
      (srcUrl[r[0]] ? ' <a href="' + esc(extUrl(srcUrl[r[0]])) + '" target="_blank" rel="noopener">Example listing ' + ic('external', 11) + '</a>' : '') + '</span></li>';
  }).join('');

  const sources = '<div class="card">' +
    '<div class="card-head"><div><h3>' + ic('globe', 15) + ' Where the data comes from</h3><div class="sub">Compiled ' + esc(META.generated || '2026-12-27') + ' from public sources — every lead links back to its origin</div></div></div>' +
    '<div class="card-pad">' +
      '<ul class="data-list">' +
        '<li>' + ic('pin', 15) + '<span><b>Scope:</b> ' + esc(META.scope || 'Sainamaina & Butwal, Rupandehi, Nepal') + ' — <b>' + s.total + '</b> leads: Butwal <b>' + (s.byArea.Butwal || 0) + '</b>, Sainamaina <b>' + (s.byArea.Sainamaina || 0) + '</b>, nearby bonus <b>' + (s.byArea.Nearby || 0) + '</b>.</span></li>' +
        srcList +
        '<li>' + ic('info', 15) + '<span>Duplicate listings (for example a Nepali name and an English name for the same workshop) were merged into a single lead; alternatives appear under “Also listed as” and the merged count is <b>' + mergedNames + '</b>. EV charging points, tractor dealers, car-parts wholesalers, driving schools and places clearly outside the area were excluded. Each lead’s <b>Sources &amp; provenance</b> section links to the original listing or page.</span></li>' +
      '</ul>' +
    '</div>' +
  '</div>';

  const caveats = '<div class="card">' +
    '<div class="card-head"><div><h3>' + ic('alert', 15) + ' Coverage &amp; caveats</h3><div class="sub">Read this before you rely on a number</div></div></div>' +
    '<div class="card-pad"><ul class="data-list">' +
      '<li>' + ic('phone', 15) + '<span><b>' + s.withPhone + ' of ' + s.total + '</b> leads have at least one phone number (' + s.withMobile + ' with a mobile number for WhatsApp). <b>' + noPhone + '</b> have no public phone and are flagged “No phone found — visit in person”.</span></li>' +
      '<li>' + ic('checkCircle', 15) + '<span><b>Verification:</b> phone numbers sourced from Google Maps or official brand pages are marked <b>verified</b>. Numbers from directories such as AutoYas / A Biking World are marked <b>unverified</b> (' + unverifiedLeads + ' leads carry at least one) — confirm the workshop name when they pick up.</span></li>' +
      '<li>' + ic('pin', 15) + '<span><b>Wards:</b> ward numbers come from reverse-geocoding the map pin and OSM boundaries. <b>' + wardUnconfirmed + '</b> leads show “Ward not confirmed” because the address or pin is too vague. Treat wards as approximate.</span></li>' +
      '<li>' + ic('clock', 15) + '<span><b>Hours &amp; ratings</b> are a snapshot from ' + esc(META.generated || 'compile date') + ' and may change. “Hours not confirmed” means no reliable hours were published — ask on the call. ‘Low confidence’ leads (' + lowConf + ') need a double-check before you pitch.</span></li>' +
      '<li>' + ic('map', 15) + '<span><b>Nearby bonus:</b> ' + (s.byArea.Nearby || 0) + ' leads sit in Tilottama, Manigram, Devdaha and other places within about 3.5 km of the Butwal search area. They are outside the strict brief and default to <b>Priority C</b>.</span></li>' +
      '<li>' + ic('alert', 15) + '<span><b>No pricing is quoted</b> anywhere because GarageKhata publishes no price list in the product docs. Offer the 15-day free trial and a 10-minute demo; the GarageKhata team confirms the plan.</span></li>' +
    '</ul></div>' +
  '</div>';

  const product = '<div class="card card-pad">' +
    '<div class="row" style="gap:12px;align-items:flex-start">' +
      '<div class="stat-icon blue" style="width:40px;height:40px">' + ic('book', 19) + '</div>' +
      '<div><b style="font-size:14px">GarageKhata — digital service register for Nepali garages</b>' +
      '<p class="mini-note" style="margin:4px 0 0">Plate-based vehicle history (old Devanagari + new embossed plates), BS-first dates, dues with WhatsApp reminders, active services, quick sales, expenses, reports, offline-first mobile app, 15-day free trial, multi-garage support. Owner support WhatsApp: <a href="https://wa.me/9779742906882" target="_blank" rel="noopener">+977 9742906882</a>.</p></div>' +
    '</div>' +
  '</div>';

  return '<div class="data-grid">' +
    '<div class="stack">' + backup + how + danger + '</div>' +
    '<div class="stack">' + sources + caveats + product + '</div>' +
  '</div>';
}
