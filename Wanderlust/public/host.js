const dashboard = document.querySelector('#host-dashboard');
const login = document.querySelector('#host-login');
const hostStatus = document.querySelector('#host-status');
const editorStatus = document.querySelector('#editor-status');
const listingForm = document.querySelector('#listing-form');
const saveListing = document.querySelector('#save-listing');
const newListing = document.querySelector('#new-listing');
const listings = document.querySelector('#host-listings');
const reservations = document.querySelector('#host-reservations');
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
let editing = null;

function node(tag, text, className = '') {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = text;
  return item;
}

async function request(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (response.status === 401) {
    dashboard.hidden = true;
    login.hidden = false;
    hostStatus.textContent = result.error;
  }
  if (!response.ok) throw new Error(result.error);
  return result;
}

function edit(stay = null) {
  editing = stay?.id || null;
  listingForm.reset();
  document.querySelector('#editor-title').textContent = editing ? 'Edit listing' : 'New listing';
  newListing.hidden = !editing;
  editorStatus.textContent = '';
  if (!stay) return;
  for (const field of ['name', 'location', 'category', 'guests', 'price', 'description', 'amenities', 'image']) {
    listingForm.elements[field].value = stay[field];
  }
  listingForm.elements.published.checked = stay.published;
}

async function loadDashboard() {
  const data = await request('/api/host/listings');
  hostStatus.textContent = '';
  dashboard.hidden = false;
  listings.replaceChildren(...data.listings.map(stay => {
    const card = node('article', '', 'trip-card');
    const button = node('button', 'Edit listing', 'secondary');
    button.type = 'button';
    button.addEventListener('click', () => {
      edit(stay);
      listingForm.elements.name.focus();
    });
    card.append(node('h3', stay.name),
      node('p', stay.location + ' · ' + money.format(stay.price) + ' / night'),
      node('p', stay.published ? 'Published' : 'Unpublished'), button);
    return card;
  }));
  if (!data.listings.length) listings.append(node('p', 'Create a listing when you have a place to host.'));
  data.reservations.sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  reservations.replaceChildren(...data.reservations.map(trip => {
    const card = node('article', '', 'trip-card');
    card.append(node('h3', trip.stayName),
      node('p', trip.checkIn + ' to ' + trip.checkOut),
      node('p', trip.guests + (trip.guests === 1 ? ' guest' : ' guests') + ' · ' + money.format(trip.total)),
      node('p', 'Reference ' + trip.id.slice(0, 8).toUpperCase()), messageButton(trip, 'Message guest'));
    return card;
  }));
  if (!data.reservations.length) reservations.append(node('p', 'Reservations for your listings will appear here.'));
}

newListing.addEventListener('click', () => edit());
listingForm.addEventListener('submit', async event => {
  event.preventDefault();
  const input = Object.fromEntries(new FormData(listingForm));
  input.price = Number(input.price);
  input.guests = Number(input.guests);
  input.published = listingForm.elements.published.checked;
  saveListing.disabled = true;
  editorStatus.textContent = 'Saving listing…';
  try {
    const stay = await request('/api/host/listings' + (editing ? '/' + editing : ''), {
      method: editing ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    });
    edit(stay);
    editorStatus.textContent = stay.published ? 'Listing published.' : 'Listing saved and hidden from search.';
    try {
      await loadDashboard();
    } catch {
      hostStatus.textContent = 'The listing was saved. Reload the page to refresh your dashboard.';
    }
  } catch (error) {
    editorStatus.textContent = error.message;
  } finally {
    saveListing.disabled = false;
  }
});

loadDashboard().catch(error => { hostStatus.textContent = error.message; });
