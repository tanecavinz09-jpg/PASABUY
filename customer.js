// CUSTOMER PAGE SCRIPT

const DB = {
  get(key, fallback) {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

function $(id) {
  return document.getElementById(id);
}

function guard(role) {
  const session = DB.get('pb_session', null);
  if (!session || session.role !== role) {
    location.href = 'login.html';
  }
  return session;
}

function logout() {
  localStorage.removeItem('pb_session');
  location.href = 'login.html';
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text == null ? '' : text);
  return div.innerHTML;
}

function statusLabel(status) {
  const labels = {
    accepted: 'In progress',
    ready: 'Ready for delivery',
    'on-the-way': 'On the way'
  };
  return labels[status] || status;
}

function isActiveStatus(status) {
  return status === 'accepted' || status === 'ready' || status === 'on-the-way';
}

function trackingMarkup(request) {
  const point = request.tracking;
  if (!point || point.simulated !== true || !Number.isFinite(Number(point.lat)) || !Number.isFinite(Number(point.lng))) {
    return '<p class="tracking-empty">Waiting for the pasabuyer to share GPS location.</p>';
  }

  const lat = Number(point.lat).toFixed(5);
  const lng = Number(point.lng).toFixed(5);
  const updated = new Date(point.updatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const mapId = 'gps-map-' + String(request.id).replace(/[^a-zA-Z0-9_-]/g, '');
  return '<div class="location-update"><span class="live-dot" aria-hidden="true"></span><span>Demo location updated at ' + escapeHtml(updated) + '</span></div><div class="gps-map" id="' + mapId + '" data-lat="' + lat + '" data-lng="' + lng + '" role="img" aria-label="OpenStreetMap showing a simulated demo route"></div>';
}

function chatMarkup(request) {
  const messages = DB.get('pb_messages', []).filter(function (message) {
    return message.requestId === request.id;
  });
  let html = '<section class="chat-box" aria-label="Chat with pasabuyer"><h4>Chat <span>' + messages.length + (messages.length === 1 ? ' message' : ' messages') + '</span></h4>';
  if (messages.length) {
    html += '<div class="message-list">';
    messages.forEach(function (message) {
      const time = new Date(message.sentAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
      html += '<div class="message ' + (message.from === me.u ? 'mine' : '') + '"><div><b>' + escapeHtml(message.from) + '</b><time>' + escapeHtml(time) + '</time></div>';
      if (message.text) html += '<p>' + escapeHtml(message.text) + '</p>';
      html += messageImageMarkup(message.image) + '</div>';
    });
    html += '</div>';
  } else {
    html += '<p class="chat-empty">No messages yet. Send your pasabuyer a note.</p>';
  }
  html += '<form class="chat-form" onsubmit="sendMessage(event, ' + request.id + ')"><label class="visually-hidden" for="message-' + request.id + '">Write a message</label><input id="message-' + request.id + '" name="message" maxlength="500" placeholder="Write a message..."><label class="btn small ghost chat-attach" for="chat-image-' + request.id + '">Photo</label><input class="visually-hidden" id="chat-image-' + request.id + '" name="image" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose a photo" onchange="handleChatImageSelection(event)"><button class="btn small" type="submit" aria-label="Send message">Send</button><p class="chat-status" role="status" aria-live="polite"></p></form></section>';
  return html;
}

function messageImageMarkup(image) {
  if (typeof image !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) return '';
  return '<img class="message-image" src="' + escapeHtml(image) + '" alt="Photo attachment" loading="lazy">';
}

function handleChatImageSelection(event) {
  const file = event.currentTarget.files[0];
  const status = event.currentTarget.form.querySelector('.chat-status');
  if (!file) {
    status.textContent = '';
    status.classList.remove('is-error');
    return;
  }
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    event.currentTarget.value = '';
    status.textContent = 'Choose a JPG, PNG, or WebP image.';
    status.classList.add('is-error');
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    event.currentTarget.value = '';
    status.textContent = 'Choose an image smaller than 8 MB.';
    status.classList.add('is-error');
    return;
  }
  status.textContent = file.name + ' is ready to send.';
  status.classList.remove('is-error');
}

function compressChatImage(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onerror = function () {
      reject(new Error('Could not read the selected image.'));
    };
    reader.onload = function () {
      const image = new Image();
      image.onerror = function () {
        reject(new Error('The selected file is not a readable image.'));
      };
      image.onload = function () {
        try {
          const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Image processing is unavailable in this browser.');
          context.fillStyle = '#fff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          if (compressed.length > 850000) throw new Error('Choose a smaller image; the compressed photo is still too large.');
          resolve(compressed);
        } catch (error) {
          reject(error);
        }
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function feedbackMarkup(request) {
  if (request.feedback) {
    const rating = Math.max(1, Math.min(5, Number(request.feedback.rating) || 1));
    return '<section class="feedback-result"><h4>Your feedback <span class="rating-stars" aria-label="' + rating + ' out of 5 stars">' + '&#9733;'.repeat(rating) + '</span></h4><p>' + escapeHtml(request.feedback.comment || 'Thanks for sharing your experience.') + '</p></section>';
  }

  return '<form class="feedback-form" onsubmit="submitFeedback(event, ' + request.id + ')"><h4>How was your pasabuy?</h4><label for="rating-' + request.id + '">Rate this delivery</label><div class="feedback-controls"><select id="rating-' + request.id + '" name="rating" required><option value="">Choose a rating</option><option value="5">5 - Excellent</option><option value="4">4 - Good</option><option value="3">3 - Okay</option><option value="2">2 - Poor</option><option value="1">1 - Bad</option></select><label class="visually-hidden" for="comment-' + request.id + '">Feedback comment</label><input id="comment-' + request.id + '" name="comment" maxlength="280" placeholder="Add a comment (optional)"><button class="btn small" type="submit">Send feedback</button></div></form>';
}

function requestCard(request) {
  let html = '<article class="card req"><div class="req-topline"><span class="badge ' + escapeHtml(request.status) + '">' + escapeHtml(statusLabel(request.status)) + '</span><span class="request-id">REQUEST #' + escapeHtml(String(request.id).slice(-6)) + '</span></div>';
  html += '<h3>' + escapeHtml(request.item) + '</h3>';
  html += '<div class="request-details"><p><span>Pickup</span>' + escapeHtml(request.store) + '</p><p><span>Deliver to</span>' + escapeHtml(request.addr) + '</p><p><span>Budget</span>&#8369;' + escapeHtml(request.budget) + '</p><p><span>Pasabuyer</span>' + escapeHtml(request.by || 'Finding a pasabuyer') + '</p></div>';
  if (request.notes) html += '<p class="request-note">' + escapeHtml(request.notes) + '</p>';
  if (request.status === 'open') html += '<button class="btn small ghost" type="button" onclick="cancelRequest(' + request.id + ')">Cancel request</button>';
  if (request.status === 'on-the-way') html += '<section class="tracking-details"><h4>Pasabuyer location</h4>' + trackingMarkup(request) + '</section>';
  if (request.status !== 'open' && request.status !== 'delivered') html += chatMarkup(request);
  if (request.status === 'delivered') html += feedbackMarkup(request);
  html += '</article>';
  return html;
}

const me = guard('customer');
const topBar = document.querySelector('.top');
function updateTopBar() {
  topBar.classList.toggle('is-scrolled', window.scrollY > 8);
}
window.addEventListener('scroll', updateTopBar, { passive: true });
updateTopBar();
let activeFilter = 'all';
$('who').textContent = 'Hi, ' + me.u;
$('logout').onclick = logout;
let catalogProducts = [];

let provinces = [];
let regions = [];
let cities = [];
let barangayLookup = 0;
const autocompleteFields = [
  { input: 'item', list: 'itemSuggestions', menu: 'itemOptions' },
  { input: 'store', list: 'storeSuggestions', menu: 'storeOptions' },
  { input: 'province', list: 'provinceSuggestions', menu: 'provinceOptions' },
  { input: 'city', list: 'citySuggestions', menu: 'cityOptions' },
  { input: 'barangay', list: 'barangaySuggestions', menu: 'barangayOptions' }
];

function addSuggestions(list, records) {
  const options = records.map(function (record) {
    const option = document.createElement('option');
    option.value = record.name;
    return option;
  });
  $(list).replaceChildren.apply($(list), options);

  const field = autocompleteFields.find(function (item) { return item.list === list; });
  if (field) renderAutocomplete(field);
}

function normalizeSearch(value) {
  return value.trim().toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function renderAutocomplete(field) {
  const input = $(field.input);
  const menu = $(field.menu);
  if (menu.hidden && document.activeElement !== input) return;

  const query = normalizeSearch(input.value);
  const options = Array.from($(field.list).options).map(function (option) {
    return option.value;
  });
  const matching = options.filter(function (value) {
    return normalizeSearch(value).includes(query);
  });
  const visible = matching.slice(0, 30);
  menu.replaceChildren();

  if (!visible.length) {
    const empty = document.createElement('p');
    empty.className = 'autocomplete-hint';
    empty.textContent = 'No suggestions. You can type your own value.';
    menu.appendChild(empty);
  } else {
    visible.forEach(function (value) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'autocomplete-option';
      option.setAttribute('role', 'option');
      option.textContent = value;
      option.addEventListener('mousedown', function (event) {
        event.preventDefault();
      });
      option.addEventListener('click', function () {
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        menu.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.focus();
      });
      menu.appendChild(option);
    });

    if (matching.length > visible.length) {
      const hint = document.createElement('p');
      hint.className = 'autocomplete-hint';
      hint.textContent = 'Showing 30 of ' + matching.length + '. Type to filter the list.';
      menu.appendChild(hint);
    }
  }

  menu.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function closeAutocomplete(field) {
  $(field.menu).hidden = true;
  $(field.input).setAttribute('aria-expanded', 'false');
}

autocompleteFields.forEach(function (field) {
  const input = $(field.input);
  input.addEventListener('focus', function () {
    renderAutocomplete(field);
  });
  input.addEventListener('input', function () {
    renderAutocomplete(field);
  });
  input.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeAutocomplete(field);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      renderAutocomplete(field);
      const firstOption = $(field.menu).querySelector('.autocomplete-option');
      if (firstOption) firstOption.focus();
    }
  });
});

document.addEventListener('click', function (event) {
  autocompleteFields.forEach(function (field) {
    if (!$(field.input).parentElement.contains(event.target)) closeAutocomplete(field);
  });
});

function matchingRecord(records, value) {
  const normalized = value.trim().toLocaleLowerCase();
  return records.find(function (record) {
    return record.name.toLocaleLowerCase() === normalized;
  });
}

async function loadLocations() {
  const status = $('addressStatus');
  try {
    const responses = await Promise.all([
      fetch('psgc_proxy.php?type=provinces'),
      fetch('psgc_proxy.php?type=regions'),
      fetch('psgc_proxy.php?type=cities')
    ]);
    responses.forEach(function (response) {
      if (!response.ok) throw new Error('Location service returned HTTP ' + response.status);
    });
    const data = await Promise.all(responses.map(function (response) {
      return response.json();
    }));
    provinces = data[0];
    regions = data[1];
    cities = data[2];
    addSuggestions('provinceSuggestions', provinces.concat(regions).sort(function (a, b) {
      return a.name.localeCompare(b.name);
    }));
    status.textContent = 'Click a location field to browse suggestions, or type to search. Custom locations are also accepted.';
  } catch (error) {
    status.textContent = 'Location suggestions are unavailable right now. You can still type your address manually.';
    console.error('Could not load Philippine location suggestions:', error);
  }
}

async function loadProductCatalog() {
  const status = $('catalogStatus');
  const catalog = $('productCatalog');
  try {
    const response = await fetch('products_api.php');
    if (!response.ok) throw new Error('Product catalog returned HTTP ' + response.status);
    const products = await response.json();
    if (!Array.isArray(products)) throw new Error('Product catalog returned invalid data.');

    catalogProducts = products;
    if (!products.length) {
      status.textContent = 'No products are listed yet.';
      return;
    }

    catalog.replaceChildren();
    products.forEach(function (product) {
      const price = Number(product.price);
      const card = document.createElement('article');
      card.className = 'product-card';

      const image = document.createElement('img');
      image.className = 'product-image';
      image.src = product.image_url || 'assets/products/placeholder.svg';
      image.alt = product.product_name + ' product photo';
      image.loading = 'lazy';
      image.addEventListener('error', function () {
        image.src = 'assets/products/placeholder.svg';
      }, { once: true });

      const category = document.createElement('p');
      category.className = 'product-category';
      category.textContent = product.category;

      const name = document.createElement('h3');
      name.textContent = product.product_name;

      const shop = document.createElement('div');
      shop.className = 'product-shop';
      shop.append(createShopLogo(product.store_name));
      const shopDetails = document.createElement('span');
      shopDetails.className = 'product-shop-details';
      const shopLabel = document.createElement('span');
      shopLabel.className = 'product-shop-label';
      shopLabel.textContent = 'Shop';
      const shopName = document.createElement('b');
      shopName.textContent = product.store_name;
      shopDetails.append(shopLabel, shopName);
      shop.append(shopDetails);

      const description = document.createElement('p');
      description.className = 'product-description';
      description.textContent = product.description || 'Ask the pasabuyer to confirm the exact item.';

      const footer = document.createElement('div');
      footer.className = 'product-card-footer';
      const productPrice = document.createElement('strong');
      productPrice.textContent = Number.isFinite(price) ? '\u20b1' + price.toFixed(2) : 'Price on request';
      const button = document.createElement('button');
      button.className = 'btn small';
      button.type = 'button';
      button.dataset.productId = product.id;
      button.textContent = 'Request this product';
      footer.append(productPrice, button);
      card.append(image, category, name, shop, description, footer);
      catalog.append(card);
    });
    status.textContent = 'Choose a product to fill in its name and shop in your request.';
  } catch (error) {
    status.textContent = 'The product catalog could not be loaded. Please try again later.';
    console.error('Could not load product catalog:', error);
  }
}

function createShopLogo(storeName) {
  const brands = [
    { match: '7-eleven', initials: '7E', style: 'convenience' },
    { match: 'miniso', initials: 'M', style: 'home' },
    { match: 'national book store', initials: 'NBS', style: 'books' },
    { match: 'puregold', initials: 'PG', style: 'grocery' },
    { match: 'savemore', initials: 'S', style: 'market' },
    { match: 'sm city', initials: 'SM', style: 'mall' },
    { match: 'waltermart', initials: 'WM', style: 'walter' },
    { match: 'watsons', initials: 'W', style: 'health' }
  ];
  const normalizedName = String(storeName || '').toLowerCase();
  const brand = brands.find(function (item) {
    return normalizedName.indexOf(item.match) !== -1;
  });
  const initials = brand ? brand.initials : normalizedName
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(function (word) { return word.charAt(0); })
    .join('')
    .toLocaleUpperCase();
  const logo = document.createElement('span');
  logo.className = 'shop-logo' + (brand ? ' shop-logo--' + brand.style : '');
  logo.setAttribute('aria-hidden', 'true');
  logo.textContent = initials || 'S';
  return logo;
}

function selectCatalogProduct(event) {
  const button = event.target.closest('button[data-product-id]');
  if (!button) return;
  const product = catalogProducts.find(function (item) {
    return Number(item.id) === Number(button.dataset.productId);
  });
  if (!product) return;

  $('item').value = product.product_name;
  $('store').value = product.store_name;
  $('budget').value = Number(product.price).toFixed(2);
  $('reqForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('item').focus({ preventScroll: true });
}

$('productCatalog').addEventListener('click', selectCatalogProduct);
loadProductCatalog();

function updateCitySuggestions() {
  const selectedProvince = matchingRecord(provinces.concat(regions), $('province').value);
  const citySuggestions = $('citySuggestions');
  const barangaySuggestions = $('barangaySuggestions');
  $('city').value = '';
  $('barangay').value = '';
  citySuggestions.replaceChildren();
  barangaySuggestions.replaceChildren();
  barangayLookup += 1;

  if (!selectedProvince) return;
  const availableCities = cities.filter(function (city) {
    return city.provinceCode === selectedProvince.code || city.regionCode === selectedProvince.code;
  }).sort(function (a, b) {
    return a.name.localeCompare(b.name);
  });
  addSuggestions('citySuggestions', availableCities);
}

async function updateBarangaySuggestions() {
  const selectedProvince = matchingRecord(provinces.concat(regions), $('province').value);
  const availableCities = cities.filter(function (city) {
    return selectedProvince && (city.provinceCode === selectedProvince.code || city.regionCode === selectedProvince.code);
  });
  const selectedCity = matchingRecord(availableCities, $('city').value);
  const barangaySuggestions = $('barangaySuggestions');
  const requestId = ++barangayLookup;
  $('barangay').value = '';
  barangaySuggestions.replaceChildren();
  if (!selectedCity) return;

  try {
    const response = await fetch('psgc_proxy.php?type=barangays&cityCode=' + encodeURIComponent(selectedCity.code));
    if (!response.ok) throw new Error('Location service returned HTTP ' + response.status);
    const barangays = (await response.json()).sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });
    if (requestId !== barangayLookup || $('city').value.trim().toLocaleLowerCase() !== selectedCity.name.toLocaleLowerCase()) return;
    addSuggestions('barangaySuggestions', barangays);
    $('addressStatus').textContent = 'Barangay suggestions loaded for ' + selectedCity.name + '. You can also type a custom address.';
  } catch (error) {
    if (requestId === barangayLookup) {
      $('addressStatus').textContent = 'Barangay suggestions are unavailable. You can type the barangay manually.';
      console.error('Could not load barangay suggestions:', error);
    }
  }
}

function completeAddress() {
  const street = $('addr').value.trim();
  const barangay = $('barangay').value;
  const city = $('city').value;
  const province = $('province').value;
  return [street, barangay, city, province].filter(Boolean).join(', ');
}

$('province').addEventListener('input', updateCitySuggestions);
$('province').addEventListener('change', updateCitySuggestions);
$('city').addEventListener('input', updateBarangaySuggestions);
$('city').addEventListener('change', updateBarangaySuggestions);
loadLocations();

$('reqForm').onsubmit = function (event) {
  event.preventDefault();
  const requests = DB.get('pb_requests', []);
  requests.unshift({
    id: Date.now(),
    customer: me.u,
    item: $('item').value.trim(),
    store: $('store').value.trim(),
    budget: Number($('budget').value),
    addr: completeAddress(),
    notes: $('notes').value.trim(),
    status: 'open',
    by: null,
    tracking: null,
    feedback: null,
    createdAt: Date.now()
  });
  DB.set('pb_requests', requests);
  event.target.reset();
  $('citySuggestions').replaceChildren();
  $('barangaySuggestions').replaceChildren();
  render();
};

function cancelRequest(id) {
  const requests = DB.get('pb_requests', []).filter(function (request) {
    return request.id !== id || request.status !== 'open' || request.customer !== me.u;
  });
  DB.set('pb_requests', requests);
  render();
}

async function sendMessage(event, requestId) {
  event.preventDefault();
  const form = event.currentTarget;
  const request = DB.get('pb_requests', []).find(function (item) {
    return item.id === requestId && item.customer === me.u && item.status !== 'open' && item.status !== 'delivered';
  });
  const text = form.elements.message.value.trim();
  const file = form.elements.image.files[0];
  if (!request || (!text && !file)) return;

  let image = null;
  const status = form.querySelector('.chat-status');
  if (file) {
    try {
      image = await compressChatImage(file);
    } catch (error) {
      status.textContent = error.message;
      status.classList.add('is-error');
      console.error('Could not prepare chat image:', error);
      return;
    }
  }

  const messages = DB.get('pb_messages', []);
  messages.push({ requestId: requestId, from: me.u, role: 'customer', text: text, image: image, sentAt: Date.now() });
  try {
    DB.set('pb_messages', messages);
  } catch (error) {
    status.textContent = 'Could not save the message. Browser storage may be full.';
    status.classList.add('is-error');
    console.error('Could not save chat message:', error);
    return;
  }
  render();
}

function submitFeedback(event, requestId) {
  event.preventDefault();
  const requests = DB.get('pb_requests', []);
  const request = requests.find(function (item) {
    return item.id === requestId && item.customer === me.u && item.status === 'delivered' && !item.feedback;
  });
  if (!request) return;

  const form = event.currentTarget;
  request.feedback = {
    rating: Number(form.elements.rating.value),
    comment: form.elements.comment.value.trim(),
    submittedAt: Date.now()
  };
  DB.set('pb_requests', requests);
  render();
}

function render(preserveInput) {
  const activeInput = preserveInput && $('list').contains(document.activeElement) ? document.activeElement : null;
  const activeId = activeInput && activeInput.id;
  const activeValue = activeInput && activeInput.value;
  const selectionStart = activeInput && activeInput.selectionStart;
  const selectionEnd = activeInput && activeInput.selectionEnd;
  const mine = DB.get('pb_requests', []).filter(function (request) {
    return request.customer === me.u;
  });
  const openCount = mine.filter(function (request) { return request.status === 'open'; }).length;
  const activeCount = mine.filter(function (request) { return isActiveStatus(request.status); }).length;
  const deliveredCount = mine.filter(function (request) { return request.status === 'delivered'; }).length;
  $('countOpen').textContent = openCount;
  $('countActive').textContent = activeCount;
  $('countDone').textContent = deliveredCount;

  const shown = activeFilter === 'all' ? mine : mine.filter(function (request) {
    return activeFilter === 'accepted' ? isActiveStatus(request.status) : request.status === activeFilter;
  });
  $('boardCount').textContent = shown.length + (shown.length === 1 ? ' request' : ' requests');
  if (!shown.length) {
    const message = mine.length ? 'No requests in this view.' : 'No requests yet. Post your first one to get started.';
    $('list').innerHTML = '<div class="empty-state"><span aria-hidden="true">&#9711;</span><p>' + message + '</p></div>';
    renderGpsTrackers($('list'));
    restoreBoardInput(activeId, activeValue, selectionStart, selectionEnd);
    return;
  }
  $('list').innerHTML = shown.map(requestCard).join('');
  renderGpsTrackers($('list'));
  restoreBoardInput(activeId, activeValue, selectionStart, selectionEnd);
}

function restoreBoardInput(id, value, selectionStart, selectionEnd) {
  if (!id) return;
  const input = $(id);
  if (!input) return;
  input.value = value;
  input.focus({ preventScroll: true });
  if (typeof selectionStart === 'number' && typeof input.setSelectionRange === 'function') {
    input.setSelectionRange(selectionStart, selectionEnd);
  }
}

document.querySelectorAll('[data-filter]').forEach(function (button) {
  button.addEventListener('click', function () {
    activeFilter = button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(function (tab) {
      const selected = tab === button;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-pressed', selected);
    });
    render();
  });
});

window.addEventListener('storage', function (event) {
  if (!event.key || event.key === 'pb_requests' || event.key === 'pb_messages') render(true);
});
render();
