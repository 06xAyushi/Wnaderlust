const search = document.querySelector('#search');
const grid = document.querySelector('#grid');
const categoryBar = document.querySelector('#categories');
const heading = document.querySelector('#heading');
const count = document.querySelector('#count');
const explore = document.querySelector('#explore');
const saved = document.querySelector('#saved');
const savedLabel = document.querySelector('#saved-label');
const dialog = document.querySelector('#details');
const booking = document.querySelector('#booking');
const statusEl = document.querySelector('#booking-status');
const quote = document.querySelector('#quote');
const dialogFavorite = document.querySelector('#dialog-favorite');
const reservedList = document.querySelector('#reserved-list');
const prevPhotoBtn = document.querySelector('#prev-photo');
const nextPhotoBtn = document.querySelector('#next-photo');
const photoCounter = document.querySelector('#photo-counter');
const stayThumbs = document.querySelector('#stay-thumbs');

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const localToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());

let stays = [];
let activeCategory = 'All stays';
let savedOnly = false;
let destination = '';
let guests = 1;
let selectedStay = null;
let activePhotoIndex = 0;
let favoriteIds = new Set();

try {
  const stored = JSON.parse(localStorage.getItem('wanderlust-favorites') || '[]');
  if (Array.isArray(stored)) favoriteIds = new Set(stored);
} catch {
  // Favorites still work for the current session when browser storage is unavailable.
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function addDays(isoDate, days) {
  const stamp = Date.parse(isoDate + 'T00:00:00Z');
  if (!Number.isFinite(stamp)) return localToday();
  return new Date(stamp + days * 86400000).toISOString().slice(0, 10);
}

function persistFavorites() {
  try {
    localStorage.setItem('wanderlust-favorites', JSON.stringify([...favoriteIds]));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function updateSavedNavLabel() {
  savedLabel.textContent = favoriteIds.size > 0 ? `Saved stays (${favoriteIds.size})` : 'Saved stays';
}

function syncDialogFavoriteButton() {
  if (!selectedStay) return;
  const isSaved = favoriteIds.has(selectedStay.id);
  dialogFavorite.setAttribute('aria-pressed', String(isSaved));
  dialogFavorite.textContent = isSaved ? '♥ Saved' : '♡ Save';
}

function toggleFavorite(stayId) {
  if (favoriteIds.has(stayId)) favoriteIds.delete(stayId);
  else favoriteIds.add(stayId);
  persistFavorites();
  updateSavedNavLabel();
  syncDialogFavoriteButton();
  render();
}

function resetFilters(showExplore = false) {
  if (showExplore) savedOnly = false;
  activeCategory = 'All stays';
  search.reset();
  destination = '';
  guests = 1;
  render();
}

function render() {
  updateSavedNavLabel();
  explore.setAttribute('aria-pressed', String(!savedOnly));
  saved.setAttribute('aria-pressed', String(savedOnly));
  heading.textContent = savedOnly ? 'Saved stays' : 'Explore stays';

  for (const button of categoryBar.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.category === activeCategory));
  }

  const matches = stays.filter(stay =>
    (!savedOnly || favoriteIds.has(stay.id)) &&
    (activeCategory === 'All stays' || stay.category === activeCategory) &&
    (stay.location + ' ' + stay.name + ' ' + stay.category).toLowerCase().includes(destination) &&
    stay.guests >= guests
  );

  count.textContent = matches.length + (matches.length === 1 ? ' stay' : ' stays');
  grid.replaceChildren(...matches.map(card));

  if (!matches.length) {
    const emptyBox = element('div', 'empty');
    const message = savedOnly
      ? (favoriteIds.size === 0
          ? 'You have no saved stays yet. Tap the heart button on any property to bookmark it here.'
          : 'No saved stays match these filters. Try clearing your filters or explore all stays.')
      : 'No stays match this search. Try a different destination, category, or guest count.';
    emptyBox.append(element('p', '', message));

    const resetBtn = element('button', 'secondary', savedOnly && favoriteIds.size === 0 ? 'Explore all stays' : 'Reset filters');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => resetFilters(savedOnly && favoriteIds.size === 0));
    emptyBox.append(resetBtn);
    grid.append(emptyBox);
  }
}

function card(stay) {
  const article = element('article', 'card');
  const photo = element('div', 'photo');
  const image = element('img');
  const photos = Array.isArray(stay.photos) && stay.photos.length ? stay.photos : ['/images/' + stay.id + '.webp'];
  image.src = photos[0];
  image.alt = stay.name + ' in ' + stay.location;
  image.loading = 'lazy';

  const open = element('button', 'open-card');
  open.type = 'button';
  open.setAttribute('aria-label', 'View ' + stay.name);
  open.addEventListener('click', () => showStay(stay));

  const isSaved = favoriteIds.has(stay.id);
  const favorite = element('button', 'favorite', isSaved ? '♥' : '♡');
  favorite.type = 'button';
  favorite.setAttribute('aria-label', (isSaved ? 'Remove ' : 'Save ') + stay.name + ' from saved stays');
  favorite.setAttribute('aria-pressed', String(isSaved));
  favorite.addEventListener('click', () => {
    toggleFavorite(stay.id);
    if (savedOnly) saved.focus();
  });

  photo.append(image, element('span', 'category-label', stay.category));
  const titleLine = element('div', 'card-title');
  titleLine.append(element('h3', '', stay.name), element('span', 'rating', '★ ' + stay.rating.toFixed(2)));
  const price = element('p', 'price');
  price.append(element('strong', '', money.format(stay.price)), ' / night · Up to ' + stay.guests + ' guests');
  article.append(photo, titleLine, element('p', 'location', stay.location), price, open, favorite);
  return article;
}

function renderGallery(stay) {
  const photos = Array.isArray(stay.photos) && stay.photos.length ? stay.photos : ['/images/' + stay.id + '.webp'];
  if (activePhotoIndex >= photos.length) activePhotoIndex = 0;
  if (activePhotoIndex < 0) activePhotoIndex = photos.length - 1;

  const mainImage = document.querySelector('#stay-img');
  mainImage.src = photos[activePhotoIndex];
  mainImage.alt = `${stay.name} — photo ${activePhotoIndex + 1} of ${photos.length}`;
  photoCounter.textContent = `${activePhotoIndex + 1} / ${photos.length}`;

  const multiple = photos.length > 1;
  prevPhotoBtn.hidden = !multiple;
  nextPhotoBtn.hidden = !multiple;
  photoCounter.hidden = !multiple;

  stayThumbs.replaceChildren(
    ...photos.map((src, index) => {
      const btn = element('button', 'thumb');
      btn.type = 'button';
      btn.setAttribute('aria-label', `Show photo ${index + 1} of ${stay.name}`);
      btn.setAttribute('aria-current', String(index === activePhotoIndex));
      const thumbImg = element('img');
      thumbImg.src = src;
      thumbImg.alt = '';
      btn.append(thumbImg);
      btn.addEventListener('click', () => {
        activePhotoIndex = index;
        renderGallery(stay);
      });
      return btn;
    })
  );
}

async function loadReservedDates(stayId) {
  reservedList.className = 'reserved-list is-empty';
  reservedList.replaceChildren(element('li', '', 'Checking availability…'));
  try {
    const response = await fetch('/api/bookings?stayId=' + encodeURIComponent(stayId));
    if (!response.ok) throw new Error();
    const list = await response.json();
    if (!list.length) {
      reservedList.className = 'reserved-list is-empty';
      reservedList.replaceChildren(element('li', '', 'No demo bookings yet — all upcoming dates are open.'));
      return;
    }
    reservedList.className = 'reserved-list';
    reservedList.replaceChildren(
      ...list.map(item =>
        element('li', '', `${item.checkIn} to ${item.checkOut} (${item.guests} ${item.guests === 1 ? 'guest' : 'guests'})`)
      )
    );
  } catch {
    reservedList.className = 'reserved-list is-empty';
    reservedList.replaceChildren(element('li', '', 'Could not load existing reservation dates.'));
  }
}

function setStatus(type, message) {
  statusEl.className = type ? 'status-' + type : '';
  statusEl.textContent = message;
}

function updateQuote() {
  if (!selectedStay) return;
  const { checkIn, checkOut } = booking.elements;
  if (checkIn.value) {
    checkOut.min = addDays(checkIn.value, 1);
  } else {
    checkOut.min = addDays(localToday(), 1);
  }

  if (!checkIn.value || !checkOut.value) {
    quote.textContent = '';
    return;
  }

  const nights = (checkOut.valueAsNumber - checkIn.valueAsNumber) / 86400000;
  if (Number.isInteger(nights) && nights >= 1 && nights <= 30) {
    const nightLabel = nights === 1 ? '1 night' : `${nights} nights`;
    quote.textContent = `${nightLabel} × ${money.format(selectedStay.price)} = ${money.format(selectedStay.price * nights)}`;
  } else if (nights <= 0) {
    quote.textContent = 'Check-out must be after check-in.';
  } else {
    quote.textContent = 'Demo stays can be reserved for up to 30 nights.';
  }
}

function showStay(stay) {
  selectedStay = stay;
  activePhotoIndex = 0;
  renderGallery(stay);

  document.querySelector('#stay-location').textContent = stay.location;
  document.querySelector('#stay-rating').textContent = '★ ' + stay.rating.toFixed(2);
  document.querySelector('#stay-title').textContent = stay.name;
  document.querySelector('#stay-description').textContent = stay.description;
  document.querySelector('#stay-price').textContent = `${money.format(stay.price)} per night · Up to ${stay.guests} guests`;

  const highlightsEl = document.querySelector('#stay-highlights');
  const highlights = Array.isArray(stay.highlights) ? stay.highlights : [];
  highlightsEl.replaceChildren(...highlights.map(item => element('li', '', item)));

  syncDialogFavoriteButton();

  booking.reset();
  const today = localToday();
  booking.elements.checkIn.min = today;
  booking.elements.checkOut.min = addDays(today, 1);
  booking.elements.guests.replaceChildren(
    ...Array.from({ length: stay.guests }, (_, index) => {
      const n = index + 1;
      return new Option(n === 1 ? '1 guest' : `${n} guests`, String(n));
    })
  );
  booking.elements.guests.value = String(Math.min(guests, stay.guests));

  quote.textContent = '';
  setStatus('', '');
  dialog.showModal();
  loadReservedDates(stay.id);
}

prevPhotoBtn.addEventListener('click', () => {
  if (!selectedStay) return;
  activePhotoIndex -= 1;
  renderGallery(selectedStay);
});

nextPhotoBtn.addEventListener('click', () => {
  if (!selectedStay) return;
  activePhotoIndex += 1;
  renderGallery(selectedStay);
});

dialogFavorite.addEventListener('click', () => {
  if (selectedStay) toggleFavorite(selectedStay.id);
});

booking.addEventListener('input', () => {
  updateQuote();
  setStatus('', '');
});

booking.addEventListener('submit', async event => {
  event.preventDefault();
  if (!selectedStay) return;
  const form = new FormData(booking);
  const button = booking.querySelector('button[type="submit"]');
  button.disabled = true;
  setStatus('pending', 'Saving your reservation…');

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

    setStatus(
      'success',
      `Demo stay reserved · ${result.nights} ${result.nights === 1 ? 'night' : 'nights'} · ${money.format(result.total)} · Ref ${result.id.slice(0, 8).toUpperCase()}`
    );
    await loadReservedDates(selectedStay.id);
  } catch (error) {
    setStatus('error', error.message || 'Could not save the reservation.');
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

function applySearchFromForm() {
  const form = new FormData(search);
  destination = String(form.get('destination') || '').trim().toLowerCase();
  guests = Number(form.get('guests')) || 1;
  render();
}

search.addEventListener('submit', event => {
  event.preventDefault();
  applySearchFromForm();
});
search.elements.destination.addEventListener('input', applySearchFromForm);
search.elements.guests.addEventListener('change', applySearchFromForm);

explore.addEventListener('click', () => resetFilters(true));
saved.addEventListener('click', () => {
  savedOnly = true;
  activeCategory = 'All stays';
  search.reset();
  destination = '';
  guests = 1;
  render();
});

async function loadStays() {
  const response = await fetch('/api/stays');
  if (!response.ok) throw new Error('Could not fetch stays.');
  stays = await response.json();

  const icons = ['✦', '⌂', '☼', '◇', '△', '≈', '◉'];
  const categories = ['All stays', ...new Set(stays.map(stay => stay.category))];
  categories.forEach((category, index) => {
    const button = element('button');
    button.type = 'button';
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

loadStays().catch(() => {
  count.textContent = 'Could not load stays. Refresh to try again.';
});
