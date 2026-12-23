// Shared configuration & UI helpers for startupmentor.club (A Delhi Angel Network Founder Venture)

const PRICING = {
  online: 999,
  irl: 4999
};

const MENTOR = {
  id: 'raushan-kumar',
  name: 'Raushan Kumar',
  role: 'Startup Mentor · Founder, Delhi Angel Network · Startup India, IIT Delhi, IIM & NASSCOM Mentor',
  stats: '1,500+ Founders Guided · 3,500+ One to One Sessions',
  bio: 'Angel syndication lead and ecosystem mentor across Startup India, IIT Delhi, IIMs, NASSCOM, DTU, and Amity. Advises founders from day-one idea to IPO readiness.',
  photo: 'assets/raushan-speaking.jpg',
  calendlyUrl: 'https://calendly.com/delhiangelnetwork/meeting-with-mr-raushan-kumar-by-delhi-angel-network?hide_event_type_details=1&hide_gdpr_banner=1'
};

const FOCUS_AREAS = [
  {
    tag: '01 · MENTORSHIP',
    title: 'Startup Mentorship',
    desc: 'One-to-one mentorship, founder guidance, idea validation and business strategy.',
    href: 'service-startup-mentorship.html'
  },
  {
    tag: '02 · ADVISORY',
    title: 'Business Advisory',
    desc: 'Business plans, feasibility studies, financial modelling and company valuation.',
    href: 'service-business-advisory.html'
  },
  {
    tag: '03 · REGISTRATION',
    title: 'Startup Registration',
    desc: 'Company incorporation, DPIIT recognition assistance, MSME and compliance support.',
    href: 'service-startup-registration.html'
  },
  {
    tag: '04 · FUNDING',
    title: 'Funding & Investor Readiness',
    desc: 'Pitch deck development, fundraising strategy and investor connect.',
    href: 'service-funding-readiness.html'
  },
  {
    tag: '05 · GROWTH',
    title: 'Marketing & Business Growth',
    desc: 'Branding, digital marketing, lead generation and go-to-market strategy.',
    href: 'service-marketing-growth.html'
  },
  {
    tag: '06 · TECH & AI',
    title: 'Technology Solutions',
    desc: 'Website development, mobile applications and AI-powered business solutions.',
    href: 'service-technology-solutions.html'
  },
  {
    tag: '07 · LEADERSHIP',
    title: 'Founder Development',
    desc: 'Founder grooming, leadership development, expert sessions and networking.',
    href: 'service-founder-development.html'
  },
  {
    tag: '08 · COMMUNITY',
    title: 'Startup Community',
    desc: 'Connecting entrepreneurs, mentors, experts, industry professionals and ecosystem partners.',
    href: 'service-startup-community.html'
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

// Render Raushan Kumar's 4 advisory focus cards (no upfront pricing)
function renderFocusAreas(containerId) {
  const grid = document.getElementById(containerId);
  if (!grid) return;

  grid.innerHTML = FOCUS_AREAS.map((area, idx) => `
    <article class="mc anim-card" style="--stagger:${idx * 75}ms;">
      <div class="mc-top" style="border-bottom:1px solid var(--rule); padding:1rem 1.2rem; display:flex; justify-content:space-between; align-items:center;">
        <span class="mc-tag" style="position:static;">${area.tag}</span>
        <span class="mono" style="color:var(--ink-soft); font-size:0.72rem;">ONE TO ONE SESSION</span>
      </div>
      <div class="mc-body">
        <h3>${area.title}</h3>
        <div class="mc-role">With Raushan Kumar</div>
        <p class="mc-bio">${area.desc}</p>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <a class="btn sm" href="book.html?topic=${encodeURIComponent(area.title)}">Book One to One →</a>
          <a class="btn sm out" href="${area.href || 'services.html'}">Details</a>
        </div>
      </div>
    </article>
  `).join('');
}

// DAN-inspired Shell: Sliding Nav Track, Circular Mobile Sheet, 5-Slot Bottom Dock, Progress & Kinetic Animations
document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mq = matchMedia('(max-width: 1024px)');
  const basePrefix = location.pathname.includes('/blog/') ? '../' : '';
  const loc = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const isHome = !basePrefix && (loc === 'index.html' || loc === '' || loc === '/');

  const topHeader = document.querySelector('header.top');
  const menuBtn = document.getElementById('nav-toggle');
  const nav = document.getElementById('nav');
  const prog = document.getElementById('prog');

  // 1. Sliding Indicator on Desktop Nav (.track .ind)
  if (nav) {
    const ind = nav.querySelector('.ind');
    const topLinks = Array.from(nav.children).map(el => el.classList.contains('nav-dd') ? el.querySelector(':scope > a') : (el.tagName === 'A' ? el : null)).filter(Boolean);
    const activeLink = topLinks.find(a => a.hasAttribute('aria-current')) || topLinks[0];

    function moveInd(target) {
      if (!ind) return;
      topLinks.forEach(a => a.classList.toggle('on', a === target));
      if (!target || mq.matches) {
        ind.style.opacity = '0';
        return;
      }
      const left = target.parentElement.classList.contains('nav-dd') ? target.parentElement.offsetLeft : target.offsetLeft;
      ind.style.opacity = '1';
      ind.style.width = target.offsetWidth + 'px';
      ind.style.transform = 'translateX(' + left + 'px)';
    }

    nav.addEventListener('pointerover', (e) => {
      const dd = e.target.closest('.nav-dd');
      if (dd) {
        const trigger = dd.querySelector(':scope > a');
        if (trigger) moveInd(trigger);
        return;
      }
      const a = e.target.closest('a');
      if (a && topLinks.includes(a)) moveInd(a);
    });
    nav.addEventListener('pointerleave', () => moveInd(activeLink));
    nav.addEventListener('focusin', (e) => {
      const dd = e.target.closest('.nav-dd');
      if (dd) {
        const trigger = dd.querySelector(':scope > a');
        if (trigger) moveInd(trigger);
        return;
      }
      const a = e.target.closest('a');
      if (a && topLinks.includes(a)) moveInd(a);
    });
    moveInd(activeLink);
    window.addEventListener('resize', () => moveInd(activeLink));
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => moveInd(activeLink));
    }
  }

  // 2. Mobile Circular-Reveal Menu Sheet (.msheet)
  function closeSheet() {
    root.classList.remove('nav-open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }

  const sheet = document.createElement('div');
  sheet.className = 'msheet';
  sheet.id = 'msheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Navigation Menu');

  const isServicePage = loc === 'services.html' || loc === 'programme.html' || loc.startsWith('service-');
  const navItems = [
    { href: `${basePrefix}index.html`, label: 'Home', active: isHome },
    { href: `${basePrefix}mentors.html`, label: 'The Mentor', active: loc === 'mentors.html' },
    {
      href: `${basePrefix}services.html`,
      label: 'Services',
      active: isServicePage,
      sub: [
        { href: `${basePrefix}service-startup-mentorship.html`, label: 'Startup Mentorship' },
        { href: `${basePrefix}service-business-advisory.html`, label: 'Business Advisory' },
        { href: `${basePrefix}service-startup-registration.html`, label: 'Startup Registration' },
        { href: `${basePrefix}service-funding-readiness.html`, label: 'Funding & Investor' },
        { href: `${basePrefix}service-marketing-growth.html`, label: 'Marketing & Growth' },
        { href: `${basePrefix}service-technology-solutions.html`, label: 'Tech & AI' },
        { href: `${basePrefix}service-founder-development.html`, label: 'Founder Dev' },
        { href: `${basePrefix}service-startup-community.html`, label: 'Community' }
      ]
    },
    { href: `${basePrefix}about.html`, label: 'About', active: loc === 'about.html' },
    { href: `${basePrefix}contact.html`, label: 'Contact', active: loc === 'contact.html' }
  ];

  sheet.innerHTML =
    `<ol>` +
      navItems.map(item =>
        `<li><a href="${item.href}"${item.active ? ' aria-current="page"' : ''}>${item.label}</a>${
          item.sub
            ? '<div class="msheet-sub">' + item.sub.map(s => `<a href="${s.href}">${s.label}</a>`).join('') + '</div>'
            : ''
        }</li>`
      ).join('') +
    `</ol>` +
    `<div class="mf">` +
      `<div class="mph">` +
        `<img src="${basePrefix}assets/about2.jpg" alt="One to One mentorship session" loading="lazy">` +
        `<img src="${basePrefix}assets/amity.jpg" alt="Founder workshop" loading="lazy">` +
        `<img src="${basePrefix}assets/dtu.jpg" alt="Delhi startup pitch room" loading="lazy">` +
      `</div>` +
      `<a class="btn" href="${basePrefix}book.html">Book a One to One session →</a>` +
      `<div class="msheet-links">` +
        `<a href="mailto:Info@startupmentor.club">Info@startupmentor.club</a>` +
        `<a href="tel:+919716382612">+91 97163 82612</a>` +
        `<a href="${basePrefix}blogs.html">Blogs</a>` +
        `<a href="${basePrefix}privacy-policy.html">Privacy Policy</a>` +
        `<a href="${basePrefix}about.html#dan">Delhi Angel Network</a>` +
      `</div>` +
      `<p class="ma">Startup Mentor Club · Operated by PUNPUN Services LLP</p>` +
    `</div>`;

  document.body.appendChild(sheet);

  if (menuBtn) {
    menuBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const open = root.classList.toggle('nav-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  sheet.addEventListener('click', (e) => {
    if (e.target === sheet || e.target.closest('a')) closeSheet();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
  });
  mq.addEventListener('change', () => {
    if (!mq.matches) closeSheet();
  });

  // 3. Mobile 5-Slot Floating Bottom Dock (.mdock)
  const dockIcons = {
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>',
    mentor: '<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0114 0"/>',
    book: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/>',
    plan: '<path d="M12 3l8 4.5-8 4.5-8-4.5L12 3z"/><path d="M4 12l8 4.5 8-4.5"/><path d="M4 16.5L12 21l8-4.5"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
  };

  const dock = document.createElement('nav');
  dock.className = 'mdock';
  dock.setAttribute('aria-label', 'Quick actions');
  dock.innerHTML =
    `<a href="${isHome ? '#top' : `${basePrefix}index.html`}" class="${isHome ? 'on' : ''}" data-dock="home"><svg viewBox="0 0 24 24" aria-hidden="true">${dockIcons.home}</svg>Home</a>` +
    `<a href="${basePrefix}mentors.html" class="${loc === 'mentors.html' ? 'on' : ''}" data-dock="mentor"><svg viewBox="0 0 24 24" aria-hidden="true">${dockIcons.mentor}</svg>Mentor</a>` +
    `<a href="${basePrefix}book.html" class="go${loc === 'book.html' ? ' on' : ''}" data-dock="book"><span class="orb"><svg viewBox="0 0 24 24" aria-hidden="true">${dockIcons.book}</svg></span><em>One to One</em></a>` +
    `<a href="${basePrefix}services.html" class="${isServicePage ? 'on' : ''}" data-dock="services"><svg viewBox="0 0 24 24" aria-hidden="true">${dockIcons.plan}</svg>Services</a>` +
    `<a href="${basePrefix}contact.html" class="${loc === 'contact.html' ? 'on' : ''}" data-dock="contact"><svg viewBox="0 0 24 24" aria-hidden="true">${dockIcons.about}</svg>Contact</a>`;
  document.body.appendChild(dock);

  dock.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#top"]');
    if (!a) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: rm ? 'auto' : 'smooth' });
  });

  // 4. Desktop Circular Scroll-Progress Back-to-Top Button (.totop)
  const toTop = document.createElement('button');
  toTop.className = 'totop';
  toTop.type = 'button';
  toTop.setAttribute('aria-label', 'Back to top');
  toTop.innerHTML =
    '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" class="t"/><circle cx="22" cy="22" r="20" class="p" id="tp"/></svg><span>↑</span>';
  document.body.appendChild(toTop);

  const tp = toTop.querySelector('#tp');
  if (tp) tp.style.strokeDasharray = '125.7';
  toTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: rm ? 'auto' : 'smooth' });
  });

  // 5. Unified Scroll Handler (Header Progress, Mobile Auto-Hide, Back-to-Top Ring)
  let lastY = window.scrollY;
  let scrollTick = false;

  function updateScroll() {
    scrollTick = false;
    const y = window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0;

    document.body.classList.toggle('sc', y > 32);
    if (prog) prog.style.transform = `scaleX(${ratio})`;
    if (tp) tp.style.strokeDashoffset = String(125.7 * (1 - ratio));
    toTop.classList.toggle('v', y > 260);

    if (mq.matches && topHeader) {
      if (y > 130 && y > lastY + 5 && !root.classList.contains('nav-open')) {
        topHeader.classList.add('hide');
      } else if (y < lastY - 5 || y < 90) {
        topHeader.classList.remove('hide');
      }
    } else if (topHeader) {
      topHeader.classList.remove('hide');
    }
    lastY = y;
  }

  window.addEventListener('scroll', () => {
    if (!scrollTick) {
      scrollTick = true;
      requestAnimationFrame(updateScroll);
    }
  }, { passive: true });
  updateScroll();

  // 6. Scroll Reveal + Staggered Card Cascades + Animated Stat Counters
  const revealTargets = Array.from(document.querySelectorAll('[data-reveal]'));
  const cardGroups = document.querySelectorAll('.expect-grid, .phase-grid, .bento, .gal, .revs, .kpis, .faq-list');
  cardGroups.forEach(group => {
    Array.from(group.children).forEach((child, idx) => {
      if (!child.classList.contains('anim-card')) {
        child.classList.add('anim-card');
      }
      child.style.setProperty('--stagger', `${Math.min(idx, 6) * 70}ms`);
    });
  });

  const allAnimCards = Array.from(document.querySelectorAll('.anim-card'));
  const allReveals = [...revealTargets, ...allAnimCards];

  if ('IntersectionObserver' in window && allReveals.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.02, rootMargin: '0px 0px 40px 0px' });
    allReveals.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.98) {
        el.classList.add('in');
      } else {
        io.observe(el);
      }
    });
  } else {
    allReveals.forEach(el => el.classList.add('in'));
  }

  // Animated Counters ([data-count])
  const countEls = Array.from(document.querySelectorAll('[data-count]'));
  if (countEls.length) {
    function runCount(el) {
      if (el.dataset.counted) return;
      el.dataset.counted = '1';
      const target = parseFloat(el.dataset.count || '0');
      const prefix = el.dataset.prefix || '';
      const suffix = el.dataset.suffix || '';
      const decimals = (el.dataset.count || '').includes('.') ? 1 : 0;
      const t0 = performance.now();
      (function tick(now) {
        const k = rm ? 1 : Math.min(1, (now - t0) / 1400);
        const eased = 1 - Math.pow(1 - k, 4);
        const val = target * eased;
        el.textContent = prefix + (decimals ? val.toFixed(decimals) : Math.round(val).toLocaleString('en-IN')) + suffix;
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    }

    if ('IntersectionObserver' in window) {
      const cio = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            runCount(e.target);
            cio.unobserve(e.target);
          }
        });
      }, { threshold: 0.2 });
      countEls.forEach(el => cio.observe(el));
    } else {
      countEls.forEach(runCount);
    }
  }

  // 7. Magnetic Hover on Desktop Buttons (.btn)
  if (!rm && matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.btn').forEach(btn => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = ((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1);
        const dy = ((e.clientY - r.top - r.height / 2) * 0.22).toFixed(1);
        btn.style.translate = `${dx}px ${dy}px`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.translate = '';
      });
    });
  }
});
