// Shared mentor data (₹999 Online, ₹4,999 IRL), scroll reveal, and UI helpers

const PRICING = {
  online: 999,
  irl: 4999
};

const MENTORS = [
  {
    id: 'raushan-kumar',
    name: 'Raushan Kumar',
    category: 'Fundraising',
    role: 'Founder, Delhi Angel Network · Mentor @ Startup India',
    bio: 'Angel syndication lead & venture builder. Advises early-stage founders on seed rounds, pitch structure, and investor readiness.',
    photo: 'assets/raushan-speaking.jpg',
    initials: 'RK',
    dark: true
  },
  {
    id: 'anika-rao',
    name: 'Anika Rao',
    category: 'Growth',
    role: 'Ex-Head of Growth, Payments',
    bio: 'Scaled B2B & consumer payments from 0 to 1.2M active merchants across India.',
    photo: 'assets/avatar-1.webp',
    initials: 'AR',
    dark: false
  },
  {
    id: 'meilin-zhou',
    name: 'Mei-Lin Zhou',
    category: 'Product',
    role: 'Founding Product Lead',
    bio: 'First product hire at three seed-stage SaaS companies; focuses on onboarding and retention.',
    photo: 'assets/avatar-2.webp',
    initials: 'MZ',
    dark: false
  },
  {
    id: 'kwame-mensah',
    name: 'Kwame Mensah',
    category: 'Fundraising',
    role: 'Seed Investor & Syndicate Partner',
    bio: 'Reviews 40+ decks a week. Helps founders fix unit economics and investor narratives.',
    photo: 'assets/avatar-3.webp',
    initials: 'KM',
    dark: false
  },
  {
    id: 'priya-natarajan',
    name: 'Priya Natarajan',
    category: 'Growth',
    role: 'Former COO, Marketplace',
    bio: 'Built the first 25-person operations and GTM teams at two venture-backed startups.',
    photo: 'assets/avatar-4.webp',
    initials: 'PN',
    dark: true
  },
  {
    id: 'arjun-vaidya',
    name: 'Arjun Vaidya',
    category: 'Product',
    role: 'VP Product, D2C',
    bio: 'Led product and conversion at a consumer brand reaching 2M+ customers in Tier 1 & 2 cities.',
    photo: 'assets/avatar-5.webp',
    initials: 'AV',
    dark: false
  },
  {
    id: 'nikhil-garg',
    name: 'Nikhil Garg',
    category: 'AI',
    role: 'Founder, Enterprise Workflows',
    bio: 'Building practical automation and vertical software for Indian SMEs and D2C brands.',
    photo: 'assets/raushan-1.jpg',
    initials: 'NG',
    dark: false
  },
  {
    id: 'roshan-kapoor',
    name: 'Roshan Kapoor',
    category: 'AI',
    role: 'Two-time Founder & Angel',
    bio: 'Exited conversational tech startup; mentors technical founders on early enterprise sales.',
    photo: 'assets/raushan.jpg',
    initials: 'RC',
    dark: true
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

// Render mentor cards WITHOUT showing upfront pricing
function renderMentors({ containerId, tabsId, limit }) {
  const grid = document.getElementById(containerId);
  if (!grid) return;

  const tabsEl = tabsId ? document.getElementById(tabsId) : null;
  const categories = ['All', 'Fundraising', 'Growth', 'Product', 'AI'];
  let activeCategory = 'All';

  function draw() {
    let list = MENTORS.filter(m => activeCategory === 'All' || m.category === activeCategory);
    if (limit) list = list.slice(0, limit);

    grid.innerHTML = list.map(m => `
      <article class="mc">
        <div class="mc-photo">
          ${m.photo
            ? `<img src="${m.photo}" alt="${m.name}" loading="lazy">`
            : `<div class="av-lg ${m.dark ? 'dark' : ''}">${m.initials}</div>`
          }
          <span class="mc-cat">${m.category}</span>
        </div>
        <div class="mc-body">
          <h3>${m.name}</h3>
          <div class="mc-role">${m.role}</div>
          <p class="mc-bio">${m.bio}</p>
          <a class="btn sm" href="book.html?mentor=${m.id}">Book a meeting →</a>
        </div>
      </article>
    `).join('');
  }

  if (tabsEl) {
    function drawTabs() {
      tabsEl.innerHTML = categories.map(cat => `
        <button type="button" class="tab" aria-pressed="${cat === activeCategory}" data-cat="${cat}">${cat}</button>
      `).join('');
      tabsEl.querySelectorAll('.tab').forEach(btn => {
        btn.addEventListener('click', () => {
          activeCategory = btn.dataset.cat;
          drawTabs();
          draw();
        });
      });
    }
    drawTabs();
  }

  draw();
}
