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
const trips = document.querySelector('#trips');
const tripPanel = document.querySelector('#trip-panel');
const tripList = document.querySelector('#trip-list');
const tripStatus = document.querySelector('#trip-status');
const searchStatus = document.querySelector('#search-status');
const sort = document.querySelector('#sort');
const showSamples = document.querySelector('#show-samples');
const accountLink = document.querySelector('#account-link');
const signOut = document.querySelector('#sign-out');
const bookingLogin = document.querySelector('#booking-login');
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const localToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());

let stays = [];
let activeCategory = 'All stays';
let savedOnly = false;
let destination = '';
let guests = 1;
let selectedStay;
let dates = null;
let availableIds = null;
let searchRequest = 0;
let favoriteIds = new Set();
let currentUser = null;
let favoriteKey = '';

function updateAccount(user) {
  currentUser = user;
  const key = user ? 'wanderlust-favorites:' + user.id : 'wanderlust-favorites';
  if (key !== favoriteKey) {
    favoriteKey = key;
    favoriteIds = new Set();
    try {
      const stored = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(stored)) favoriteIds = new Set(stored);
    } catch {}
    render();
  }
  accountLink.hidden = Boolean(user);
  signOut.hidden = !user;
  booking.hidden = !user;
  bookingLogin.hidden = Boolean(user);
}

signOut.addEventListener('click', async () => {
  signOut.disabled = true;
  try {
    await request('/api/auth/sign-out', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
    });
    location.replace('/');
  } catch (error) {
    window.alert(error.message || 'Could not sign out. Try again.');
    signOut.disabled = false;
  }
});

async function request(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error);
    error.status = response.status;
    throw error;
  }
  return result;
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
}

function render() {
  heading.textContent = savedOnly ? 'Saved stays' : 'Explore stays';
  for (const button of categoryBar.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.category === activeCategory));
  }
  const matches = stays.filter(stay =>
    (!stay.sample || showSamples.checked) &&
    (!availableIds || availableIds.has(stay.id)) &&
    (!savedOnly || favoriteIds.has(stay.id)) &&
    (activeCategory === 'All stays' || stay.category === activeCategory) &&
    (stay.location + ' ' + stay.name).toLowerCase().includes(destination) &&
    stay.guests >= guests
  );
  if (sort.value === 'price') matches.sort((a, b) => a.price - b.price);
  if (sort.value === 'rating') matches.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

  count.textContent = matches.length + (matches.length === 1 ? ' stay' : ' stays');
  grid.replaceChildren(...matches.map(card));
  if (!matches.length) {
    const empty = element('p', 'empty', savedOnly
      ? 'No saved stays match these filters. You can save a stay using its heart button.'
      : 'No stays match this search. Try a different destination, category or guest count.');
    if (!savedOnly && stays.length && stays.every(stay => stay.sample) && !showSamples.checked) {
      empty.textContent = 'No host listings are published yet. ';
      const link = element('a', 'nav-link', 'List your property');
      link.href = '/host';
      empty.append(link);
    }
    grid.append(empty);
  }
}

function setPhoto(image, stay) {
  image.hidden = !stay.image;
  image.onerror = () => { image.hidden = true; };
  image.referrerPolicy = 'no-referrer';
  if (stay.image) image.src = stay.image;
  else image.removeAttribute('src');
  image.alt = stay.image ? stay.name : '';
}

function card(stay) {
  const article = element('article', 'card', '');
  const photo = element('div', 'photo', '');
  const image = element('img', '', '');
  setPhoto(image, stay);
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
    try { localStorage.setItem(favoriteKey, JSON.stringify([...favoriteIds])); } catch {}
    if (savedOnly) {
      render();
      saved.focus();
      return;
    }
    favorite.textContent = favoriteIds.has(stay.id) ? '♥' : '♡';
    favorite.setAttribute('aria-pressed', String(favoriteIds.has(stay.id)));
  });

  photo.append(image, element('span', 'category-label', stay.sample ? 'Sample · ' + stay.category : stay.category));
  const titleLine = element('div', 'card-title', '');
  titleLine.append(element('h3', '', stay.name), element('span', 'rating', stay.rating == null ? 'New' : '★ ' + stay.rating.toFixed(2)));
  const price = element('p', 'price', '');
  price.append(element('strong', '', money.format(stay.price)), ' / night');
  article.append(photo, titleLine, element('p', 'location', stay.location + ' · Up to ' + stay.guests + ' guests'), price, open, favorite);
  return article;
}

async function showStay(stay) {
  selectedStay = stay;
  const image = document.querySelector('#stay-img');
  setPhoto(image, stay);
  const gallery = document.querySelector('#stay-gallery');
  const photos = stay.photos || [];
  gallery.hidden = photos.length < 2;
  gallery.replaceChildren(...photos.map((photo, index) => {
    const button = element('button', 'secondary', 'Photo ' + (index + 1));
    button.type = 'button';
    button.setAttribute('aria-pressed', String(index === 0));
    button.addEventListener('click', () => {
      setPhoto(image, { ...stay, image: photo });
      for (const option of gallery.children) option.setAttribute('aria-pressed', String(option === button));
    });
    return button;
  }));
  document.querySelector('#stay-title').textContent = stay.name;
  document.querySelector('#stay-location').textContent = stay.location;
  document.querySelector('#stay-description').textContent = stay.description;
  document.querySelector('#stay-price').textContent = money.format(stay.price) + ' per night · Up to ' + stay.guests + ' guests';
  const amenities = document.querySelector('#stay-amenities');
  const features = stay.amenities || stay.highlights?.join(' · ');
  amenities.hidden = !features;
  amenities.textContent = features || '';
  document.querySelector('#stay-host').textContent = stay.sample
    ? 'Sample property · A reservation here does not book a real stay.'
    : 'Hosted by ' + stay.hostName + ' · Wanderlust does not collect payment.';
  booking.querySelector('button').textContent = stay.sample ? 'Reserve sample stay' : 'Reserve stay';
  booking.reset();
  booking.elements.checkIn.min = localToday();
  booking.elements.checkIn.value = dates?.checkIn || '';
  booking.elements.checkOut.value = dates?.checkOut || '';
  booking.elements.guests.replaceChildren(...Array.from({ length: stay.guests }, (_, index) => new Option(index + 1)));
  booking.elements.guests.value = guests;
  status.textContent = '';
  updateQuote();
  const reviews = document.querySelector('#stay-reviews');
  const reviewSection = document.querySelector('#review-section');
  reviewSection.hidden = stay.sample;
  reviews.replaceChildren();
  dialog.showModal();
  if (!stay.sample) {
    reviews.textContent = 'Loading reviews…';
    try {
      const entries = await request('/api/stays/' + stay.id + '/reviews');
      if (selectedStay !== stay) return;
      reviews.replaceChildren(...entries.map(review => {
        const card = element('article', 'guest-review', '');
        card.append(element('strong', '', '★ ' + review.rating + ' / 5'),
          element('p', '', review.text), element('time', '', review.date));
        return card;
      }));
      if (!entries.length) reviews.textContent = 'No guest reviews yet.';
    } catch (error) {
      if (selectedStay === stay) reviews.textContent = error.message;
    }
  }
}

function updateQuote() {
  const { checkIn, checkOut } = booking.elements;
  setCheckoutMin(checkIn, checkOut);
  const nights = (checkOut.valueAsNumber - checkIn.valueAsNumber) / 86400000;
  quote.textContent = Number.isInteger(nights) && nights > 0 && nights <= 30
    ? nights + (nights === 1 ? ' night · ' : ' nights · ') + money.format(selectedStay.price * nights)
    : '';
}

function setCheckoutMin(checkIn, checkOut) {
  const earliest = checkIn.valueAsNumber + 86400000;
  checkOut.min = Number.isFinite(earliest)
    ? new Date(earliest).toISOString().slice(0, 10)
    : localToday();
}

booking.addEventListener('input', () => {
  updateQuote();
  if (!booking.querySelector('button').disabled) status.textContent = '';
});

booking.addEventListener('submit', async event => {
  event.preventDefault();
  const form = new FormData(booking);
  const stay = selectedStay;
  const button = booking.querySelector('button');
  button.disabled = true;
  status.textContent = 'Saving your reservation…';
  try {
    const result = await request('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stayId: stay.id,
        expectedPrice: stay.price,
        checkIn: form.get('checkIn'),
        checkOut: form.get('checkOut'),
        guests: Number(form.get('guests'))
      })
    });
    if (selectedStay === stay) status.textContent = (result.sample ? 'Sample stay reserved' : 'Stay reserved') +
      ' · ' + money.format(result.total) + ' · Reference ' + result.id.slice(0, 8).toUpperCase();
    if (dates) refreshAvailability();
    if (!tripPanel.hidden) loadTrips();
  } catch (error) {
    status.textContent = error.message || 'Could not save the reservation.';
    if (error.status === 401) updateAccount(null);
    if (error.status === 409 && dates) refreshAvailability();
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#close').addEventListener('click', () => dialog.close());
const searchDates = search.elements;
searchDates.checkIn.min = localToday();
setCheckoutMin(searchDates.checkIn, searchDates.checkOut);
searchDates.checkIn.addEventListener('input', () => setCheckoutMin(searchDates.checkIn, searchDates.checkOut));
sort.addEventListener('change', render);
showSamples.addEventListener('change', render);

async function refreshAvailability() {
  const currentRequest = ++searchRequest;
  if (!dates) {
    availableIds = null;
    render();
    return;
  }
  try {
    const available = await request('/api/stays?' + new URLSearchParams(dates));
    if (currentRequest !== searchRequest) return;
    availableIds = new Set(available.map(stay => stay.id));
    searchStatus.textContent = '';
    render();
  } catch (error) {
    if (currentRequest === searchRequest) searchStatus.textContent = error.message;
  }
}

search.addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(search);
  const checkIn = form.get('checkIn');
  const checkOut = form.get('checkOut');
  const nights = (searchDates.checkOut.valueAsNumber - searchDates.checkIn.valueAsNumber) / 86400000;
  if ((checkIn || checkOut) && !(nights >= 1 && nights <= 30)) {
    searchStatus.textContent = 'Choose both dates for a stay of 1–30 nights.';
    return;
  }
  destination = form.get('destination').trim().toLowerCase();
  guests = Number(form.get('guests'));
  dates = checkIn ? { checkIn, checkOut } : null;
  searchStatus.textContent = dates ? 'Checking availability…' : '';
  refreshAvailability();
});

function switchView(view) {
  savedOnly = view === saved;
  for (const button of [explore, saved, trips]) button.setAttribute('aria-pressed', String(button === view));
  tripPanel.hidden = view !== trips;
  for (const section of [document.querySelector('.hero'), search, searchStatus, document.querySelector('.listings')]) {
    section.hidden = view === trips;
  }
  if (view === trips) {
    loadTrips();
    return;
  }
  activeCategory = 'All stays';
  search.reset();
  setCheckoutMin(searchDates.checkIn, searchDates.checkOut);
  searchStatus.textContent = '';
  destination = '';
  guests = 1;
  dates = null;
  refreshAvailability();
}

explore.addEventListener('click', () => switchView(explore));
saved.addEventListener('click', () => switchView(saved));
trips.addEventListener('click', () => switchView(trips));

let tripRequest = 0;
async function loadTrips(message = '') {
  const currentRequest = ++tripRequest;
  tripStatus.textContent = 'Loading trips…';
  tripList.replaceChildren();
  try {
    const reservations = await request('/api/bookings');
    if (currentRequest !== tripRequest) return;
    reservations.sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    tripList.replaceChildren(...reservations.map(tripCard));
    tripStatus.textContent = message || (reservations.length ? '' : 'Your reservations will appear here.');
  } catch (error) {
    if (currentRequest !== tripRequest) return;
    tripStatus.textContent = error.message;
    if (error.status === 401) {
      updateAccount(null);
      const link = element('a', 'nav-link', 'Sign in to view trips');
      link.href = '/account?next=trips';
      tripList.append(link);
    }
  }
}

function tripCard(trip) {
  const stay = stays.find(item => item.id === trip.stayId);
  const card = element('article', 'trip-card', '');
  card.append(
    element('h3', '', trip.stayName || stay?.name || trip.stayId),
    element('p', '', trip.checkIn + ' to ' + trip.checkOut),
    element('p', '', trip.guests + (trip.guests === 1 ? ' guest · ' : ' guests · ') + money.format(trip.total)),
    element('p', '', 'Reference ' + trip.id.slice(0, 8).toUpperCase())
  );
  if (!(trip.sample || stay?.sample)) card.append(messageButton(trip, 'Message host'));
  if (trip.checkIn >= localToday()) {
    const cancel = element('button', 'secondary', 'Cancel reservation');
    cancel.addEventListener('click', async () => {
      if (!window.confirm('Cancel this reservation?')) return;
      cancel.disabled = true;
      try {
        await request('/api/bookings/' + trip.id, { method: 'DELETE' });
        await loadTrips('Reservation cancelled.');
      } catch (error) {
        if (error.status === 401) {
          await loadTrips();
        } else if (error.status === 404) {
          await loadTrips('This reservation was already removed.');
        } else {
          tripStatus.textContent = error.message;
          cancel.disabled = false;
        }
      }
    });
    card.append(cancel);
  }
  if (trip.checkOut <= localToday() && !(trip.sample || stay?.sample)) {
    if (trip.review) card.append(element('p', '', 'Your review · ' + trip.review.rating + ' / 5'));
    else card.append(reviewForm(trip));
  }
  return card;
}

function reviewForm(trip) {
  const form = element('form', 'review-form', '');
  const ratingLabel = element('label', '', 'Rating');
  const rating = element('select', '', '');
  rating.replaceChildren(...[5, 4, 3, 2, 1].map(value => new Option(value + ' / 5', value)));
  ratingLabel.append(rating);
  const reviewLabel = element('label', '', 'Review your stay');
  const text = element('textarea', '', '');
  text.required = true;
  text.maxLength = 500;
  reviewLabel.append(text);
  const submit = element('button', 'secondary', 'Post review');
  const feedback = element('p', '', '');
  feedback.setAttribute('role', 'status');
  form.append(ratingLabel, reviewLabel, submit, feedback);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      await request('/api/bookings/' + trip.id + '/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: Number(rating.value), text: text.value })
      });
      await loadTrips('Review posted.');
    } catch (error) {
      feedback.textContent = error.message;
      submit.disabled = false;
    }
  });
  return form;
}

async function loadStays() {
  const response = await fetch('/api/stays');
  if (!response.ok) throw new Error('Could not fetch stays.');
  stays = await response.json();
  const largestStay = Math.max(6, ...stays.map(stay => stay.guests));
  search.elements.guests.replaceChildren(...Array.from({ length: largestStay }, (_, index) => {
    const size = index + 1;
    return new Option(size + (size === 1 ? ' guest' : ' guests'), size);
  }));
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
  if (!tripPanel.hidden) loadTrips();
}
updateAccount(null);
request('/api/auth/session').then(({ user }) => updateAccount(user)).catch(() => {});
loadStays().then(() => {
  if (location.hash === '#trips' && tripPanel.hidden) switchView(trips);
}).catch(() => { count.textContent = 'Could not load stays. Refresh to try again.'; });
