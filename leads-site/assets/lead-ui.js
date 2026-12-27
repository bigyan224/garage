/* GarageKhata Field Leads — lead drawer & call-mode modal */

let callLang = 'en';

function closeDrawer() {
  drawerId = null;
  const d = $('#drawer'), o = $('#overlay');
  if (d) { d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); }
  if (o) o.classList.remove('open');
  if (!callCtx) document.body.style.overflow = '';
}
function openDrawer(id) {
  const l = LEAD_MAP.get(id); if (!l) return;
  drawerId = id;
  renderDrawer();
  const d = $('#drawer'), o = $('#overlay');
  if (d) { d.classList.add('open'); d.setAttribute('aria-hidden', 'false'); d.scrollTop = 0; }
  if (o) o.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function renderDrawer() {
  const el = $('#drawer'); if (!el) return;
  const l = drawerId ? LEAD_MAP.get(drawerId) : null;
  if (!l) { el.innerHTML = ''; return; }
  const t = track(l);
  const pr = effPriority(l);
  const ph = primaryPhone(l);
  const mob = firstMobile(l);
  const closed = TERMINAL.has(t.status);
  const notes = (t.notes || []).slice().sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); });
  const calls = (t.callLog || []).slice().sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); });

  const head = '<div class="drawer-head">' +
    '<div class="dh-main">' +
      '<h2>' + esc(l.name) + '</h2>' +
      (altNames(l).length ? '<div class="alt">Also listed as: ' + esc(altNames(l).join(' · ')) + '</div>' : '') +
      '<div class="dh-badges">' + areaBadge(l) + catBadge(l.category) + prioBadge(pr) + statusPill(t.status) +
        (t.doNotCall ? '<span class="badge badge-flag">Do not call</span>' : '') + '</div>' +
    '</div>' +
    '<button class="drawer-close" data-act="close-drawer" aria-label="Close details" title="Close (Esc)">' + ic('x', 16) + '</button>' +
  '</div>';

  const quick = '<div class="d-section" style="padding:12px">' +
    '<div class="d-quick">' +
      '<button class="btn btn-primary" data-act="call" data-id="' + esc(l.id) + '">' + ic('phone', 16) + (l.phones.length ? 'Call mode' : 'Visit / log') + '</button>' +
      (mob
        ? '<a class="btn btn-green-soft" href="https://wa.me/' + esc(mob.wa) + '" target="_blank" rel="noopener" style="text-decoration:none">' + ic('chat', 16) + 'WhatsApp</a>'
        : '<button class="btn btn-outline" disabled>' + ic('chat', 16) + 'WhatsApp</button>') +
      '<a class="btn btn-outline" href="' + esc(mapsUrl(l)) + '" target="_blank" rel="noopener" style="text-decoration:none">' + ic('map', 16) + 'Map</a>' +
      (ph
        ? '<button class="btn btn-outline" data-act="copy-primary" data-id="' + esc(l.id) + '" title="Copy ' + esc(ph.display) + '">' + ic('copy', 16) + 'Copy no.</button>'
        : '<button class="btn btn-outline" disabled>' + ic('copy', 16) + 'Copy no.</button>') +
    '</div>' +
  '</div>';

  const phonesSec = '<div class="d-section">' +
    '<h4>' + ic('phone', 13) + ' Phone numbers <span class="right tiny muted" style="text-transform:none;letter-spacing:0">' + l.phones.length + ' listed</span></h4>' +
    (l.phones.length
      ? '<div class="phone-list">' + l.phones.map(function (p) {
          return '<div class="phone-item">' +
            '<div style="min-width:0">' +
              '<div class="pi-num">' + esc(p.display) + ' <span class="badge ' + (p.verified ? 'badge-verified' : 'badge-unverified') + '">' + (p.verified ? 'verified' : 'unverified') + '</span></div>' +
              '<div class="pi-meta"><b>' + esc(p.label) + '</b> · ' + (p.kind === 'mobile' ? 'Mobile' : 'Landline') + ' · via ' + esc(p.source || 'listing') +
                (p.url ? ' · <a href="' + esc(p.url) + '" target="_blank" rel="noopener">listing</a>' : '') + '</div>' +
            '</div>' +
            '<div class="pi-actions">' +
              '<a class="copy-btn" href="tel:' + esc(p.e164) + '" title="Call ' + esc(p.display) + '" aria-label="Call ' + esc(p.display) + '" style="text-decoration:none">' + ic('phone', 14) + '</a>' +
              (p.kind === 'mobile' ? '<a class="copy-btn" href="https://wa.me/' + esc(p.wa) + '" target="_blank" rel="noopener" title="WhatsApp ' + esc(p.display) + '" aria-label="WhatsApp ' + esc(p.display) + '" style="text-decoration:none;color:#15803d">' + ic('chat', 14) + '</a>' : '') +
              '<button class="copy-btn" data-act="copy" data-text="' + esc(p.display) + '" title="Copy number" aria-label="Copy ' + esc(p.display) + '">' + ic('copy', 14) + '</button>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="coverage-note">No phone number was found in public sources for this workshop. Use the map link to visit in person, or log it as “Not a fit / wrong no.” if you cannot reach it.</div>') +
  '</div>';

  const locSec = '<div class="d-section">' +
    '<h4>' + ic('pin', 13) + ' Location &amp; hours</h4>' +
    '<dl class="kv">' +
      '<dt>Address</dt><dd>' + esc(l.address || 'Not listed') + '</dd>' +
      '<dt>Area</dt><dd>' + esc(l.area === 'Nearby' ? 'Nearby · ' + (l.nearby_area || 'Tilottama area') : l.area) + (l.locality ? ' · ' + esc(l.locality) : '') + '</dd>' +
      '<dt>Ward</dt><dd>' + esc(l.ward_label || 'Ward not confirmed') + (l.nearby_dist_km != null ? ' <span class="muted tiny">(~' + esc(l.nearby_dist_km) + ' km from Butwal)</span>' : '') + '</dd>' +
      (l.plus_code ? '<dt>Plus code</dt><dd>' + esc(l.plus_code) + '</dd>' : '') +
      (l.lat != null ? '<dt>Pin</dt><dd>' + esc(l.lat) + ', ' + esc(l.lng) + ' <a href="' + esc(mapsUrl(l)) + '" target="_blank" rel="noopener">open map ' + ic('external', 11) + '</a></dd>' : '') +
    '</dl>' +
    '<div class="mt-12">' +
      (l.hours
        ? '<div class="hours-box">' + ic('clock', 13) + ' ' + esc(l.hours) + '<span class="src">' + esc(l.hours_source || 'Listed hours — confirm on call') + '</span></div>'
        : '<div class="coverage-note">' + ic('clock', 13) + ' Hours not confirmed — ask on the call or check the map listing.</div>') +
    '</div>' +
  '</div>';

  const detailsSec = '<div class="d-section">' +
    '<h4>' + ic('info', 13) + ' Details &amp; provenance</h4>' +
    '<dl class="kv">' +
      '<dt>Type</dt><dd>' + esc(CAT_LABEL[l.category] || l.category) + '</dd>' +
      '<dt>Rating</dt><dd>' + (l.rating != null ? '★ ' + esc(l.rating) + ' · ' + esc(l.reviews == null ? 0 : l.reviews) + ' Google reviews <span class="muted tiny">(snapshot)</span>' : '<span class="muted">No rating on Google Maps</span>') + '</dd>' +
      (l.contact_person ? '<dt>Contact</dt><dd>' + esc(l.contact_person) + '</dd>' : '') +
      (l.website ? '<dt>Website</dt><dd><a href="' + esc(extUrl(l.website)) + '" target="_blank" rel="noopener">' + esc(l.website) + '</a></dd>' : '') +
      (l.facebook ? '<dt>Facebook</dt><dd><a href="' + esc(extUrl(l.facebook)) + '" target="_blank" rel="noopener">' + esc(l.facebook) + '</a></dd>' : '') +
      (l.email ? '<dt>Email</dt><dd><a href="mailto:' + esc(l.email) + '">' + esc(l.email) + '</a></dd>' : '') +
      '<dt>Confidence</dt><dd>' + confBadge(l) + (l.confidence === 'low' ? ' <span class="muted tiny">double-check before pitching</span>' : '') + '</dd>' +
      '<dt>Priority</dt><dd>' + prioBadge(l.priority) + ' <span class="muted tiny">suggested' + (t.priority && t.priority !== l.priority ? ' · you set ' + esc(t.priority) : '') + '</span></dd>' +
    '</dl>' +
    (((l.notes || []).length || (l.flags || []).length)
      ? '<div class="mt-12"><div class="flag-list">' + flagBadges(l) + '</div>' +
        ((l.notes || []).length ? '<ul class="notes-static mt-8">' + l.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') + '</div>'
      : '') +
    '<div class="src-list mt-12">' + (l.sources || []).map(function (s) {
      const used = Array.isArray(s.used) && s.used.length ? ' <span class="muted tiny">(' + esc(s.used.join(', ')) + ')</span>' : '';
      return '<div class="src-item"><div class="s-ico">' + ic('globe', 13) + '</div>' +
        '<span class="s-name" style="white-space:normal">' + esc(s.name || 'Source') + used + '</span>' +
        (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">Open ' + ic('external', 12) + '</a>' : '<span class="tiny muted" style="margin-left:auto">no link</span>') + '</div>';
    }).join('') + '</div>' +
    '<div class="mini-note mt-8">Lead ID <code>' + esc(l.id) + '</code> · compiled ' + esc(META.generated || '') + '</div>' +
  '</div>';

  const trackingSec = '<div class="d-section">' +
    '<h4>' + ic('check', 13) + ' Your tracking</h4>' +
    '<div class="status-grid">' + STATUSES.map(function (s) {
      return '<button class="status-opt' + (t.status === s.key ? ' active' : '') + '" data-act="set-status" data-id="' + esc(l.id) + '" data-st="' + s.key + '" title="' + esc(s.hint) + '">' +
        '<span class="dot" style="background:' + (t.status === s.key ? '#fff' : s.color) + '"></span>' + esc(s.label) + '</button>';
    }).join('') + '</div>' +
    '<div class="row mt-12" style="gap:10px;align-items:flex-end">' +
      '<div class="field"><label>Priority</label><div class="seg">' +
        ['A', 'B', 'C'].map(function (p) {
          return '<button class="' + (pr === p ? 'active' : '') + '" data-act="set-priority" data-id="' + esc(l.id) + '" data-p="' + p + '" title="Priority ' + p + '">' + p + '</button>';
        }).join('') + '</div></div>' +
      '<div class="field" style="flex:1;min-width:120px"><label for="ownerInput">Assigned to</label>' +
        '<input class="input" id="ownerInput" data-owner="' + esc(l.id) + '" value="' + esc(t.assigned || '') + '" placeholder="Your name / team" autocomplete="off"></div>' +
      '<div class="field" style="flex:0 1 160px"><label for="followUpInput">Next follow-up</label>' +
        '<input class="input" type="date" id="followUpInput" data-followup="' + esc(l.id) + '" value="' + esc(t.nextFollowUp || '') + '"></div>' +
    '</div>' +
    '<div class="row-between mt-12">' +
      '<label class="toggle"><input type="checkbox" data-dnc="' + esc(l.id) + '"' + (t.doNotCall ? ' checked' : '') + '> Do not call (DNC)</label>' +
      '<span class="tiny muted">' + (t.attempts || 0) + ' attempt' + (t.attempts === 1 ? '' : 's') + (t.lastCalledAt ? ' · last call ' + esc(fmtDateTime(t.lastCalledAt)) : '') + (closed ? ' · closed' : '') + '</span>' +
    '</div>' +
    '<div class="row mt-12">' +
      '<button class="btn btn-primary" data-act="call" data-id="' + esc(l.id) + '">' + ic('phone', 15) + (l.phones.length ? 'Open call mode' : 'Log a visit / call') + '</button>' +
      (t.nextFollowUp ? '<button class="btn btn-ghost btn-sm" data-act="clear-followup" data-id="' + esc(l.id) + '">Clear follow-up date</button>' : '') +
    '</div>' +
  '</div>';

  const notesSec = '<div class="d-section">' +
    '<h4>' + ic('note', 13) + ' Notes <span class="right tiny muted" style="text-transform:none;letter-spacing:0">' + notes.length + ' saved</span></h4>' +
    (notes.length
      ? '<div class="note-list">' + notes.map(function (n) {
          return '<div class="note-item">' + esc(n.text) +
            '<div class="n-meta">' + esc(fmtDateTime(n.ts)) +
              '<button class="del" data-act="del-note" data-id="' + esc(l.id) + '" data-nid="' + esc(n.id) + '" title="Delete note" aria-label="Delete note">' + ic('trash', 12) + '</button>' +
            '</div></div>';
        }).join('') + '</div>'
      : '<div class="mini-note" style="margin-bottom:10px">No notes yet. Jot down the owner’s name, the best time to call, how they keep their register today, bikes per day, anything useful for the next call.</div>') +
    '<form id="noteForm" data-id="' + esc(l.id) + '">' +
      '<textarea class="textarea" id="noteInput" rows="2" placeholder="Add a note — e.g. “Owner Suresh, busy in mornings, call after 4 PM”"></textarea>' +
      '<div class="row mt-8"><button class="btn btn-sm btn-soft" type="submit">' + ic('note', 13) + ' Add note</button><span class="tiny muted">Saved with the current date &amp; time</span></div>' +
    '</form>' +
  '</div>';

  const callSec = '<div class="d-section">' +
    '<h4>' + ic('phone', 13) + ' Call log <span class="right tiny muted" style="text-transform:none;letter-spacing:0">' + calls.length + ' logged</span></h4>' +
    (calls.length
      ? '<div class="call-log">' + calls.map(function (c) {
          return '<div class="call-item">' +
            '<div class="ci-icon">' + ic('phone', 14) + '</div>' +
            '<div class="ci-main">' +
              '<div class="ci-title">' + esc(outcomeLabel(c.outcome)) + (c.status ? statusPill(c.status) : '') +
                (c.followUp ? '<span class="tiny muted">next: ' + esc(fmtDate(c.followUp)) + '</span>' : '') + '</div>' +
              (c.note ? '<div class="ci-note">' + esc(c.note) + '</div>' : '') +
              '<div class="ci-time">' + esc(fmtDateTime(c.ts)) + (c.phone ? ' · ' + esc(c.phone) : '') + '</div>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="mini-note">No calls logged yet. Use <b>Call mode</b> to dial and record the outcome — or log a visit here.</div>') +
  '</div>';

  el.innerHTML = head + '<div class="drawer-body">' + quick + phonesSec + trackingSec + notesSec + callSec + locSec + detailsSec + '</div>';
}

/* ---------- Call mode modal ---------- */
function openCall(id) {
  const l = LEAD_MAP.get(id); if (!l) return;
  if (drawerId) closeDrawer();
  callCtx = { id: id, lang: callLang };
  renderCallModal();
}

function closeCall() {
  callCtx = null;
  const r = $('#modalRoot'); if (r) r.innerHTML = '';
  if (!drawerId) document.body.style.overflow = '';
}

function renderCallModal() {
  const root = $('#modalRoot'); if (!root) return;
  if (!callCtx) { root.innerHTML = ''; return; }
  const l = LEAD_MAP.get(callCtx.id);
  if (!l) { callCtx = null; root.innerHTML = ''; return; }
  const t = track(l);
  const lang = callCtx.lang || 'en';
  const isNe = lang === 'ne';
  const flags = l.flags || [];
  const warn = [];

  if (!l.phones.length) warn.push('No phone number was found for this lead — visit in person, or log it as “Not a fit / wrong no.” if you skip it.');
  if (l.phones.some(function (p) { return !p.verified; })) warn.push('At least one number comes from a directory and is <b>unverified</b> — confirm you are speaking to the right workshop before pitching.');
  if (flags.indexOf('phone_conflict') !== -1) warn.push('This number was also listed against another workshop — verify the business name first.');
  if (flags.indexOf('address_conflict') !== -1) warn.push('Directory and map addresses differ — confirm the location before you offer an in-person visit.');
  if (flags.indexOf('pin_uncertain') !== -1) warn.push('Map pin is uncertain — use the map link and confirm the landmark.');
  if (flags.indexOf('hours_unconfirmed') !== -1) warn.push('Hours are not confirmed — ask when is the best time to call or visit.');

  const phonesHtml = l.phones.length
    ? l.phones.map(function (p) {
        return '<a class="call-phone-btn" href="tel:' + esc(p.e164) + '">' + ic('phone', 16) + '<span>' + esc(p.display) +
          '<small>' + esc(p.label) + ' · ' + (p.kind === 'mobile' ? 'Mobile' : 'Landline') + ' · ' + (p.verified ? 'verified' : 'unverified') + '</small></span></a>';
      }).join('') +
      l.phones.filter(function (p) { return p.kind === 'mobile'; }).map(function (p) {
        return '<a class="call-phone-btn wa" href="https://wa.me/' + esc(p.wa) + '" target="_blank" rel="noopener">' + ic('chat', 16) +
          '<span>WhatsApp<small>' + esc(p.display) + '</small></span></a>';
      }).join('')
    : '<span class="call-phone-btn nophone">' + ic('alert', 15) + ' No phone found — visit in person or skip this lead</span>';

  const opener = isNe ? openerNe(l) : openerEn(l);
  const queueLeft = getQueue().length;

  const modal = '<div class="modal-back" data-act="close-call-back">' +
    '<div class="modal" role="dialog" aria-modal="true" aria-label="Call mode">' +
      '<div class="call-head">' +
        '<div class="ch-top">' + ic('phone', 13) + ' Call mode <span style="opacity:.7;font-weight:600;letter-spacing:0;text-transform:none;margin-left:6px">· ' + queueLeft + ' in queue</span>' +
          '<button class="x" data-act="close-call" aria-label="Close call mode" title="Close (Esc)">' + ic('x', 15) + '</button></div>' +
        '<h2>' + esc(l.name) + '</h2>' +
        '<div class="ch-sub">' + areaBadge(l) + catBadge(l.category) + prioBadge(effPriority(l)) +
          (l.rating != null ? '<span>★ ' + esc(l.rating) + ' (' + esc(l.reviews == null ? 0 : l.reviews) + ')</span>' : '') +
          '<span>' + esc(placeShort(l)) + (l.locality ? ' · ' + esc(l.locality) : '') + '</span>' +
          statusPill(t.status) +
        '</div>' +
      '</div>' +
      '<div class="call-body">' +
        '<div class="call-phones">' + phonesHtml + '</div>' +
        warn.map(function (w) { return '<div class="call-meta">' + ic('alert', 13) + ' ' + w + '</div>'; }).join('') +
        '<div class="call-script">' +
          '<div class="cs-head"><b>Opener — ' + (isNe ? 'नेपाली' : 'English') + '</b><span class="spacer"></span>' +
            '<div class="seg" role="group" aria-label="Opener language">' +
              '<button data-act="call-lang" data-lang="en" class="' + (!isNe ? 'active' : '') + '">EN</button>' +
              '<button data-act="call-lang" data-lang="ne" class="' + (isNe ? 'active' : '') + '">नेपाली</button>' +
            '</div></div>' +
          '<p id="callOpener">' + esc(opener) + '</p>' +
          '<div class="row"><button class="btn btn-sm btn-soft" data-act="copy-opener">' + ic('copy', 13) + ' Copy opener</button>' +
            '<button class="btn btn-sm btn-ghost" data-act="open-scripts">Full script, objections &amp; WhatsApp templates ' + ic('arrowRight', 13) + '</button></div>' +
        '</div>' +
        '<div class="call-script">' +
          '<div class="cs-head"><b>Pitch in one breath</b></div>' +
          '<p>' + esc(isNe
            ? '“गाडीको नम्बर प्लेटबाट सेवा इतिहास, बाँकी हिसाब र WhatsApp रिमाइन्डर, दैनिक बिक्री र खर्च — सबै मोबाइलमा, इन्टरनेट नभए पनि चल्ने। १५ दिनको निःशुल्क ट्रायल छ — १० मिनेटको डेमो देखाऊँ?”'
            : '“GarageKhata keeps each vehicle’s service history by number plate, tracks dues and sends WhatsApp reminders, records sales and expenses, and keeps working offline. There’s a 15-day free trial — can I show you a 10-minute demo?”') + '</p>' +
        '</div>' +
        '<div class="call-outcomes">' +
          '<h4>Log the outcome — sets status, attempts &amp; next follow-up automatically</h4>' +
          '<div class="outcome-grid">' + OUTCOMES.map(function (o) {
            return '<button class="outcome-btn ' + o.cls + '" data-act="log-outcome" data-outcome="' + o.key + '">' + esc(o.label) +
              '<small>' + esc(o.hint) + (o.days ? ' · retry in ' + o.days + 'd' : '') + '</small></button>';
          }).join('') + '</div>' +
          '<div class="mt-12"><textarea class="textarea" id="callNote" rows="2" placeholder="Optional note (owner name, best time to call, what they said, demo slot…) — saved to the lead with this outcome"></textarea></div>' +
        '</div>' +
        '<div class="call-foot">' +
          '<span>Press <span class="kbd">Esc</span> to close · after you log an outcome, the next lead in the queue opens automatically.</span>' +
          '<span class="spacer"></span>' +
          '<button class="btn btn-sm btn-outline" data-act="open-drawer-from-call" data-id="' + esc(l.id) + '">Open full profile</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>';

  root.innerHTML = modal;
  document.body.style.overflow = 'hidden';
}
