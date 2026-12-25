const root = document.documentElement;

// Text that the script itself puts on the page, by the page's language
const strings = {
  en: {
    lightMode: 'Switch to light mode',
    darkMode: 'Switch to dark mode',
    readMore: 'Read more',
    showLess: 'Show less'
  },
  uk: {
    lightMode: 'Увімкнути світлу тему',
    darkMode: 'Увімкнути темну тему',
    readMore: 'Читати далі',
    showLess: 'Згорнути'
  }
};
const text = strings[root.lang] || strings.en;

const toggle = document.querySelector('[data-theme-toggle]');
const year = document.getElementById('year');
const brandLink = document.querySelector('.brand');

const navLinks = [...document.querySelectorAll('.main-nav a[href^="#"]')];
const sections = navLinks
  .map(link => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);

const reveals = [...document.querySelectorAll('.reveal')];

let theme =
  localStorage.getItem('theme') ||
  (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

root.setAttribute('data-theme', theme);

function renderToggle() {
  if (!toggle) return;

  toggle.setAttribute(
    'aria-label',
    theme === 'dark' ? text.lightMode : text.darkMode
  );

  toggle.innerHTML = theme === 'dark' ? '☀' : '☾';
}

renderToggle();

toggle?.addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  renderToggle();
});

if (year) {
  year.textContent = new Date().getFullYear();
}

function clearActiveStates() {
  navLinks.forEach(link => link.removeAttribute('aria-current'));
  brandLink?.removeAttribute('aria-current');
}

function setActiveHero() {
  clearActiveStates();
  brandLink?.setAttribute('aria-current', 'true');
}

function setActiveNav(id) {
  clearActiveStates();

  navLinks.forEach(link => {
    if (link.getAttribute('href') === `#${id}`) {
      link.setAttribute('aria-current', 'true');
    }
  });
}

// A section chosen by a click stays highlighted until the page is scrolled away
// from where the click took it. Position alone can't tell the last sections
// apart, because on tall screens they are all visible at the bottom of the page.
let pinnedId = null;
let pinnedY = null;
let pinTimer = 0;

function hasReachedPin() {
  const atBottom =
    window.innerHeight + window.scrollY >= root.scrollHeight - 2;
  const offset = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
  const top = document.getElementById(pinnedId).getBoundingClientRect().top;

  return Math.abs(top - offset) <= 2 || (atBottom && top >= offset);
}

// Runs once scrolling pauses. A pause before the section is reached may just be
// a slow browser, so that takes longer to count as the end of the scroll.
function settlePin() {
  clearTimeout(pinTimer);
  pinTimer = setTimeout(() => {
    pinnedY = window.scrollY;
  }, hasReachedPin() && document.readyState === 'complete' ? 150 : 1000);
}

function pinActiveNav(id) {
  pinnedId = id;
  pinnedY = null;
  setActiveNav(id);
  settlePin();
}

function unpinActiveNav() {
  clearTimeout(pinTimer);
  pinnedId = null;
  pinnedY = null;
}

function updateActiveNav() {
  if (pinnedId) {
    // Still travelling to the clicked section
    if (pinnedY === null) {
      settlePin();
      return;
    }

    if (Math.abs(window.scrollY - pinnedY) <= 2) return;
    unpinActiveNav();
  }

  const topThreshold = 80;
  const reachedTop = window.scrollY <= topThreshold;

  if (reachedTop) {
    setActiveHero();
    return;
  }

  const reachedBottom =
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;

  if (reachedBottom) {
    setActiveNav('contact');
    return;
  }

  const viewportCenter = window.innerHeight * 0.5;
  let currentSection = null;
  let closestDistance = Infinity;

  sections.forEach(section => {
    const rect = section.getBoundingClientRect();
    const sectionCenter = rect.top + rect.height * 0.5;
    const distance = Math.abs(sectionCenter - viewportCenter);

    if (distance < closestDistance) {
      closestDistance = distance;
      currentSection = section;
    }
  });

  if (currentSection) {
    setActiveNav(currentSection.id);
  }
}

document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#"]');
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;

  const id = link.getAttribute('href').slice(1);
  if (sections.some(section => section.id === id)) {
    pinActiveNav(id);
  } else {
    unpinActiveNav();
  }
});

// Scrolling by hand on the way to a clicked section cancels the pin
['wheel', 'touchmove'].forEach(type => {
  window.addEventListener(type, () => {
    if (pinnedId && pinnedY === null) unpinActiveNav();
  }, { passive: true });
});

window.addEventListener('scroll', updateActiveNav, { passive: true });
window.addEventListener('resize', updateActiveNav);
window.addEventListener('load', updateActiveNav);

updateActiveNav();

// Opened with a link to a section, such as from a project page. A reload keeps
// the old scroll position instead, so it doesn't count.
const linkedId = window.location.hash.slice(1);
const navigation = performance.getEntriesByType('navigation')[0];

if (
  sections.some(section => section.id === linkedId) &&
  (!navigation || navigation.type === 'navigate')
) {
  pinActiveNav(linkedId);
}

// Switching language opens the same section in the other version
document.querySelector('[data-lang-link]')?.addEventListener('click', e => {
  const current = navLinks.find(link => link.hasAttribute('aria-current'));
  e.currentTarget.hash = current ? current.hash : '';
});

const revealObserver = new IntersectionObserver(
  (entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1 }
);

reveals.forEach(node => revealObserver.observe(node));

const track = document.querySelector('.recommendations-track');

if (track) {
  const controls = document.querySelector('.carousel-controls');
  const prev = document.querySelector('[data-carousel-prev]');
  const next = document.querySelector('[data-carousel-next]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function updateCarousel() {
    const maxScroll = track.scrollWidth - track.clientWidth;
    controls.hidden = maxScroll <= 2;
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= maxScroll - 2;
  }

  // Move by as many whole cards as fit in view
  function moveCarousel(direction) {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = track.firstElementChild.offsetWidth + gap;
    const count = Math.max(1, Math.floor((track.clientWidth + gap) / step));

    track.scrollBy({
      left: direction * count * step,
      behavior: reducedMotion.matches ? 'auto' : 'smooth'
    });
  }

  let quotesExpanded = false;

  // Show "Read more" only on quotes that are too long for a small card
  function updateQuotes() {
    const reference = track.querySelector('[data-height-reference]');
    // The full text height, even while the quote is shortened
    const maxHeight = reference ? reference.scrollHeight : Infinity;
    track.style.setProperty('--expanded-height', `${maxHeight}px`);

    track.querySelectorAll('.recommendation').forEach(card => {
      const quote = card.querySelector('.recommendation-quote');
      const more = card.querySelector('.recommendation-more');

      quote.classList.remove('is-scrollable');
      quote.classList.add('is-clamped');
      // Measure while shortened, because expanded cards stretch short quotes
      const fullHeight = quote.scrollHeight;
      more.hidden = fullHeight <= quote.clientHeight + 2;
      quote.classList.toggle('is-clamped', !more.hidden && !quotesExpanded);

      // Expanded quotes taller than the reference scroll inside their card
      const scrollable = quotesExpanded && fullHeight > maxHeight + 2;
      quote.classList.toggle('is-scrollable', scrollable);
      if (scrollable) {
        quote.tabIndex = 0;
      } else {
        quote.removeAttribute('tabindex');
        quote.scrollTop = 0;
        quote.classList.remove('is-at-end');
      }

      more.setAttribute('aria-expanded', String(quotesExpanded));
      more.textContent = quotesExpanded ? text.showLess : text.readMore;
    });
  }

  // One click expands or collapses every quote
  track.addEventListener('click', e => {
    const more = e.target.closest('.recommendation-more');
    if (!more) return;

    const top = more.getBoundingClientRect().top;
    quotesExpanded = !quotesExpanded;
    updateQuotes();
    // Collapsing shortens the page, so keep the clicked button in place
    if (!quotesExpanded) {
      window.scrollBy({
        top: more.getBoundingClientRect().top - top,
        behavior: 'instant'
      });
    }

    // Nothing to travel to, so the pin counts from here
    pinActiveNav('recommendations');
    clearTimeout(pinTimer);
    // The page may have just become too short for the current scroll position
    pinnedY = Math.min(window.scrollY, root.scrollHeight - window.innerHeight);
  });

  // Scroll events don't bubble, so catch the quotes' own scrolling on the way down
  track.addEventListener('scroll', e => {
    const quote = e.target;
    if (!quote.classList.contains('recommendation-quote')) return;

    quote.classList.toggle(
      'is-at-end',
      quote.scrollTop + quote.clientHeight >= quote.scrollHeight - 2
    );
  }, { capture: true, passive: true });

  prev.addEventListener('click', () => moveCarousel(-1));
  next.addEventListener('click', () => moveCarousel(1));
  track.addEventListener('scroll', updateCarousel, { passive: true });

  function refreshRecommendations() {
    updateQuotes();
    updateCarousel();
  }

  window.addEventListener('resize', refreshRecommendations);
  window.addEventListener('load', refreshRecommendations);
  refreshRecommendations();
}

const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxClose = document.getElementById('lightbox-close');

if (lightbox && lightboxImg && lightboxClose) {
  document.querySelectorAll('.lightbox-trigger').forEach(trigger => {
    trigger.addEventListener('click', e => {
      e.preventDefault();

      const img = trigger.querySelector('img');
      lightboxImg.src = trigger.dataset.src;
      lightboxImg.alt = img ? img.alt : '';

      lightbox.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    });
  });

  function closeLightbox() {
    lightbox.classList.remove('is-open');
    lightboxImg.src = '';
    lightboxImg.alt = '';
    document.body.style.overflow = '';
  }

  lightboxClose.addEventListener('click', closeLightbox);

  lightbox.addEventListener('click', e => {
    if (e.target === lightbox) {
      closeLightbox();
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && lightbox.classList.contains('is-open')) {
      closeLightbox();
    }
  });
}