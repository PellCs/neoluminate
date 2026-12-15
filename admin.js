import { supabase } from './supabase-client.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const when = s => new Date(s).toLocaleString();

// ---------- Editable content (keys match data-edit / data-edit-img in the HTML) ----------
const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
const FIELDS = [
  { group: 'Home page', key: 'home_hero_lead', label: 'Hero paragraph', type: 'textarea', def: 'NeoLuminate empowers communities through education, opportunity, and hope. Together, we turn small sparks into lasting change.' },
  { group: 'Impact numbers (home + impact page)', key: 'stat_people', label: 'People supported', type: 'text', def: '0' },
  { group: 'Impact numbers (home + impact page)', key: 'stat_partners', label: 'Community partners', type: 'text', def: '0' },
  { group: 'Impact numbers (home + impact page)', key: 'stat_programs', label: 'Programs launched', type: 'text', def: '0' },
  { group: 'Impact numbers (home + impact page)', key: 'stat_volunteers', label: 'Volunteers (impact page)', type: 'text', def: '0' },
  { group: 'About page', key: 'about_intro', label: 'Intro line', type: 'textarea', def: LOREM },
  { group: 'About page', key: 'about_story', label: 'Our story', type: 'textarea', def: 'Lorem ipsum story text...' },
  { group: 'About page: CEO', key: 'ceo_name', label: 'CEO name', type: 'text', def: 'Jane Doe' },
  { group: 'About page: CEO', key: 'ceo_title', label: 'CEO title', type: 'text', def: 'Founder & CEO' },
  { group: 'About page: CEO', key: 'ceo_bio', label: 'CEO bio', type: 'textarea', def: LOREM },
  { group: 'About page: CEO', key: 'ceo_photo', label: 'CEO photo', type: 'image', def: 'https://placehold.co/600x700/e9e2cf/0e1b3d?text=CEO+Photo' }
];

// ---------- Table columns ----------
const COLS = {
  donations: [
    { h: 'Date', f: r => when(r.created_at) },
    { h: 'Name', f: r => r.name },
    { h: 'Email', f: r => r.email },
    { h: 'Amount', f: r => money(r.amount) },
    { h: 'Frequency', f: r => r.frequency }
  ],
  volunteers: [
    { h: 'Date', f: r => when(r.created_at) },
    { h: 'Name', f: r => `${r.first_name} ${r.last_name}` },
    { h: 'Email', f: r => r.email },
    { h: 'Phone', f: r => r.phone },
    { h: 'Interest', f: r => r.interest },
    { h: 'Availability', f: r => r.availability },
    { h: 'Message', f: r => r.message }
  ],
  newsletter: [
    { h: 'Date', f: r => when(r.created_at) },
    { h: 'Name', f: r => r.name },
    { h: 'Email', f: r => r.email }
  ]
};

let data = { donations: [], volunteers: [], newsletter: [], content: {} };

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
  const q = t => supabase.from(t).select('*').order('created_at', { ascending: false }).limit(1000);
  const [d, v, n, c] = await Promise.all([
    q('donations'), q('volunteers'), q('newsletter'),
    supabase.from('site_content').select('key,value')
  ]);
  data.donations = d.data || [];
  data.volunteers = v.data || [];
  data.newsletter = n.data || [];
  data.content = Object.fromEntries((c.data || []).map(r => [r.key, r.value]));
}

// ---------- Rendering ----------
function renderTable(el, rows, cols, table) {
  if (!rows.length) { el.innerHTML = '<p class="empty">Nothing here yet.</p>'; return; }
  el.innerHTML = `<div class="tbl-wrap"><table>
    <thead><tr>${cols.map(c => `<th>${c.h}</th>`).join('')}${table ? '<th></th>' : ''}</tr></thead>
    <tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${esc(c.f(r))}</td>`).join('')}${
      table ? `<td><button class="link-del" data-table="${table}" data-id="${r.id}">Delete</button></td>` : ''
    }</tr>`).join('')}</tbody></table></div>`;
}

function renderAll() {
  const total = data.donations.reduce((s, r) => s + Number(r.amount || 0), 0);
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const monthTotal = data.donations.filter(r => new Date(r.created_at) >= month).reduce((s, r) => s + Number(r.amount || 0), 0);

  $('#kpis').innerHTML = [
    ['Total pledged', money(total)],
    ['Pledged this month', money(monthTotal)],
    ['Donations', data.donations.length],
    ['Volunteers', data.volunteers.length],
    ['Subscribers', data.newsletter.length]
  ].map(([l, v]) => `<div class="kpi"><div class="label">${l}</div><div class="value">${esc(v)}</div></div>`).join('');

  renderTable($('#recent-donations'), data.donations.slice(0, 5), COLS.donations);
  renderTable($('#recent-volunteers'), data.volunteers.slice(0, 5), COLS.volunteers.slice(0, 5));
  renderTable($('#tbl-donations'), data.donations, COLS.donations, 'donations');
  renderTable($('#tbl-volunteers'), data.volunteers, COLS.volunteers, 'volunteers');
  renderTable($('#tbl-newsletter'), data.newsletter, COLS.newsletter, 'newsletter');
  renderEditor();
}

// ---------- Navigation ----------
$$('.nav-btn[data-view]').forEach(btn => btn.addEventListener('click', () => {
  $$('.nav-btn[data-view]').forEach(b => b.classList.toggle('active', b === btn));
  $$('.view').forEach(v => v.classList.toggle('hidden', v.id !== 'view-' + btn.dataset.view));
}));

// ---------- Delete ----------
document.addEventListener('click', async e => {
  const btn = e.target.closest('.link-del');
  if (!btn) return;
  if (!confirm('Delete this entry? This cannot be undone.')) return;
  const { error } = await supabase.from(btn.dataset.table).delete().eq('id', btn.dataset.id);
  if (error) { alert('Could not delete: ' + error.message); return; }
  await loadData();
  renderAll();
});

// ---------- CSV export ----------
function toCSV(rows, cols) {
  const q = v => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = "'" + s; // block spreadsheet formula injection
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return [cols.map(c => q(c.h)).join(','), ...rows.map(r => cols.map(c => q(c.f(r))).join(','))].join('\n');
}

document.addEventListener('click', e => {
  const btn = e.target.closest('[data-export]');
  if (!btn) return;
  const name = btn.dataset.export;
  const blob = new Blob([toCSV(data[name], COLS[name])], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `neoluminate-${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
});

// ---------- Content editor ----------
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

// Image upload
$('#editor-fields').addEventListener('change', async e => {
  const input = e.target.closest('[data-img]');
  if (!input || !input.files[0]) return;
  const file = input.files[0];
  const msg = $('#save-msg');
  if (file.size > 5 * 1024 * 1024) { msg.textContent = 'Image must be under 5 MB.'; msg.className = 'form-msg err'; return; }
  const key = input.dataset.img;
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${key}-${Date.now()}.${ext}`;
  msg.textContent = 'Uploading image...'; msg.className = 'form-msg';
  const { error } = await supabase.storage.from('site-images').upload(path, file, { contentType: file.type });
  if (error) { msg.textContent = 'Upload failed: ' + error.message; msg.className = 'form-msg err'; return; }
  const { data: pub } = supabase.storage.from('site-images').getPublicUrl(path);
  $(`[data-key="${key}"]`).value = pub.publicUrl;
  $(`#prev-${key}`).src = pub.publicUrl;
  msg.textContent = 'Image uploaded. Click "Save changes" to publish it.'; msg.className = 'form-msg ok';
});

// Reset image
$('#editor-fields').addEventListener('click', e => {
  const btn = e.target.closest('[data-reset-img]');
  if (!btn) return;
  const key = btn.dataset.resetImg;
  const f = FIELDS.find(x => x.key === key);
  $(`[data-key="${key}"]`).value = '';
  $(`#prev-${key}`).src = f.def;
});

// Save
$('#save-content').addEventListener('click', async () => {
  const msg = $('#save-msg');
  const filled = [], empty = [];
  $$('#editor-fields [data-key]').forEach(el => {
    const v = el.value.trim();
    (v ? filled : empty).push(v ? { key: el.dataset.key, value: v, updated_at: new Date().toISOString() } : el.dataset.key);
  });
  msg.textContent = 'Saving...'; msg.className = 'form-msg';

  let error = null;
  if (filled.length) ({ error } = await supabase.from('site_content').upsert(filled));
  if (!error && empty.length) ({ error } = await supabase.from('site_content').delete().in('key', empty));

  if (error) { msg.textContent = 'Save failed: ' + error.message; msg.className = 'form-msg err'; return; }
  msg.textContent = 'Saved! Your changes are live.'; msg.className = 'form-msg ok';
  await loadData();
});

init();
