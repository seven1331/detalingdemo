const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(read('studio.config.js'), sandbox);
const s = sandbox.window.studio;

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const money = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
const from = value => 'от ' + money(value);
const rows = (items, render) => items.map(render).join('\n');
const phone = s.phoneHref
  ? '<a class="phone" href="' + escape(s.phoneHref) + '">' + escape(s.phone) + '</a>'
  : '<span class="phone">' + escape(s.phone) + '</span>';

const fields = {
  ...Object.fromEntries(Object.entries({ ...s.seo, ...s.images, logo: s.logo, city: s.city, cityIn: s.cityIn,
    brand: s.brand, address: s.address, hours: s.hours, bg: s.theme.bg }).map(([key, value]) => [key, escape(value)])),
  theme: Object.entries(s.theme).map(([key, color]) => '--' + key + ':' + color).join(';'),
  brandLockup: '<a href="#" class="brand" aria-label="' + escape(s.brand) + ' — главная"><img src="' + escape(s.logo) +
    '" width="38" height="38" alt=""><span><strong>' + escape(s.brand) + '</strong><small>' + escape(s.subtitle) + '</small></span></a>',
  marquee: [...s.services.map(i => i.name), s.brand].map(n => '<span>' + escape(n) + '</span>').join(''),
  svcImg: escape(s.services[0].image),
  demoBanner: escape(s.demoBanner),
  photoCredit: escape(s.photoCredit),
  phone,
  services: rows(s.services, item => '<li data-img="' + escape(item.image) + '"><picture class="service-thumb"><source media="(max-width: 720px)" srcset="' +
    escape(item.image) + '"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="" width="96" height="96" loading="lazy" decoding="async"></picture><div><h3>' + escape(item.name) + '</h3><p>' + escape(item.detail) +
    '</p></div><b class="from">' + from(item.price) + '</b><a href="#calculator" data-service="' + escape(item.id) + '" aria-label="Рассчитать стоимость услуги «' +
    escape(item.name) + '»">Рассчитать</a></li>'),
  filters: rows([{ id: 'all', name: 'Все работы' }, ...s.services], item => '<button class="filter" type="button" aria-pressed="' +
    (item.id === 'all') + '" data-filter="' + escape(item.id) + '">' + escape(item.name) + '</button>'),
  works: rows(s.works, item => '<article class="project" data-tags="' + escape(item.tags.join(' ')) + '"><img src="' +
    escape(item.image) + '" alt="' + escape(item.name) + ' в детейлинг-боксе" loading="lazy" decoding="async" width="900" height="600">' +
    '<div class="project-copy"><h3>' + escape(item.name) + '</h3><p>' + escape(item.description) + '</p></div></article>'),
  prices: rows(s.services, item => '<tr><td>' + escape(item.name) + '</td><td>' + from(item.price) + '</td></tr>'),
  packages: rows(s.packages, item => '<tr><td>' + escape(item.name) + '<small>' + escape(item.detail) + '</small></td><td>' +
    from(item.price) + '</td></tr>'),
  classes: rows(s.classes, item => '<option value="' + escape(item.id) + '">' + escape(item.name) + '</option>'),
  options: rows(s.services, item => '<label class="check"><input id="calc-' + escape(item.id) + '" value="' +
    escape(item.id) + '" type="checkbox" name="service"><span>' + escape(item.name) + '</span></label>'),
  estimateFor: s.services.map(item => 'calc-' + item.id).join(' '),
  materials: rows(s.materials, ([term, detail]) => '<div><dt>' + escape(term) + '</dt><dd>' + escape(detail) + '</dd></div>'),
  steps: rows(s.steps, ([name, detail]) => '<li><h3>' + escape(name) + '</h3><p>' + escape(detail) + '</p></li>'),
  reviews: rows(s.reviews, review => '<blockquote><p>«' + escape(review.text) + '»</p><cite>' + escape(review.author) + '</cite></blockquote>')
};

const html = read('template.html').replace(/{{(\w+)}}/g, (_, field) => {
  if (!Object.hasOwn(fields, field)) throw new Error('Unresolved template field: ' + field);
  return fields[field];
});
fs.writeFileSync(path.join(__dirname, 'index.html'), html);

