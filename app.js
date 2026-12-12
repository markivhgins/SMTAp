// Shared configuration & UI helpers for startupmentor.club (A Delhi Angel Network Founder Venture)

const PRICING = {
  online: 999,
  irl: 4999
};

const MENTOR = {
  id: 'raushan-kumar',
  name: 'Raushan Kumar',
  role: 'Founder, Delhi Angel Network · Mentor @ Startup India',
  stats: '1,500+ Founders Guided · 3,500+ Sessions',
  bio: 'Angel syndication lead and venture builder. Advises early-stage founders on seed rounds, pitch structure, pricing, and investor readiness.',
  photo: 'assets/raushan-speaking.jpg',
  calendlyUrl: 'https://calendly.com/delhiangelnetwork/meeting-with-mr-raushan-kumar-by-delhi-angel-network?hide_event_type_details=1&hide_gdpr_banner=1'
};

const FOCUS_AREAS = [
  {
    tag: 'FUNDRAISING',
    title: 'Seed Rounds & Angel Syndicates',
    desc: 'Structure your round, valuation, and cap table before pitching Delhi Angel Network or early-stage syndicates.'
  },
  {
    tag: 'PITCH & DECK',
    title: 'Narrative & Deck Teardown',
    desc: 'Cut fluff, sharpen your problem-solution arc, and fix the financial slides investors scrutinize first.'
  },
  {
    tag: 'GTM & GROWTH',
    title: 'First 100 Customers & Pricing',
    desc: 'Pressure-test your acquisition channels, B2B/D2C unit economics, and early revenue experiments.'
  },
  {
    tag: 'PRODUCT & AI',
    title: 'MVP Scope & Execution',
    desc: 'Decide what to ship first, what to cut from your roadmap, and how to validate willingness to pay.'
  }
];

function formatINR(amount) {
  return '₹' + amount.toLocaleString('en-IN');
}

function animatePrice(el, targetAmount) {
  if (!el) return;
  const start = parseInt(el.dataset.val || targetAmount, 10);
  if (start === targetAmount) {
    el.textContent = formatINR(targetAmount);
    el.dataset.val = targetAmount;
    return;
  }
  const duration = 260;
  const startTime = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = Math.round(start + (targetAmount - start) * eased);
    el.textContent = formatINR(current);
    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      el.dataset.val = targetAmount;
    }
  }
  requestAnimationFrame(tick);
}

// Mobile menu + Scroll Reveal Observer
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  if (toggle && mobileMenu) {
    toggle.addEventListener('click', () => {
      const open = mobileMenu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  const reveals = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && reveals.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('in'));
  }
});

// Render Raushan Kumar's 4 advisory focus cards (no upfront pricing)
function renderFocusAreas(containerId) {
  const grid = document.getElementById(containerId);
  if (!grid) return;

  grid.innerHTML = FOCUS_AREAS.map(area => `
    <article class="mc">
      <div class="mc-top" style="border-bottom:1px solid var(--rule); padding:1rem 1.2rem; display:flex; justify-content:space-between; align-items:center;">
        <span class="mc-tag" style="position:static;">${area.tag}</span>
        <span class="mono" style="color:var(--ink-soft); font-size:0.72rem;">1:1 SESSION</span>
      </div>
      <div class="mc-body">
        <h3>${area.title}</h3>
        <div class="mc-role">With Raushan Kumar</div>
        <p class="mc-bio">${area.desc}</p>
        <a class="btn sm" href="book.html?topic=${encodeURIComponent(area.title)}">Book a meeting →</a>
      </div>
    </article>
  `).join('');
}
