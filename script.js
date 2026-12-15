// ---------- Database (optional: site still works without it) ----------
let dbPromise = null;
function getDB() {
  if (!dbPromise) {
    dbPromise = import('./supabase-client.js').then(m => m.supabase).catch(() => null);
  }
  return dbPromise;
}

async function saveRow(table, row) {
  const db = await getDB();
  if (!db) { console.log('[not saved, database not connected]', table, row); return true; }
  const { error } = await db.from(table).insert(row);
  if (error) console.error(error);
  return !error;
}

// ---------- Load editable content from dashboard ----------
(async () => {
  const db = await getDB();
  if (!db) return;
  const { data } = await db.from('site_content').select('key,value');
  if (!data) return;
  const map = Object.fromEntries(data.map(r => [r.key, r.value]));
  document.querySelectorAll('[data-edit]').forEach(el => {
    if (map[el.dataset.edit]) el.textContent = map[el.dataset.edit];
  });
  document.querySelectorAll('[data-edit-img]').forEach(el => {
    if (map[el.dataset.editImg]) el.src = map[el.dataset.editImg];
  });
})();

// ---------- Inject popups (volunteer + donate) on every page ----------
const modalsHTML = `
<div class="modal" id="modal-volunteer" role="dialog" aria-modal="true" aria-labelledby="vol-title">
  <div class="modal-box">
    <button class="modal-close" data-close aria-label="Close">&times;</button>
    <h2 id="vol-title">Volunteer with us</h2>
    <p class="modal-sub">Tell us a little about yourself and we'll be in touch soon.</p>
    <form id="volunteer-form" novalidate>
      <div class="form-row">
        <div><label for="v-first">First name</label><input type="text" id="v-first" required></div>
        <div><label for="v-last">Last name</label><input type="text" id="v-last" required></div>
      </div>
      <label for="v-email">Email</label>
      <input type="email" id="v-email" placeholder="you@example.com" required>
      <label for="v-phone">Phone (optional)</label>
      <input type="tel" id="v-phone" placeholder="(555) 123-4567">
      <label for="v-interest">Area of interest</label>
      <select id="v-interest" required>
        <option value="">Select one...</option>
        <option>Education Access</option>
        <option>Community Growth</option>
        <option>Innovation Labs</option>
        <option>Events and fundraising</option>
        <option>Anywhere I'm needed</option>
      </select>
      <label for="v-avail">Availability</label>
      <select id="v-avail">
        <option>Weekdays</option>
        <option>Evenings</option>
        <option>Weekends</option>
        <option>Flexible</option>
      </select>
      <label for="v-message">Anything else? (optional)</label>
      <textarea id="v-message" placeholder="Skills, experience, questions..."></textarea>
      <button type="submit" class="btn">Submit application</button>
      <p class="form-msg" id="volunteer-msg" role="status"></p>
    </form>
  </div>
</div>

<div class="modal" id="modal-donate" role="dialog" aria-modal="true" aria-labelledby="don-title">
  <div class="modal-box">
    <button class="modal-close" data-close aria-label="Close">&times;</button>
    <h2 id="don-title">Make a donation</h2>
    <p class="modal-sub">Every gift helps us light the way for more people.</p>
    <form id="donate-form" novalidate>
      <label>Choose an amount</label>
      <div class="amounts" role="group" aria-label="Donation amount">
        <button type="button" class="amount" data-amount="25">$25</button>
        <button type="button" class="amount active" data-amount="50">$50</button>
        <button type="button" class="amount" data-amount="100">$100</button>
        <button type="button" class="amount" data-amount="250">$250</button>
      </div>
      <label for="d-custom">Or enter a custom amount ($)</label>
      <input type="number" id="d-custom" min="1" step="1" placeholder="Other amount">
      <label for="d-freq">Frequency</label>
      <select id="d-freq">
        <option value="one-time">One-time</option>
        <option value="monthly">Monthly</option>
      </select>
      <div class="form-row">
        <div><label for="d-name">Full name</label><input type="text" id="d-name" required></div>
        <div><label for="d-email">Email</label><input type="email" id="d-email" placeholder="you@example.com" required></div>
      </div>
      <button type="submit" class="btn" id="donate-submit">Donate $50</button>
      <p class="form-msg" id="donate-msg" role="status"></p>
      <p class="small" style="margin-top:10px">NeoLuminate is a registered nonprofit. Donations may be tax-deductible.</p>
    </form>
  </div>
</div>`;
document.body.insertAdjacentHTML('beforeend', modalsHTML);

// ---------- Open / close popups ----------
let lastFocused = null;

function openModal(name) {
  const modal = document.getElementById('modal-' + name);
  if (!modal) return;
  lastFocused = document.activeElement;
  modal.classList.add('open');
  document.body.classList.add('modal-open');
  const first = modal.querySelector('input, select');
  setTimeout(() => first && first.focus(), 150);
}

function closeModal(modal) {
  modal.classList.remove('open');
  document.body.classList.remove('modal-open');
  if (lastFocused) lastFocused.focus();
}

document.querySelectorAll('[data-open]').forEach(btn =>
  btn.addEventListener('click', () => {
    const nl = document.getElementById('nav-links');
    if (nl) nl.classList.remove('open');
    openModal(btn.dataset.open);
  })
);

document.querySelectorAll('.modal').forEach(modal => {
  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.hasAttribute('data-close')) closeModal(modal);
  });
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal.open').forEach(closeModal);
  }
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- Volunteer form ----------
const volForm = document.getElementById('volunteer-form');
const volMsg = document.getElementById('volunteer-msg');

volForm.addEventListener('submit', async e => {
  e.preventDefault();
  const first = document.getElementById('v-first');
  const last = document.getElementById('v-last');
  const email = document.getElementById('v-email');
  const interest = document.getElementById('v-interest');
  const emailOk = EMAIL_RE.test(email.value.trim());

  first.classList.toggle('invalid', !first.value.trim());
  last.classList.toggle('invalid', !last.value.trim());
  email.classList.toggle('invalid', !emailOk);
  interest.classList.toggle('invalid', !interest.value);

  if (!first.value.trim() || !last.value.trim() || !emailOk || !interest.value) {
    volMsg.textContent = 'Please fill in the required fields.';
    volMsg.className = 'form-msg err';
    return;
  }

  const row = {
    first_name: first.value.trim(),
    last_name: last.value.trim(),
    email: email.value.trim(),
    phone: document.getElementById('v-phone').value.trim(),
    interest: interest.value,
    availability: document.getElementById('v-avail').value,
    message: document.getElementById('v-message').value.trim()
  };

  const ok = await saveRow('volunteers', row);
  if (!ok) {
    volMsg.textContent = 'Something went wrong. Please try again.';
    volMsg.className = 'form-msg err';
    return;
  }
  volMsg.textContent = `Thank you, ${row.first_name}! We'll be in touch soon.`;
  volMsg.className = 'form-msg ok';
  volForm.reset();
});

// ---------- Donate form ----------
const donForm = document.getElementById('donate-form');
const donMsg = document.getElementById('donate-msg');
const donSubmit = document.getElementById('donate-submit');
const amountBtns = donForm.querySelectorAll('.amount');
const customInput = document.getElementById('d-custom');
let selectedAmount = 50;

function updateDonateButton() {
  donSubmit.textContent = selectedAmount > 0 ? `Donate $${selectedAmount}` : 'Donate';
}

amountBtns.forEach(btn =>
  btn.addEventListener('click', () => {
    amountBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedAmount = +btn.dataset.amount;
    customInput.value = '';
    updateDonateButton();
  })
);

customInput.addEventListener('input', () => {
  amountBtns.forEach(b => b.classList.remove('active'));
  selectedAmount = Math.floor(+customInput.value) || 0;
  updateDonateButton();
});

donForm.addEventListener('submit', async e => {
  e.preventDefault();
  const name = document.getElementById('d-name');
  const email = document.getElementById('d-email');
  const emailOk = EMAIL_RE.test(email.value.trim());

  name.classList.toggle('invalid', !name.value.trim());
  email.classList.toggle('invalid', !emailOk);

  if (selectedAmount < 1 || !name.value.trim() || !emailOk) {
    donMsg.textContent = 'Please choose an amount and enter your name and a valid email.';
    donMsg.className = 'form-msg err';
    return;
  }

  const row = {
    amount: selectedAmount,
    frequency: document.getElementById('d-freq').value,
    name: name.value.trim(),
    email: email.value.trim()
  };

  // TODO: when a payment processor (Stripe, etc.) is connected, send the donor to checkout here.
  const ok = await saveRow('donations', row);
  if (!ok) {
    donMsg.textContent = 'Something went wrong. Please try again.';
    donMsg.className = 'form-msg err';
    return;
  }
  donMsg.textContent = `Thank you, ${row.name}! Your pledge has been received.`;
  donMsg.className = 'form-msg ok';
});

// ---------- Mobile menu ----------
const toggle = document.querySelector('.nav-toggle');
const navLinks = document.getElementById('nav-links');

toggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
});

// ---------- Scroll reveal ----------
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

// ---------- Newsletter form (Get Involved page) ----------
const form = document.getElementById('signup-form');
if (form) {
  const msg = document.getElementById('form-msg');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const name = form.name;
    const email = form.email;
    const emailOk = EMAIL_RE.test(email.value.trim());

    name.classList.toggle('invalid', !name.value.trim());
    email.classList.toggle('invalid', !emailOk);

    if (!name.value.trim() || !emailOk) {
      msg.textContent = 'Please enter your name and a valid email.';
      msg.className = 'form-msg err';
      return;
    }

    const ok = await saveRow('newsletter', { name: name.value.trim(), email: email.value.trim() });
    if (!ok) {
      msg.textContent = 'Something went wrong. Please try again.';
      msg.className = 'form-msg err';
      return;
    }
    msg.textContent = `Thank you, ${name.value.trim()}! You're on the list.`;
    msg.className = 'form-msg ok';
    form.reset();
  });
}

// ---------- Footer year ----------
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();
