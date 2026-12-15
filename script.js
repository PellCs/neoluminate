// Mobile menu
const toggle = document.querySelector('.nav-toggle');
const navLinks = document.getElementById('nav-links');

toggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
});
navLinks.querySelectorAll('a').forEach(link =>
  link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    toggle.setAttribute('aria-expanded', false);
  })
);

// Scroll reveal
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

// Animated counters
function animateCount(el) {
  const target = +el.dataset.target;
  const duration = 1800;
  const start = performance.now();
  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(eased * target).toLocaleString();
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      animateCount(entry.target);
      counterObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.6 });
document.querySelectorAll('.num').forEach(el => counterObserver.observe(el));

// Donation amount selector
const amountBtns = document.querySelectorAll('.amount');
const donateBtn = document.getElementById('donate-btn');
amountBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    amountBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    donateBtn.textContent = `Donate $${btn.dataset.amount}`;
  });
});
// TODO: set donateBtn.href to your payment link (Stripe, PayPal, Givebutter, etc.)

// Newsletter form validation
const form = document.getElementById('signup-form');
const msg = document.getElementById('form-msg');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = form.name;
  const email = form.email;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());

  name.classList.toggle('invalid', !name.value.trim());
  email.classList.toggle('invalid', !emailOk);

  if (!name.value.trim() || !emailOk) {
    msg.textContent = 'Please enter your name and a valid email.';
    msg.className = 'form-msg err';
    return;
  }

  // TODO: send to your email service (Mailchimp, ConvertKit, etc.)
  msg.textContent = `Thank you, ${name.value.trim()}! You're on the list.`;
  msg.className = 'form-msg ok';
  form.reset();
});

// Footer year
document.getElementById('year').textContent = new Date().getFullYear();
