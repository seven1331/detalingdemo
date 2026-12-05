(() => {
  'use strict';

  const studio = window.studio;
  const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
  const menu = document.querySelector('.menu');
  const navigation = document.querySelector('#navigation');

  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    navigation.classList.toggle('open', open);
  }

  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  navigation.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });


  const stageImg = document.querySelector('#svc-img');
  const rows = [...document.querySelectorAll('.service-list li')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let photoRequest = 0;
  const showService = row => {
    if (row.classList.contains('on')) return;
    rows.forEach(item => item.classList.toggle('on', item === row));
    const request = ++photoRequest;
    const next = new Image();
    next.src = row.dataset.img;
    next.decode().then(() => {
      if (request !== photoRequest) return;
      stageImg.src = row.dataset.img;
      stageImg.getAnimations().forEach(animation => animation.cancel());
      if (!motion.matches) stageImg.animate([{ opacity: .5 }, { opacity: 1 }], { duration: 230 });
    }).catch(() => {});
  };
  rows.forEach(row => {
    row.addEventListener('mouseenter', () => showService(row));
    row.addEventListener('focusin', () => showService(row));
  });
  rows[0].classList.add('on');

  const range = document.querySelector('#comparison-range');
  const comparison = document.querySelector('#comparison-frame');
  range.addEventListener('input', () => {
    range.setAttribute('aria-valuetext', range.value + '% кадра до полировки');
    comparison.style.setProperty('--split', range.value + '%');
  });
  if ('IntersectionObserver' in window) {
    const idle = new IntersectionObserver(items => items.forEach(i => i.target.classList.toggle('off', !i.isIntersecting)));
    document.querySelectorAll('.hero, .calc-result').forEach(el => idle.observe(el));
  }

  const filters = [...document.querySelectorAll('[data-filter]')];
  const projects = [...document.querySelectorAll('.project')];
  const projectsList = document.querySelector('.projects');
  const filterStatus = document.querySelector('#filter-status');
  filters.forEach(button => button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    filters.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    projectsList.classList.toggle('is-filtered', filter !== 'all');
    projects.forEach(project => {
      project.hidden = filter !== 'all' && !project.dataset.tags.split(' ').includes(filter);
      if (!project.hidden) project.classList.add('in');
    });
    filterStatus.textContent = 'Показано работ: ' + projects.filter(project => !project.hidden).length;
  }));

  const classSelect = document.querySelector('#car-class');
  const filmSelect = document.querySelector('#film-package');
  const filmInput = document.querySelector('#calc-film');
  const filmButtons = document.querySelector('.film-buttons');
  const serviceInputs = [...document.querySelectorAll('.check input')];
  const output = document.querySelector('#estimate');
  const display = document.querySelector('#estimate-display');
  const summary = document.querySelector('#estimate-summary');
  const estimateItems = document.querySelector('#estimate-items');
  const basket = estimateItems.parentElement;
  const useEstimate = document.querySelector('#use-estimate');
  let shownAmount = 0;
  let targetAmount = 0;
  let priceFrame = 0;
  let basketAnimation;
  let basketKey;

  function showAmount(amount) {
    display.textContent = (amount ? 'от ' : '') + money.format(amount);
  }

  function animatePrice(amount) {
    if (amount === targetAmount && !motion.matches) return;
    targetAmount = amount;
    cancelAnimationFrame(priceFrame);
    if (motion.matches) {
      shownAmount = amount;
      showAmount(amount);
      return;
    }

    const start = performance.now();
    const from = shownAmount;
    function tick(now) {
      const progress = Math.min(1, Math.max(0, (now - start) / 480));
      const eased = 1 - (1 - progress) ** 3;
      shownAmount = Math.round((from + (amount - from) * eased) / 100) * 100;
      showAmount(shownAmount);
      if (progress < 1) priceFrame = requestAnimationFrame(tick);
    }
    priceFrame = requestAnimationFrame(tick);
  }

  function updateBasket(services, prices) {
    const key = services.map((item, index) => item.id + ':' + prices[index]).join('|');
    if (key === basketKey) return;
    basketKey = key;
    const previousHeight = basket.getBoundingClientRect().height;
    basketAnimation?.cancel();
    estimateItems.hidden = !services.length;
    estimateItems.replaceChildren(...services.map((item, index) => {
      const line = document.createElement('li');
      const name = document.createElement('span');
      const price = document.createElement('span');
      name.textContent = item.name;
      price.textContent = money.format(prices[index]);
      line.append(name, price);
      return line;
    }));
    const height = basket.getBoundingClientRect().height;
    if (!motion.matches && previousHeight !== height) {
      basketAnimation = basket.animate(
        [{ height: previousHeight + 'px' }, { height: height + 'px' }],
        { duration: 380, easing: 'cubic-bezier(.22, 1, .36, 1)' }
      );
    }
  }

  function updateEstimate() {
    const car = studio.classes.find(item => item.id === classSelect.value);
    const chosen = new Set(serviceInputs.filter(input => input.checked).map(input => input.value));
    const filmPackage = studio.filmPackages[filmSelect.value];
    filmSelect.parentElement.hidden = !filmInput.checked;
    const services = studio.services.filter(item => chosen.has(item.id)).map(item =>
      item.id === 'film' && filmPackage ? { ...item, name: filmPackage.name, price: filmPackage.price } : item);
    const prices = services.map(item => Math.round(item.price * car.factor / 100) * 100);
    const amount = prices.reduce((sum, price) => sum + price, 0);
    const total = money.format(amount);
    output.value = services.length ? 'от ' + total : total;
    animatePrice(amount);
    updateBasket(services, prices);
    summary.textContent = services.length
      ? 'Выбрано услуг: ' + services.length + ' · ' + car.name
      : 'Выберите хотя бы одну услугу';
    useEstimate.disabled = !services.length;
    return { car, services, total };
  }

  classSelect.addEventListener('change', updateEstimate);
  filmSelect.addEventListener('change', updateEstimate);
  let activeFilm = 0;
  const chooseFilm = index => {
    activeFilm = index;
    const pack = studio.filmPackages[index];
    document.querySelector('#film-name').textContent = pack.name;
    document.querySelector('#film-detail').textContent = pack.detail;
    document.querySelector('#film-price').textContent = 'от ' + money.format(pack.price);
    filmButtons.querySelectorAll('button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    document.querySelectorAll('.film-car [data-zone]').forEach(zone => {
      zone.classList.toggle('covered', pack.zones.includes(zone.dataset.zone));
    });
    document.querySelector('.film-visual').dispatchEvent(new CustomEvent('film-coverage', { detail: pack.zones }));
  };
  studio.filmPackages.forEach((pack, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'filter';
    button.textContent = pack.name;
    button.addEventListener('click', () => chooseFilm(index));
    filmButtons.append(button);
    filmSelect.add(new Option(pack.name, String(index)));
  });
  chooseFilm(0);
  const filmVisual = document.querySelector('.film-visual');
  const filmViewButtons = [...filmVisual.querySelectorAll('[data-film-view]')];
  const filmTop = filmVisual.querySelector('.film-car');
  const filmThree = filmVisual.querySelector('.film-three');
  const filmViewStatus = filmVisual.querySelector('.film-view-status');
  let loadViewer;
  let requestedView = 'top';

  function showFilmView(view) {
    filmTop.classList.toggle('view-hidden', view === '3d');
    filmThree.hidden = view !== '3d';
    filmViewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filmView === view)));
  }

  filmViewButtons.forEach(button => button.addEventListener('click', async () => {
    requestedView = button.dataset.filmView;
    filmViewStatus.hidden = true;
    if (requestedView === 'top') {
      showFilmView('top');
      return;
    }
    if (!loadViewer) {
      loadViewer = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'film-viewer.js';
        script.onload = () => resolve(window.mountFilmViewer);
        script.onerror = () => { script.remove(); reject(new Error('3D viewer unavailable')); };
        document.head.append(script);
      }).then(mount => mount(filmVisual));
    }
    try {
      const viewer = await loadViewer;
      if (requestedView !== '3d') return;
      showFilmView('3d');
      viewer.setCoverage(studio.filmPackages[activeFilm].zones);
    } catch {
      loadViewer = null;
      if (requestedView !== '3d') return;
      showFilmView('top');
      filmViewStatus.textContent = '3D-схема недоступна. Можно использовать вид сверху.';
      filmViewStatus.hidden = false;
    }
  }));
  document.querySelector('#film-calculate').addEventListener('click', () => {
    filmInput.checked = true;
    filmSelect.value = String(activeFilm);
    updateEstimate();
  });
  serviceInputs.forEach(input => input.addEventListener('change', updateEstimate));
  document.querySelectorAll('[data-service]').forEach(link => link.addEventListener('click', () => {
    const input = serviceInputs.find(item => item.value === link.dataset.service);
    input.checked = true;
    updateEstimate();
  }));


  if (!motion.matches && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js');
    document.querySelectorAll('.hero h1').forEach(h => {
      h.innerHTML = h.innerHTML.split(/<br\s*\/?>/i).map((line, i) => '<span class="ln"><span style="--i:' + i + '">' + line + '</span></span>').join('');
    });
    const mark = selector => document.querySelectorAll(selector).forEach((el, i) => {
      el.classList.add('rv');
      el.style.setProperty('--i', i % 4);
    });
    mark('.section-top, .studio-layout dl > div, .steps li, .price-layout caption');
    document.querySelectorAll('.project').forEach((el, i) => { el.classList.add('rv'); el.style.setProperty('--i', i); });
    const seen = new IntersectionObserver(items => items.forEach(item => {
      if (!item.isIntersecting) return;
      item.target.classList.add('in');
      seen.unobserve(item.target);
    }), { threshold: .15 });
    document.querySelectorAll('.rv').forEach(el => seen.observe(el));

    const header = document.querySelector('.site-header');
    addEventListener('scroll', () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      header.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : '0');
    }, { passive: true });

  }

  const selection = document.querySelector('#booking-selection');
  const form = document.querySelector('#booking-form');
  const status = document.querySelector('#form-status');
  const phone = form.elements.phone;
  const name = form.elements.name;
  const carInput = form.elements.car;

  const phoneDigits = value => value.replace(/\D/g, '');

  function formatPhone() {
    const raw = phone.value;
    const allDigits = phoneDigits(raw);
    const prefixLength = allDigits.length > 10 && /^\s*\+?[78]/.test(raw) ? 1 : 0;
    const digits = allDigits.slice(prefixLength, prefixLength + 10);
    const beforeCaret = Math.max(0, phoneDigits(raw.slice(0, phone.selectionStart)).length - prefixLength);
    const area = digits.slice(0, 3);
    const exchange = digits.slice(3, 6);
    const third = digits.slice(6, 8);
    const last = digits.slice(8);
    const formatted = (area ? '(' + area : '') +
      (exchange ? ') ' + exchange : '') +
      (third ? '-' + third : '') +
      (last ? '-' + last : '');
    if (formatted === raw) return;

    phone.value = formatted;
    if (document.activeElement === phone) {
      const positions = [...formatted.matchAll(/\d/g)];
      const caret = beforeCaret > 0 ? (positions[Math.min(beforeCaret, positions.length) - 1]?.index ?? -1) + 1 : 0;
      phone.setSelectionRange(caret, caret);
    }
  }

  phone.addEventListener('input', formatPhone);
  phone.addEventListener('change', () => {
    formatPhone();
    validateForm();
  });
  phone.addEventListener('paste', event => {
    const digits = phoneDigits(event.clipboardData?.getData('text') || '');
    if (!/^(?:[78]\d{10}|\d{10})$/.test(digits)) return;
    event.preventDefault();
    phone.value = digits;
    phone.dispatchEvent(new Event('input', { bubbles: true }));
  });
  phone.addEventListener('beforeinput', event => {
    const { selectionStart: caret, selectionEnd } = phone;
    const backward = event.inputType === 'deleteContentBackward';
    const forward = event.inputType === 'deleteContentForward';
    if (!event.cancelable || caret !== selectionEnd || (!backward && !forward)) return;
    const neighbor = backward ? caret - 1 : caret;
    if (!phone.value[neighbor] || /\d/.test(phone.value[neighbor])) return;

    const direction = backward ? -1 : 1;
    let digit = neighbor + direction;
    while (phone.value[digit] && !/\d/.test(phone.value[digit])) digit += direction;
    if (!phone.value[digit]) return;

    event.preventDefault();
    phone.setRangeText('', backward ? digit : caret, backward ? caret : digit + 1, 'start');
    phone.dispatchEvent(new Event('input', { bubbles: true }));
  });

  const clearStatus = () => { status.hidden = true; };
  useEstimate.addEventListener('click', () => {
    const { car, services, total } = updateEstimate();
    selection.textContent = car.name + ' · ' + services.map(item => item.name).join(', ') + ' · от ' + total;
    selection.hidden = false;
    clearStatus();
    window.location.hash = 'booking';
    name.focus({ preventScroll: true });
  });

  function validateForm() {
    const validPhone = phoneDigits(phone.value).length === 10;
    phone.setCustomValidity(!phone.value || validPhone ? '' : 'Введите 10 цифр после +7.');
    name.setCustomValidity(!name.value || name.value.trim().length >= 2 ? '' : 'Введите имя из двух или более символов.');
    carInput.setCustomValidity(!carInput.value || carInput.value.trim().length >= 2 ? '' : 'Укажите марку или модель автомобиля.');
  }

  form.addEventListener('input', () => {
    clearStatus();
    validateForm();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    validateForm();
    if (!form.reportValidity()) return;
    status.textContent = 'Данные прошли проверку. Заявка не отправлена: это демонстрационная форма.';
    status.hidden = false;
  });
  window.addEventListener('pageshow', updateEstimate);
  updateEstimate();
  formatPhone();
  validateForm();

})();

