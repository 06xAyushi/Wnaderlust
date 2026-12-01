const search = document.querySelector('#search');
const grid = document.querySelector('#grid');
const categoryBar = document.querySelector('#categories');
const heading = document.querySelector('#heading');
const count = document.querySelector('#count');
const explore = document.querySelector('#explore');
const saved = document.querySelector('#saved');
const dialog = document.querySelector('#details');
const booking = document.querySelector('#booking');
const status = document.querySelector('#booking-status');
const quote = document.querySelector('#quote');
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const localToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());

let stays = [];
let activeCategory = 'All stays';
let savedOnly = false;
let destination = '';
let guests = 1;
let selectedStay;
let favoriteIds = new Set();
try {
  const stored = JSON.parse(localStorage.getItem('wanderlust-favorites') || '[]');
  if (Array.isArray(stored)) favoriteIds = new Set(stored);
} catch {
  // Favorites still work for the current page when browser storage is unavailable.
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
}

function render() {
  explore.setAttribute('aria-pressed', String(!savedOnly));
  saved.setAttribute('aria-pressed', String(savedOnly));
  heading.textContent = savedOnly ? 'Saved stays' : 'Explore stays';
  for (const button of categoryBar.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.category === activeCategory));
  }
  const matches = stays.filter(stay =>
    (!savedOnly || favoriteIds.has(stay.id)) &&
    (activeCategory === 'All stays' || stay.category === activeCategory) &&
    (stay.location + ' ' + stay.name).toLowerCase().includes(destination) &&
    stay.guests >= guests
  );

  count.textContent = matches.length + (matches.length === 1 ? ' stay' : ' stays');
  grid.replaceChildren(...matches.map(card));
  if (!matches.length) {
    grid.append(element('p', 'empty', savedOnly
      ? 'No saved stays match these filters. You can save a stay using its heart button.'
      : 'No stays match this search. Try a different destination, category or guest count.'));
  }
}

function card(stay) {
  const article = element('article', 'card', '');
  const photo = element('div', 'photo', '');
  const image = element('img', '', '');
  image.src = '/images/' + stay.id + '.webp';
  image.alt = stay.name;
  image.loading = 'lazy';
  const open = element('button', 'open-card', '');
  open.setAttribute('aria-label', 'View ' + stay.name);
  open.addEventListener('click', () => showStay(stay));

  const favorite = element('button', 'favorite', favoriteIds.has(stay.id) ? '♥' : '♡');
  favorite.setAttribute('aria-label', 'Save ' + stay.name);
  favorite.setAttribute('aria-pressed', String(favoriteIds.has(stay.id)));
  favorite.addEventListener('click', () => {
    if (favoriteIds.has(stay.id)) favoriteIds.delete(stay.id);
    else favoriteIds.add(stay.id);
    try { localStorage.setItem('wanderlust-favorites', JSON.stringify([...favoriteIds])); } catch {}
    if (savedOnly) {
      render();
      saved.focus();
      return;
    }
    favorite.textContent = favoriteIds.has(stay.id) ? '♥' : '♡';
    favorite.setAttribute('aria-pressed', String(favoriteIds.has(stay.id)));
  });

  photo.append(image, element('span', 'category-label', stay.category));
  const titleLine = element('div', 'card-title', '');
  titleLine.append(element('h3', '', stay.name), element('span', 'rating', '★ ' + stay.rating.toFixed(2)));
  const price = element('p', 'price', '');
  price.append(element('strong', '', money.format(stay.price)), ' / night');
  article.append(photo, titleLine, element('p', 'location', stay.location), price, open, favorite);
  return article;
}

function showStay(stay) {
  selectedStay = stay;
  const image = document.querySelector('#stay-img');
  image.src = '/images/' + stay.id + '.webp';
  image.alt = stay.name;
  document.querySelector('#stay-title').textContent = stay.name;
  document.querySelector('#stay-location').textContent = stay.location;
  document.querySelector('#stay-description').textContent = stay.description;
  document.querySelector('#stay-price').textContent = money.format(stay.price) + ' per night · Up to ' + stay.guests + ' guests';
  booking.reset();
  booking.elements.checkIn.min = localToday();
  booking.elements.checkOut.min = localToday();
  booking.elements.guests.replaceChildren(...Array.from({ length: stay.guests }, (_, index) => new Option(index + 1)));
  booking.elements.guests.value = guests;
  quote.textContent = '';
  status.textContent = '';
  dialog.showModal();
}

booking.addEventListener('input', () => {
  const { checkIn, checkOut } = booking.elements;
  const nights = (checkOut.valueAsNumber - checkIn.valueAsNumber) / 86400000;
  quote.textContent = Number.isInteger(nights) && nights > 0 && nights <= 30
    ? nights + (nights === 1 ? ' night · ' : ' nights · ') + money.format(selectedStay.price * nights)
    : '';
  status.textContent = '';
});

booking.addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(booking);
  const button = booking.querySelector('button');
  button.disabled = true;
  status.textContent = 'Saving your reservation…';
  try {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stayId: selectedStay.id,
        checkIn: form.get('checkIn'),
        checkOut: form.get('checkOut'),
        guests: Number(form.get('guests'))
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    status.textContent = 'Demo stay reserved · ' + money.format(result.total) + ' · Reference ' + result.id.slice(0, 8).toUpperCase();
  } catch (error) {
    status.textContent = error.message || 'Could not save the reservation.';
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#close').addEventListener('click', () => dialog.close());
search.addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(search);
  destination = form.get('destination').trim().toLowerCase();
  guests = Number(form.get('guests'));
  render();
});

function switchView(showSaved) {
  savedOnly = showSaved;
  activeCategory = 'All stays';
  search.reset();
  destination = '';
  guests = 1;
  render();
}

explore.addEventListener('click', () => switchView(false));
saved.addEventListener('click', () => switchView(true));

async function loadStays() {
  const response = await fetch('/api/stays');
  if (!response.ok) throw new Error('Could not fetch stays.');
  stays = await response.json();
  const icons = ['✦', '⌂', '☼', '◇', '△', '≈', '◉'];
  const categories = ['All stays', ...new Set(stays.map(stay => stay.category))];
  categories.forEach((category, index) => {
    const button = element('button', '', '');
    const icon = element('span', 'category-icon', icons[index] || '✦');
    icon.setAttribute('aria-hidden', 'true');
    button.append(icon, category);
    button.dataset.category = category;
    button.addEventListener('click', () => {
      activeCategory = category;
      render();
    });
    categoryBar.append(button);
  });
  render();
}
loadStays().catch(() => { count.textContent = 'Could not load stays. Refresh to try again.'; });
