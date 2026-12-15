import { supabase } from './supabase-client.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const when = s => (s ? new Date(s).toLocaleString() : '');
const cap = v => v.charAt(0).toUpperCase() + v.slice(1);
const opts = (list, cur) => list.map(v => `<option value="${v}"${v === cur ? ' selected' : ''}>${cap(v)}</option>`).join('');

function toast(msg, bad = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.className = ''), 3500);
}

// ---------- Editable content (keys match data-edit / data-edit-img / data-edit-mailto in the HTML) ----------
const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
const FIELDS = [
  { group: 'Site-wide', key: 'banner_text', label: 'Announcement banner text (leave empty to hide the banner)', type: 'text', def: '' },
  { group: 'Site-wide', key: 'banner_link', label: 'Banner link (optional, must start with https://)', type: 'text', def: '' },
  { group: 'Site-wide', key: 'contact_email', label: 'Contact email', type: 'text', def: 'hello@neoluminate.org' },
  { group: 'Site-wide', key: 'social_instagram', label: 'Instagram URL', type: 'text', def: '' },
  { group: 'Site-wide', key: 'social_facebook', label: 'Facebook URL', type: 'text', def: '' },
  { group: 'Site-wide', key: 'social_x', label: 'X (Twitter) URL', type: 'text', def: '' },
  { group: 'Site-wide', key: 'footer_text', label: 'Footer text (replaces the copyright line)', type: 'text', def: '' },

  { group: 'Home page', key: 'home_hero_lead', label: 'Hero paragraph', type: 'textarea', def: 'NeoLuminate empowers communities through education, opportunity, and hope. Together, we turn small sparks into lasting change.' },

  { group: 'Impact numbers (home + impact page)', key: 'stat_people', label: 'People supported', type: 'text', def: '0' },
  { group: 'Impact numbers (home + impact page)', key: 'stat_partners', label: 'Community partners', type: 'text', def: '0' },
  { group: 'Impact numbers (home + impact page)', key: 'stat_programs', label: 'Programs launched', type: 'text', def: '0' },
  { group: 'Impact numbers (home + impact page)', key: 'stat_volunteers', label: 'Volunteers (impact page)', type: 'text', def: '0' },

  { group: 'Mission page', key: 'mission_lead', label: 'Intro line', type: 'textarea', def: 'To light the way for people and communities by expanding access to education, opportunity, and hope.' },
  { group: 'Mission page', key: 'mission_why', label: 'Why we exist (blank line = new paragraph)', type: 'textarea', def: 'NeoLuminate was founded on a simple belief: talent is everywhere, but opportunity is not. We exist to close that gap by working side by side with the communities we serve.\n\nInstead of arriving with answers, we start by listening. The people closest to a challenge are the ones best equipped to solve it, and our job is to give them the resources to do so.' },

  { group: 'Programs page', key: 'program_1_desc', label: 'Education Access description', type: 'textarea', def: 'We connect students with mentors, tutors, and learning resources so that background never decides potential.' },
  { group: 'Programs page', key: 'program_2_desc', label: 'Community Growth description', type: 'textarea', def: 'We support local leaders with training and small grants so neighborhood-led ideas can take root and grow.' },
  { group: 'Programs page', key: 'program_3_desc', label: 'Innovation Labs description', type: 'textarea', def: 'Hands-on technology programs introduce young people and adults to the tools and careers of tomorrow.' },

  { group: 'About page', key: 'about_intro', label: 'Intro line', type: 'textarea', def: LOREM },
  { group: 'About page', key: 'about_story', label: 'Our story', type: 'textarea', def: 'Lorem ipsum story text...' },
  { group: 'About page: CEO', key: 'ceo_name', label: 'CEO name', type: 'text', def: 'Jane Doe' },
  { group: 'About page: CEO', key: 'ceo_title', label: 'CEO title', type: 'text', def: 'Founder & CEO' },
  { group: 'About page: CEO', key: 'ceo_bio', label: 'CEO bio', type: 'textarea', def: LOREM },
  { group: 'About page: CEO', key: 'ceo_photo', label: 'CEO photo', type: 'image', def: 'https://placehold.co/600x700/e9e2cf/0e1b3d?text=CEO+Photo' }
];

// ---------- State ----------
let data = { donations: [], volunteers: [], newsletter: [], events: [], rsvps: [], stories: [], activity: [], content: {} };
const filters = {};
const eventTitle = id => (data.events.find(e => e.id === id) || {}).title || '(deleted event)';
const rsvpCount = id => data.rsvps.filter(r => r.event_id === id).length;

// ---------- Table columns: f = plain text (also used for CSV), html = trusted markup for display ----------
const COLS = {
  donations: [
    { h: 'Date', f: r => when(r.created_at) },
    { h: 'Name', f: r => r.name },
    { h: 'Email', f: r => r.email },
    { h: 'Amount', f: r => money(r.amount) },
    { h: 'Frequency', f: r => r.frequency },
    { h: 'Status', f: r => r.status,
      html: r => `<select class="mini" data-upd="donations" data-id="${r.id}" data-field="status">${opts(['pledged', 'received'], r.status)}</select>` },
    { h: 'Receipt', f: r => (r.receipt_sent_at ? 'Sent ' + when(r.receipt_sent_at) : ''),
      html: r => r.status !== 'received'
        ? '<span class="sub">Mark received first</span>'
        : `<button class="link-act" data-receipt="${r.id}">${r.receipt_sent_at ? 'Resend' : 'Send receipt'}</button>` +
          (r.receipt_sent_at ? `<div class="sub">Sent ${esc(when(r.receipt_sent_at))}</div>` : '') }
  ],
  volunteers: [
    { h: 'Date', f: r => when(r.created_at) },
    { h: 'Name', f: r => `${r.first_name} ${r.last_name}` },
    { h: 'Email', f: r => r.email },
    { h: 'Phone', f: r => r.phone },
    { h: 'Interest', f: r => r.interest },
    { h: 'Availability', f: r => r.availability },
    { h: 'Message', f: r => r.message },
    { h: 'Status', f: r => r.status,
      html: r => `<select class="mini" data-upd="volunteers" data-id="${r.id}" data-field="status">${opts(['new', 'contacted', 'active', 'declined'], r.status)}</select>` },
    { h: 'Notes', f: r => r.notes,
      html: r => `<textarea class="notes" data-upd="volunteers" data-id="${r.id}" data-field="notes" placeholder="Add a note...">${esc(r.notes)}</textarea>` }
  ],
  newsletter: [
    { h: 'Date', f: r => when(r.created_at) },
    { h: 'Name', f: r => r.name },
    { h: 'Email', f: r => r.email }
  ],
  events: [
    { h: 'Starts', f: r => when(r.starts_at) },
    { h: 'Title', f: r => r.title },
    { h: 'Location', f: r => r.location },
    { h: 'Visibility', f: r => (r.published ? 'Published' : 'Hidden') },
    { h: 'RSVPs', f: r => rsvpCount(r.id) }
  ],
  rsvps: [
    { h: 'Date', f: r => when(r.created_at) },
    { h: 'Event', f: r => eventTitle(r.event_id) },
    { h: 'Name', f: r => r.name },
    { h: 'Email', f: r => r.email }
  ],
  stories: [
    { h: 'Date', f: r => when(r.created_at) },
    { h: 'Title', f: r => r.title },
    { h: 'Person', f: r => r.person },
    { h: 'Visibility', f: r => (r.published ? 'Published' : 'Hidden') }
  ],
  activity: [
    { h: 'When', f: r => when(r.created_at) },
    { h: 'Who', f: r => r.actor },
    { h: 'Action', f: r => r.action },
    { h: 'Where', f: r => r.target_table },
    { h: 'Item', f: r => r.target_label },
    { h: 'Details', f: r => r.details }
  ]
};

const VIEWS = {
  donations: { el: '#tbl-donations', table: 'donations' },
  volunteers: { el: '#tbl-volunteers', table: 'volunteers' },
  newsletter: { el: '#tbl-newsletter', table: 'newsletter' },
  events: { el: '#tbl-events', table: 'events', edit: true },
  rsvps: { el: '#tbl-rsvps', table: 'event_rsvps' },
  stories: { el: '#tbl-stories', table: 'stories', edit: true },
  activity: { el: '#tbl-activity', table: null }
};

// ---------- Auth ----------
async function init() {
  if (!supabase) {
    $('#login-msg').textContent = 'Add your Supabase URL and key in supabase-client.js first.';
    return;
  }
  const { data: { session } } = await supabase.auth.getSession();
  if (session) await enter(session.user);
}

async function enter(user) {
  const { data: ok } = await supabase.rpc('is_admin');
  if (!ok) {
    await supabase.auth.signOut();
    $('#login-msg').textContent = 'This account does not have admin access.';
    return;
  }
  $('#who').textContent = user.email;
  $('#login-view').classList.add('hidden');
  $('#app').classList.remove('hidden');
  await loadData();
  renderAll();
  renderEditor();
}

$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const msg = $('#login-msg');
  msg.textContent = '';
  if (!supabase) { msg.textContent = 'Supabase is not configured yet.'; return; }
  const { data: res, error } = await supabase.auth.signInWithPassword({
    email: $('#email').value.trim(),
    password: $('#password').value
  });
  if (error) { msg.textContent = 'Incorrect email or password.'; return; }
  await enter(res.user);
});

$('#logout').addEventListener('click', async () => {
  await supabase.auth.signOut();
  location.reload();
});

// ---------- Data ----------
async function loadData() {
  const q = (t, col = 'created_at', asc = false) =>
    supabase.from(t).select('*').order(col, { ascending: asc }).limit(1000);
  const res = await Promise.all([
    q('donations'), q('volunteers'), q('newsletter'), q('events', 'starts_at'),
    q('event_rsvps'), q('stories'), q('activity_log'),
    supabase.from('site_content').select('key,value')
  ]);
  const [d, v, n, ev, rs, st, lg, c] = res;
  data.donations = d.data || [];
  data.volunteers = v.data || [];
  data.newsletter = n.data || [];
  data.events = ev.data || [];
  data.rsvps = rs.data || [];
  data.stories = st.data || [];
  data.activity = lg.data || [];
  data.content = Object.fromEntries((c.data || []).map(r => [r.key, r.value]));
  if (res.some(r => r.error)) toast('Some data could not load. Did you run update-1.sql?', true);
}

// ---------- Rendering ----------
function renderTable(el, rows, cols, o = {}) {
  if (!rows.length) { el.innerHTML = '<p class="empty">Nothing here yet.</p>'; return; }
  el.innerHTML = `<div class="tbl-wrap"><table>
    <thead><tr>${cols.map(c => `<th>${c.h}</th>`).join('')}${o.table ? '<th></th>' : ''}</tr></thead>
    <tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${c.html ? c.html(r) : esc(c.f(r))}</td>`).join('')}${
      o.table
        ? `<td class="nowrap">${o.edit ? `<button class="link-act" data-edit-row="${o.table}" data-id="${r.id}">Edit</button> &nbsp;` : ''}` +
          `<button class="link-del" data-table="${o.table}" data-id="${r.id}">Delete</button></td>`
        : ''
    }</tr>`).join('')}</tbody></table></div>`;
}

function filtered(name) {
  const f = filters[name] || {};
  const q = (f.q || '').toLowerCase();
  return data[name].filter(r => {
    if (q && !JSON.stringify(Object.values(r)).toLowerCase().includes(q)) return false;
    if (f.status && r.status !== f.status) return false;
    const day = (r.created_at || '').slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    return true;
  });
}

function renderView(name) {
  const v = VIEWS[name];
  const o = { table: v.table, edit: v.edit };
  renderTable($(v.el), filtered(name), COLS[name], o);
}

function renderOverview() {
  const sum = rows => rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const thisMonth = data.donations.filter(r => new Date(r.created_at) >= month);
  const upcoming = data.events.filter(e => e.published && new Date(e.starts_at) >= new Date()).length;
  const newVols = data.volunteers.filter(v => v.status === 'new').length;

  $('#kpis').innerHTML = [
    ['Total pledged', money(sum(data.donations))],
    ['Total received', money(sum(data.donations.filter(r => r.status === 'received')))],
    ['Pledged this month', money(sum(thisMonth))],
    ['Donations', data.donations.length],
    ['Volunteers', data.volunteers.length],
    ['New volunteers to contact', newVols],
    ['Subscribers', data.newsletter.length],
    ['Upcoming events', upcoming]
  ].map(([l, v]) => `<div class="kpi"><div class="label">${l}</div><div class="value">${esc(v)}</div></div>`).join('');

  renderTable($('#recent-donations'), data.donations.slice(0, 5), COLS.donations.slice(0, 5));
  renderTable($('#recent-volunteers'), data.volunteers.slice(0, 5), COLS.volunteers.slice(0, 5));
  renderTable($('#recent-activity'), data.activity.slice(0, 6), COLS.activity);
}

function renderAll() {
  renderOverview();
  Object.keys(VIEWS).forEach(renderView);
}

// ---------- Navigation ----------
$$('.nav-btn[data-view]').forEach(btn => btn.addEventListener('click', () => {
  $$('.nav-btn[data-view]').forEach(b => b.classList.toggle('active', b === btn));
  $$('.view').forEach(v => v.classList.toggle('hidden', v.id !== 'view-' + btn.dataset.view));
}));

// ---------- Search / filters ----------
$$('.toolbar').forEach(tb => {
  tb.addEventListener('input', () => {
    const name = tb.dataset.for;
    filters[name] = {
      q: $('[data-f="q"]', tb).value.trim(),
      status: ($('[data-f="status"]', tb) || {}).value || '',
      from: $('[data-f="from"]', tb).value,
      to: $('[data-f="to"]', tb).value
    };
    renderView(name);
  });
});

// ---------- Inline edits (status dropdowns, volunteer notes) ----------
async function updateRow(table, id, patch) {
  const { error } = await supabase.from(table).update(patch).eq('id', id);
  if (error) { toast('Could not save: ' + error.message, true); return false; }
  const row = data[table].find(r => String(r.id) === String(id));
  if (row) Object.assign(row, patch);
  toast('Saved');
  return true;
}

document.addEventListener('change', async e => {
  const el = e.target.closest('[data-upd]');
  if (!el) return;
  const { upd: table, id, field } = el.dataset;
  const value = field === 'notes' ? (el.value.trim() || null) : el.value;
  const ok = await updateRow(table, id, { [field]: value });
  if (ok && field === 'status') { renderView(table); renderOverview(); }
  if (!ok) { await loadData(); renderAll(); }
});

// ---------- Receipts ----------
async function fnError(error) {
  try { const j = await error.context.json(); return j.error || error.message; } catch { return error.message; }
}

document.addEventListener('click', async e => {
  const btn = e.target.closest('[data-receipt]');
  if (!btn) return;
  const row = data.donations.find(r => String(r.id) === btn.dataset.receipt);
  if (!row) return;
  if (!confirm(`Email a receipt for ${money(row.amount)} to ${row.email}?`)) return;
  btn.disabled = true;
  btn.textContent = 'Sending...';
  const { data: res, error } = await supabase.functions.invoke('send-receipt', { body: { donation_id: row.id } });
  if (error || (res && res.error)) {
    toast('Receipt failed: ' + (error ? await fnError(error) : res.error), true);
    btn.disabled = false;
    btn.textContent = row.receipt_sent_at ? 'Resend' : 'Send receipt';
    return;
  }
  toast('Receipt sent.');
  await loadData();
  renderAll();
});

// ---------- Delete ----------
document.addEventListener('click', async e => {
  const btn = e.target.closest('.link-del');
  if (!btn) return;
  if (!confirm('Delete this entry? This cannot be undone.')) return;
  const { error } = await supabase.from(btn.dataset.table).delete().eq('id', btn.dataset.id);
  if (error) { toast('Could not delete: ' + error.message, true); return; }
  await loadData();
  renderAll();
  toast('Deleted');
});

// ---------- CSV export (exports what you see after filters) ----------
function toCSV(rows, cols) {
  const q = v => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // block spreadsheet formula injection
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return [cols.map(c => q(c.h)).join(','), ...rows.map(r => cols.map(c => q(c.f(r))).join(','))].join('\n');
}

document.addEventListener('click', e => {
  const btn = e.target.closest('[data-export]');
  if (!btn) return;
  const name = btn.dataset.export;
  const blob = new Blob([toCSV(filtered(name), COLS[name])], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `neoluminate-${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
});

// ---------- Image upload helper ----------
async function uploadImage(file, prefix) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be under 5 MB.');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${prefix}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('site-images').upload(path, file, { contentType: file.type });
  if (error) throw error;
  return supabase.storage.from('site-images').getPublicUrl(path).data.publicUrl;
}

// ---------- Events ----------
const toLocalInput = iso => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

function resetEventForm() {
  $('#event-form').reset();
  $('#ev-id').value = '';
  $('#ev-pub').checked = true;
  $('#event-form-title').textContent = 'Add an event';
}

$('#ev-cancel').addEventListener('click', resetEventForm);

$('#event-form').addEventListener('submit', async e => {
  e.preventDefault();
  const title = $('#ev-title').value.trim();
  const start = $('#ev-start').value;
  if (!title || !start) { toast('Title and date are required.', true); return; }
  const row = {
    title,
    starts_at: new Date(start).toISOString(),
    location: $('#ev-loc').value.trim() || null,
    description: $('#ev-desc').value.trim() || null,
    published: $('#ev-pub').checked
  };
  const id = $('#ev-id').value;
  const { error } = id
    ? await supabase.from('events').update(row).eq('id', id)
    : await supabase.from('events').insert(row);
  if (error) { toast('Could not save event: ' + error.message, true); return; }
  resetEventForm();
  await loadData();
  renderAll();
  toast('Event saved');
});

// ---------- Stories ----------
function resetStoryForm() {
  $('#story-form').reset();
  $('#st-id').value = '';
  $('#st-img').value = '';
  $('#st-prev').classList.add('hidden');
  $('#st-pub').checked = true;
  $('#story-form-title').textContent = 'Add a story';
}

$('#st-cancel').addEventListener('click', resetStoryForm);

$('#st-file').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    toast('Uploading image...');
    const url = await uploadImage(file, 'story');
    $('#st-img').value = url;
    $('#st-prev').src = url;
    $('#st-prev').classList.remove('hidden');
    toast('Image uploaded. Remember to save the story.');
  } catch (err) {
    toast('Upload failed: ' + err.message, true);
    e.target.value = '';
  }
});

$('#story-form').addEventListener('submit', async e => {
  e.preventDefault();
  const title = $('#st-title').value.trim();
  if (!title) { toast('A title is required.', true); return; }
  const row = {
    title,
    person: $('#st-person').value.trim() || null,
    body: $('#st-body').value.trim() || null,
    image_url: $('#st-img').value || null,
    published: $('#st-pub').checked
  };
  const id = $('#st-id').value;
  const { error } = id
    ? await supabase.from('stories').update(row).eq('id', id)
    : await supabase.from('stories').insert(row);
  if (error) { toast('Could not save story: ' + error.message, true); return; }
  resetStoryForm();
  await loadData();
  renderAll();
  toast('Story saved');
});

// ---------- Edit buttons (events + stories) ----------
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-edit-row]');
  if (!btn) return;
  const table = btn.dataset.editRow;
  const id = btn.dataset.id;
  if (table === 'events') {
    const r = data.events.find(x => String(x.id) === id);
    if (!r) return;
    $('#ev-id').value = r.id;
    $('#ev-title').value = r.title;
    $('#ev-start').value = toLocalInput(r.starts_at);
    $('#ev-loc').value = r.location || '';
    $('#ev-desc').value = r.description || '';
    $('#ev-pub').checked = r.published;
    $('#event-form-title').textContent = 'Edit event';
    $('#event-form').scrollIntoView({ behavior: 'smooth' });
  }
  if (table === 'stories') {
    const r = data.stories.find(x => String(x.id) === id);
    if (!r) return;
    $('#st-id').value = r.id;
    $('#st-title').value = r.title;
    $('#st-person').value = r.person || '';
    $('#st-body').value = r.body || '';
    $('#st-img').value = r.image_url || '';
    $('#st-pub').checked = r.published;
    if (r.image_url) { $('#st-prev').src = r.image_url; $('#st-prev').classList.remove('hidden'); }
    else $('#st-prev').classList.add('hidden');
    $('#story-form-title').textContent = 'Edit story';
    $('#story-form').scrollIntoView({ behavior: 'smooth' });
  }
});

// ---------- Site content editor ----------
function fieldHTML(f) {
  const val = data.content[f.key] ?? '';
  if (f.type === 'image') {
    return `<div class="field"><label>${esc(f.label)}</label>
      <img class="img-prev" id="prev-${f.key}" src="${esc(val || f.def)}" alt="">
      <input type="file" accept="image/*" data-img="${f.key}">
      <input type="hidden" data-key="${f.key}" value="${esc(val)}">
      <button type="button" class="link-del" data-reset-img="${f.key}">Reset to placeholder</button></div>`;
  }
  const input = f.type === 'textarea'
    ? `<textarea data-key="${f.key}" rows="4" placeholder="${esc(f.def)}">${esc(val)}</textarea>`
    : `<input type="text" data-key="${f.key}" value="${esc(val)}" placeholder="${esc(f.def)}">`;
  return `<div class="field"><label>${esc(f.label)}</label>${input}</div>`;
}

function renderEditor() {
  const groups = [...new Set(FIELDS.map(f => f.group))];
  $('#editor-fields').innerHTML = groups.map(g =>
    `<fieldset><legend>${esc(g)}</legend>${FIELDS.filter(f => f.group === g).map(fieldHTML).join('')}</fieldset>`
  ).join('');
}

$('#editor-fields').addEventListener('change', async e => {
  const input = e.target.closest('[data-img]');
  if (!input || !input.files[0]) return;
  const msg = $('#save-msg');
  const key = input.dataset.img;
  msg.textContent = 'Uploading image...'; msg.className = 'form-msg';
  try {
    const url = await uploadImage(input.files[0], key);
    $(`[data-key="${key}"]`).value = url;
    $(`#prev-${key}`).src = url;
    msg.textContent = 'Image uploaded. Click "Save changes" to publish it.'; msg.className = 'form-msg ok';
  } catch (err) {
    msg.textContent = 'Upload failed: ' + err.message; msg.className = 'form-msg err';
  }
});

$('#editor-fields').addEventListener('click', e => {
  const btn = e.target.closest('[data-reset-img]');
  if (!btn) return;
  const key = btn.dataset.resetImg;
  const f = FIELDS.find(x => x.key === key);
  $(`[data-key="${key}"]`).value = '';
  $(`#prev-${key}`).src = f.def;
});

$('#save-content').addEventListener('click', async () => {
  const msg = $('#save-msg');
  const filled = [], empty = [];
  $$('#editor-fields [data-key]').forEach(el => {
    const v = el.value.trim();
    if (v) filled.push({ key: el.dataset.key, value: v, updated_at: new Date().toISOString() });
    else empty.push(el.dataset.key);
  });
  msg.textContent = 'Saving...'; msg.className = 'form-msg';

  let error = null;
  if (filled.length) ({ error } = await supabase.from('site_content').upsert(filled));
  if (!error && empty.length) ({ error } = await supabase.from('site_content').delete().in('key', empty));

  if (error) { msg.textContent = 'Save failed: ' + error.message; msg.className = 'form-msg err'; return; }
  msg.textContent = 'Saved! Your changes are live.'; msg.className = 'form-msg ok';
  await loadData();
  renderAll();
});

init();
