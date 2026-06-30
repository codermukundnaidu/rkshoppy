// RK Super Shoppy - Main Script

const PRODUCT_STORAGE_KEY = "rk-admin-products";
const ORDER_STORAGE_KEY = "rk-admin-orders";
const SETTINGS_STORAGE_KEY = "rk-admin-settings";
const COUPON_STORAGE_KEY = "rk-admin-coupons";

const DEFAULT_SETTINGS = {
  siteName: "RK Super Shoppy",
  siteSub: "A Unit of RK Enterprises",
  deliveryLabel: "Home | 1.2 km away",
  announcement: "Same-day local delivery",
  heroTitle: "Super Shoppy\nFor Every Home",
  heroText: "Daily essentials, Prestige kitchenware & trusted brands",
  deliveryFee: 40,
  freeDeliveryAt: 299,
  checkoutNote: "Thank you for shopping at RK Super Shoppy!",
};

const DEFAULT_COUPONS = {
  WELCOME10: { type: "percent", value: 10, min: 199, max: 100, desc: "10% off" },
  FREESHIP: { type: "freeship", value: 0, min: 0, desc: "Free delivery" },
  RK20: { type: "percent", value: 20, min: 499, max: 200, desc: "20% off above Rs.499" },
  VIP15: { type: "flat", value: 150, min: 999, desc: "Rs.150 off above Rs.999" },
  SAVE50: { type: "flat", value: 50, min: 299, desc: "Rs.50 off above Rs.299" },
};

function readJSON(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function getProducts() {
  return readJSON(PRODUCT_STORAGE_KEY, []);
}

function getOrders() {
  return readJSON(ORDER_STORAGE_KEY, []);
}

function saveOrders(orders) {
  localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(orders));
}

function getSiteSettings() {
  return { ...DEFAULT_SETTINGS, ...readJSON(SETTINGS_STORAGE_KEY, {}) };
}

function getCoupons() {
  return readJSON(COUPON_STORAGE_KEY, DEFAULT_COUPONS);
}

function initials(name = "RK") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "RK";
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  }[char]));
}

let NK_PRODUCTS = getProducts();
let cart = JSON.parse(localStorage.getItem("nk-cart") || "[]");
let appliedCoupon = null;
let COUPONS = getCoupons();
let siteSettings = getSiteSettings();

cart = cart.filter((item) => NK_PRODUCTS.some((product) => product.id === item.id));
localStorage.setItem("nk-cart", JSON.stringify(cart));

const HAPTICS = {
  tap: 6,
  select: 10,
  light: 12,
  add: [18, 25, 12],
  remove: [12, 24, 8],
  open: [10, 22, 10],
  success: [14, 35, 22],
  warning: [28, 35, 28],
  error: [34, 45, 34],
};

let lastHapticAt = 0;

function haptic(pattern = HAPTICS.tap, force = false) {
  if (!("vibrate" in navigator)) return;
  const now = Date.now();
  if (!force && now - lastHapticAt < 45) return;
  lastHapticAt = now;
  navigator.vibrate(pattern);
}

function touchPulse(element) {
  if (!element) return;
  element.classList.remove("touch-pop");
  void element.offsetWidth;
  element.classList.add("touch-pop");
}

function makeRipple(event, element) {
  if (!element || !element.getBoundingClientRect) return;
  if (getComputedStyle(element).position === "static") element.style.position = "relative";
  const rect = element.getBoundingClientRect();
  const ripple = document.createElement("span");
  const size = Math.max(rect.width, rect.height);
  ripple.className = "tap-ripple";
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
  element.appendChild(ripple);
  ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
}

function getCartQty(id) {
  return cart.find((item) => item.id === id)?.qty || 0;
}

function syncProductButtons() {
  document.querySelectorAll(".product-stepper").forEach((stepper) => {
    const id = stepper.dataset.productId;
    const qty = getCartQty(id);
    const product = NK_PRODUCTS.find((entry) => entry.id === id);
    const count = stepper.querySelector(".product-qty-count");
    const minus = stepper.querySelector(".product-minus");
    const plus = stepper.querySelector(".product-plus-btn");
    const add = stepper.querySelector(".product-add-btn");
    if (count) count.textContent = qty;
    if (minus) minus.disabled = qty === 0;
    if (plus && product) plus.disabled = qty >= product.stock;
    if (add && product) add.disabled = qty >= product.stock;
    stepper.classList.toggle("has-qty", qty > 0);
    stepper.setAttribute("aria-label", qty > 0 ? `${qty} in cart` : "Add to cart");
  });
}

function bumpElement(element, className = "cart-bump") {
  if (!element) return;
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

function animateCartBadges() {
  bumpElement(document.getElementById("nk-cart-count"));
  bumpElement(document.getElementById("bnav-cart-count"));
  bumpElement(document.getElementById("nk-cart-btn"), "cart-button-bump");
}

function flyToCart(fromElement, label) {
  const target = document.getElementById("nk-cart-count") || document.getElementById("nk-cart-btn");
  if (!fromElement || !target) return;

  const from = fromElement.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const chip = document.createElement("div");
  chip.className = "fly-chip";
  chip.textContent = label;
  chip.style.left = `${from.left + from.width / 2}px`;
  chip.style.top = `${from.top + from.height / 2}px`;
  chip.style.setProperty("--fly-x", `${to.left + to.width / 2 - (from.left + from.width / 2)}px`);
  chip.style.setProperty("--fly-y", `${to.top + to.height / 2 - (from.top + from.height / 2)}px`);
  document.body.appendChild(chip);
  chip.addEventListener("animationend", () => chip.remove(), { once: true });
}

function saveCart() {
  localStorage.setItem("nk-cart", JSON.stringify(cart));
  updateCartUI();
}

function formatPrice(value) {
  return "Rs." + Number(value || 0).toLocaleString("en-IN");
}

function getCartTotal() {
  const sub = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  let disc = 0;
  if (appliedCoupon) {
    const coupon = COUPONS[appliedCoupon];
    if (!coupon) appliedCoupon = null;
    else {
    if (coupon.type === "percent") disc = Math.min(Math.round((sub * Number(coupon.value || 0)) / 100), Number(coupon.max || Infinity));
    if (coupon.type === "flat") disc = Number(coupon.value || 0);
    }
  }
  const freeDeliveryAt = Number(siteSettings.freeDeliveryAt || 0);
  const deliveryFee = Number(siteSettings.deliveryFee || 0);
  const ship = appliedCoupon === "FREESHIP" || sub >= freeDeliveryAt ? 0 : deliveryFee;
  return { sub, disc, ship, total: sub - disc + ship };
}

function updateCartUI() {
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartCount = document.getElementById("nk-cart-count");
  cartCount.textContent = count;
  cartCount.style.display = count > 0 ? "flex" : "none";

  const bnav = document.getElementById("bnav-cart-count");
  if (bnav) {
    bnav.textContent = count;
    bnav.style.display = count > 0 ? "flex" : "none";
  }

  const container = document.getElementById("nk-cart-items");
  if (cart.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-icon">CART</div><h3>Cart is empty</h3><p>Add items to get started.</p></div>';
  } else {
    container.innerHTML = cart.map((item) => `
      <div class="cart-item">
        <span class="cart-item-emoji">${item.image ? `<img src="${item.image}" alt="">` : item.icon}</span>
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-brand">${item.brand} | ${item.variant || ""}</div>
          <div class="cart-item-price">${formatPrice(item.price * item.qty)}</div>
        </div>
        <div class="cart-qty-controls">
          <button class="qty-btn qty-minus" onclick="changeProductQty('${item.id}', -1, this)" aria-label="Remove one ${item.name}">-</button>
          <span class="qty-val">${item.qty}</span>
          <button class="qty-btn qty-plus" onclick="changeProductQty('${item.id}', 1, this)" aria-label="Add one ${item.name}">+</button>
        </div>
      </div>
    `).join("");
  }

  const { sub, disc, ship, total } = getCartTotal();
  document.getElementById("cart-subtotal").textContent = formatPrice(sub);
  document.getElementById("cart-delivery").textContent = ship === 0 ? "FREE" : formatPrice(ship);
  document.getElementById("cart-total").textContent = formatPrice(total);

  const discRow = document.getElementById("discount-row");
  if (disc > 0) {
    discRow.style.display = "flex";
    document.getElementById("cart-discount").textContent = "-" + formatPrice(disc);
  } else {
    discRow.style.display = "none";
  }

  const freeDeliveryAt = Number(siteSettings.freeDeliveryAt || 0);
  const deliveryProgress = freeDeliveryAt > 0 ? Math.min((sub / freeDeliveryAt) * 100, 100) : 100;
  document.getElementById("shipping-fill").style.width = deliveryProgress + "%";
  document.getElementById("shipping-msg").textContent = sub >= freeDeliveryAt
    ? "You get free delivery."
    : `Add ${formatPrice(freeDeliveryAt - sub)} more for free delivery`;
  document.getElementById("cart-item-count").textContent = `(${count} item${count !== 1 ? "s" : ""})`;
  const headerSummary = document.getElementById("cart-header-summary");
  if (headerSummary) {
    headerSummary.textContent = count > 0 ? `${formatPrice(total)} | ${ship === 0 ? "Free delivery" : `${formatPrice(ship)} delivery`}` : "No items yet";
  }
  syncProductButtons();
}

function addToCart(product) {
  haptic(HAPTICS.add, true);
  const existing = cart.find((item) => item.id === product.id);
  if (existing) existing.qty = Math.min(existing.qty + 1, product.stock);
  else cart.push({ id: product.id, name: product.name, brand: product.brand, price: product.price, icon: product.icon, image: product.image, variant: product.variant, qty: 1, stock: product.stock });
  saveCart();
  animateCartBadges();
  showToast(`${product.name} added | ${getCartQty(product.id)} in cart`);
}

function updateQty(id, qty) {
  haptic(qty <= 0 ? HAPTICS.remove : HAPTICS.select, true);
  if (qty <= 0) cart = cart.filter((item) => item.id !== id);
  else {
    const item = cart.find((entry) => entry.id === id);
    if (item) item.qty = Math.min(qty, item.stock);
  }
  saveCart();
}

function toggleCart() {
  haptic(HAPTICS.open, true);
  const panel = document.getElementById("nk-cart-panel");
  const overlay = document.getElementById("nk-cart-overlay");
  const isOpen = panel.classList.contains("open");
  panel.classList.toggle("open", !isOpen);
  overlay.style.display = isOpen ? "none" : "block";
  if (!isOpen) updateCartUI();
}

function applyCoupon() {
  const code = document.getElementById("coupon-input").value.trim().toUpperCase();
  const msg = document.getElementById("coupon-msg");
  const { sub } = getCartTotal();
  if (!COUPONS[code]) {
    haptic(HAPTICS.error, true);
    msg.textContent = "Invalid coupon code";
    msg.style.color = "var(--danger)";
    return;
  }
  const coupon = COUPONS[code];
  if (sub < Number(coupon.min || 0)) {
    haptic(HAPTICS.warning, true);
    msg.textContent = `Minimum order ${formatPrice(coupon.min)} required`;
    msg.style.color = "var(--danger)";
    return;
  }
  haptic(HAPTICS.success, true);
  appliedCoupon = code;
  msg.textContent = `${coupon.desc} applied`;
  msg.style.color = "var(--success)";
  updateCartUI();
}

function proceedCheckout() {
  if (cart.length === 0) {
    haptic(HAPTICS.warning, true);
    showToast("Add items to cart first");
    return;
  }
  const paymentSelect = document.getElementById("payment-method");
  const paymentMethod = paymentSelect?.value || "Cash on Delivery";
  const totals = getCartTotal();
  const now = new Date();
  const order = {
    id: "RK" + now.getTime(),
    createdAt: now.toISOString(),
    items: cart.map((item) => ({ ...item })),
    paymentMethod,
    paymentStatus: paymentMethod === "Cash on Delivery" ? "Pending" : "Paid",
    status: "New",
    coupon: appliedCoupon,
    totals,
  };
  const orders = getOrders();
  orders.unshift(order);
  saveOrders(orders);
  cart = [];
  appliedCoupon = null;
  saveCart();
  haptic(HAPTICS.success, true);
  showToast("Order placed and saved to admin dashboard");
  setTimeout(() => alert(`Order ${order.id}\nTotal: ${formatPrice(totals.total)}\nPayment: ${paymentMethod}\n\n${siteSettings.checkoutNote}`), 500);
}

let currentSlide = 0;
const totalSlides = 3;
let slideInterval;

function goToSlide(n) {
  currentSlide = n;
  document.getElementById("nk-banner-track").style.transform = `translateX(-${n * 100}%)`;
  document.querySelectorAll(".dot").forEach((dot, i) => dot.classList.toggle("active", i === n));
}

function nextSlide() {
  goToSlide((currentSlide + 1) % totalSlides);
}

function prevSlide() {
  goToSlide((currentSlide - 1 + totalSlides) % totalSlides);
}

function startSlider() {
  slideInterval = setInterval(nextSlide, 3500);
}

function stopSlider() {
  clearInterval(slideInterval);
}

function renderProducts(products, gridId = "nk-product-grid") {
  const grid = document.getElementById(gridId);
  if (!products || products.length === 0) {
    grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">0</div><h3>No products available</h3><p>Admin can upload items from the dashboard.</p><a class="empty-admin-link" href="admin.html">Open admin panel</a></div>';
    return;
  }

  grid.innerHTML = products.map((product) => {
    const discount = product.compareAt ? Math.round(((product.compareAt - product.price) / product.compareAt) * 100) : 0;
    const badgeMap = { fresh: "badge-fresh", sale: "badge-sale", new: "badge-new", "best-seller": "badge-best-seller" };
    const badgeClass = badgeMap[product.badge] || "";
    const badgeLabel = product.badge ? product.badge.replace("-", " ").toUpperCase() : "";
    const rating = Math.max(0, Math.min(5, Math.round(Number(product.rating || 0))));
    const reviewCount = Number(product.reviews || 0);
    const stars = "*".repeat(rating) + "-".repeat(5 - rating);
    const qty = getCartQty(product.id);

    return `
      <div class="product-card" onclick="showProductDetails('${product.id}')">
        <button class="wishlist-btn" onclick="event.stopPropagation();showUtility('Wishlist')" aria-label="Save ${esc(product.name)}">
          <i class="fa-regular fa-heart"></i>
        </button>
        <div class="product-img">
          ${product.image ? `<img src="${esc(product.image)}" alt="${esc(product.name)}" loading="lazy">` : `<span>${esc(product.icon || initials(product.name))}</span>`}
          ${product.badge ? `<span class="product-badge ${badgeClass}">${badgeLabel}</span>` : ""}
          <div class="product-stepper ${qty > 0 ? "has-qty" : ""}" data-product-id="${product.id}" id="stepper-${product.id}" aria-label="${qty > 0 ? `${qty} in cart` : "Add to cart"}">
            <button class="product-step-btn product-minus" onclick="event.stopPropagation();changeProductQty('${product.id}', -1, this)" ${qty === 0 ? "disabled" : ""} aria-label="Remove one ${esc(product.name)}">-</button>
            <button class="product-add-btn" id="add-${product.id}" onclick="event.stopPropagation();addProductToCart('${product.id}', this)" ${product.stock === 0 ? "disabled" : ""} title="Add to cart" aria-label="Add ${esc(product.name)}">
              <span class="product-plus">+</span>
              <span class="product-qty-count">${qty}</span>
            </button>
            <button class="product-step-btn product-plus-btn" onclick="event.stopPropagation();addProductToCart('${product.id}', this)" ${product.stock === 0 ? "disabled" : ""} aria-label="Add one ${esc(product.name)}">+</button>
          </div>
        </div>
        <div class="product-info">
          <p class="product-brand">${esc(product.brand || "RK")}</p>
          <p class="product-name">${esc(product.name)}</p>
          ${product.variant ? `<p class="product-variant">${esc(product.variant)}</p>` : ""}
          <div class="product-rating">
            <span class="star">${stars}</span>
            <span class="rating-count">(${reviewCount.toLocaleString("en-IN")})</span>
          </div>
          <div class="price-row">
            <span class="price">${formatPrice(product.price)}</span>
            ${product.compareAt ? `<span class="price-old">${formatPrice(product.compareAt)}</span>` : ""}
            ${discount > 0 ? `<span class="price-off">${discount}% off</span>` : ""}
          </div>
          ${product.stock === 0 ? '<p class="stock-warning">Out of stock</p>' : product.stock <= 5 ? `<p class="stock-warning">Only ${product.stock} left</p>` : ""}
          <button class="quick-view-btn" onclick="event.stopPropagation();showProductDetails('${product.id}')">View details</button>
        </div>
      </div>
    `;
  }).join("");
}

function getCurrentProducts() {
  const searchInput = document.getElementById("nk-search-input");
  const query = searchInput?.value.trim().toLowerCase();
  if (query) {
    return NK_PRODUCTS.filter((product) =>
      product.name.toLowerCase().includes(query) ||
      product.brand.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query) ||
      (product.variant || "").toLowerCase().includes(query)
    );
  }
  return activeCategory === "all" ? [...NK_PRODUCTS] : NK_PRODUCTS.filter((product) => product.category === activeCategory);
}

function sortProducts(mode) {
  haptic(HAPTICS.select);
  let products = getCurrentProducts();
  if (mode === "price-low") products.sort((a, b) => a.price - b.price);
  if (mode === "discount") {
    products.sort((a, b) => ((b.compareAt || b.price) - b.price) - ((a.compareAt || a.price) - a.price));
  }
  if (mode === "popular") products.sort((a, b) => b.reviews - a.reviews);
  const gridId = document.getElementById("nk-search-results").style.display === "block" ? "nk-results-grid" : "nk-product-grid";
  renderProducts(products, gridId);
}

function showProductDetails(id) {
  haptic(HAPTICS.select);
  const product = NK_PRODUCTS.find((entry) => entry.id === id);
  if (!product) return;
  const overlay = document.getElementById("product-detail-overlay");
  const page = document.getElementById("product-detail-page");
  const content = document.getElementById("product-detail-content");
  const discount = product.compareAt ? Math.round(((product.compareAt - product.price) / product.compareAt) * 100) : 0;
  const rating = Math.max(0, Math.min(5, Math.round(Number(product.rating || 0))));
  const reviewCount = Number(product.reviews || 0);
  const stars = "*".repeat(rating) + "-".repeat(5 - rating);
  const stockText = product.stock > 10 ? "In stock" : product.stock > 0 ? `Only ${product.stock} left` : "Out of stock";
  const qty = getCartQty(product.id);

  content.innerHTML = `
    <div class="detail-media">
      ${product.image ? `<img src="${esc(product.image)}" alt="${esc(product.name)}">` : `<span>${esc(product.icon || initials(product.name))}</span>`}
      ${product.badge ? `<span class="product-badge detail-badge">${product.badge.replace("-", " ").toUpperCase()}</span>` : ""}
    </div>
    <div class="detail-info">
      <p class="detail-brand">${esc(product.brand || "RK")}</p>
      <h1 id="detail-name">${esc(product.name)}</h1>
      ${product.variant ? `<p class="detail-variant">${esc(product.variant)}</p>` : ""}
      <div class="detail-rating">
        <span class="star">${stars}</span>
        <span>${Number(product.rating || 0).toFixed(1)} rating | ${reviewCount.toLocaleString("en-IN")} reviews</span>
      </div>
      <div class="detail-price-row">
        <span class="detail-price">${formatPrice(product.price)}</span>
        ${product.compareAt ? `<span class="detail-price-old">${formatPrice(product.compareAt)}</span>` : ""}
        ${discount > 0 ? `<span class="detail-price-off">${discount}% off</span>` : ""}
      </div>
      <div class="detail-stock ${product.stock <= 5 ? "low" : ""}">${stockText}</div>
      <div class="detail-actions">
        <button class="detail-add-btn" onclick="addProductToCart('${product.id}', this)" ${product.stock === 0 ? "disabled" : ""}>
          <i class="fa-solid fa-cart-plus"></i>
          <span>${qty > 0 ? `Add more (${qty} in cart)` : "Add to Cart"}</span>
        </button>
        <button class="detail-cart-btn" onclick="closeProductDetails();toggleCart()">
          <i class="fa-solid fa-cart-shopping"></i>
          <span>View Cart</span>
        </button>
      </div>
      <div class="detail-highlights">
        <div><i class="fa-solid fa-truck-fast"></i><span>Fast local delivery</span></div>
        <div><i class="fa-solid fa-shield-halved"></i><span>Genuine brand product</span></div>
        <div><i class="fa-solid fa-rotate-left"></i><span>7-day easy returns</span></div>
      </div>
      <div class="detail-description">
        <h2>Product Details</h2>
        <p>${esc(product.name)} from ${esc(product.brand || "RK")}${product.variant ? `, ${esc(product.variant)},` : ""} is available at ${esc(siteSettings.siteName)} with reliable delivery and secure checkout.</p>
      </div>
    </div>
  `;

  overlay.style.display = "block";
  page.style.display = "block";
  document.body.classList.add("detail-open");
}

function closeProductDetails() {
  document.getElementById("product-detail-overlay").style.display = "none";
  document.getElementById("product-detail-page").style.display = "none";
  document.body.classList.remove("detail-open");
}

function addProductToCart(id, sourceButton) {
  const product = NK_PRODUCTS.find((entry) => entry.id === id);
  if (!product) return;
  addToCart(product);
  const btn = sourceButton || document.getElementById("add-" + id);
  if (btn) {
    flyToCart(btn, product.icon);
    btn.classList.add("added");
    document.getElementById("stepper-" + id)?.classList.add("has-qty");
    setTimeout(() => {
      btn.classList.remove("added");
      syncProductButtons();
    }, 650);
  }
}

function changeProductQty(id, delta, sourceButton) {
  const product = NK_PRODUCTS.find((entry) => entry.id === id);
  if (!product) return;
  const current = getCartQty(id);
  const next = Math.max(0, Math.min(current + delta, product.stock));

  if (delta > 0) {
    addProductToCart(id, sourceButton);
    return;
  }

  updateQty(id, next);
  bumpElement(document.getElementById("stepper-" + id), "stepper-bump");
  animateCartBadges();
  showToast(next > 0 ? `${product.name} | ${next} in cart` : `${product.name} removed`);
}

let activeCategory = "all";

function filterByCategory(cat) {
  haptic(HAPTICS.select);
  activeCategory = cat;
  document.querySelectorAll(".cat-btn").forEach((button) => button.classList.remove("active"));
  const btn = [...document.querySelectorAll(".cat-btn")].find((button) => button.getAttribute("onclick")?.includes(`'${cat}'`));
  if (btn) btn.classList.add("active");

  document.getElementById("nk-search-results").style.display = "none";
  document.getElementById("nk-main-content").style.display = "block";

  const filtered = cat === "all" ? NK_PRODUCTS : NK_PRODUCTS.filter((product) => product.category === cat);
  const titles = {
    all: "Best Sellers",
    vegetables: "Fresh Vegetables",
    fruits: "Fresh Fruits",
    dairy: "Dairy and Eggs",
    staples: "Daily Staples",
    snacks: "Snacks and Beverages",
    beverages: "Beverages",
    electronics: "Electronics",
    prestige: "Prestige Kitchenware",
    "personal-care": "Personal Care",
    cleaning: "Home and Cleaning",
    baby: "Baby and Kids",
  };
  document.getElementById("nk-section-title").textContent = titles[cat] || "Products";
  renderProducts(filtered, "nk-product-grid");
}

function handleSearch(q) {
  const clear = document.getElementById("nk-search-clear");
  if (clear) clear.style.display = q ? "inline" : "none";
  if (!q.trim()) {
    document.getElementById("nk-search-results").style.display = "none";
    document.getElementById("nk-main-content").style.display = "block";
    return;
  }

  const low = q.toLowerCase();
  const results = NK_PRODUCTS.filter((product) =>
    product.name.toLowerCase().includes(low) ||
    product.brand.toLowerCase().includes(low) ||
    product.category.toLowerCase().includes(low) ||
    (product.variant || "").toLowerCase().includes(low)
  );

  document.getElementById("nk-search-results").style.display = "block";
  document.getElementById("nk-main-content").style.display = "none";
  document.getElementById("nk-results-title").textContent = `Search: "${q}" (${results.length} results)`;
  renderProducts(results, "nk-results-grid");
}

function clearSearch() {
  haptic(HAPTICS.light);
  document.querySelectorAll("#nk-search-input, #nk-mobile-search input").forEach((input) => {
    input.value = "";
  });
  document.getElementById("nk-search-clear").style.display = "none";
  document.getElementById("nk-search-results").style.display = "none";
  document.getElementById("nk-main-content").style.display = "block";
}

function showAllCategories() {
  haptic(HAPTICS.select);
  filterByCategory("all");
  document.getElementById("nk-categories").scrollIntoView({ behavior: "smooth", block: "center" });
}

function focusSearch() {
  haptic(HAPTICS.light);
  const mobileSearch = document.querySelector("#nk-mobile-search input");
  const desktopSearch = document.getElementById("nk-search-input");
  const input = window.matchMedia("(max-width: 768px)").matches ? mobileSearch : desktopSearch;
  input?.focus();
}

function applySiteSettings() {
  siteSettings = getSiteSettings();
  COUPONS = getCoupons();
  document.title = `${siteSettings.siteName} - ${siteSettings.siteSub}`;
  document.querySelectorAll(".logo-main").forEach((el) => { el.textContent = siteSettings.siteName; });
  document.querySelectorAll(".logo-sub").forEach((el) => { el.textContent = siteSettings.siteSub; });
  document.querySelectorAll(".loc-val").forEach((el) => { el.textContent = siteSettings.deliveryLabel; });
  const announcement = document.querySelector(".commerce-strip span:first-child");
  if (announcement) announcement.innerHTML = `<i class="fa-solid fa-bolt"></i> ${esc(siteSettings.announcement)}`;
  const heroTitle = document.querySelector(".brand-banner h2");
  if (heroTitle) heroTitle.innerHTML = esc(siteSettings.heroTitle).replace(/\n/g, "<br>");
  const heroText = document.querySelector(".brand-banner p");
  if (heroText) heroText.textContent = siteSettings.heroText;
  const footerBrand = document.querySelector(".footer-brand-head strong");
  if (footerBrand) footerBrand.textContent = siteSettings.siteName;
  const footerSub = document.querySelector(".footer-brand-head p");
  if (footerSub) footerSub.textContent = siteSettings.siteSub;
  const deliveryTrust = document.querySelector("#nk-trust .trust-item:first-child .t-sub");
  if (deliveryTrust) deliveryTrust.textContent = `Above ${formatPrice(siteSettings.freeDeliveryAt)}`;
}

function reloadAdminData() {
  NK_PRODUCTS = getProducts();
  COUPONS = getCoupons();
  siteSettings = getSiteSettings();
  cart = cart.filter((item) => NK_PRODUCTS.some((product) => product.id === item.id));
  saveCart();
  filterByCategory(activeCategory);
  applySiteSettings();
}

function showUtility(name) {
  haptic(HAPTICS.light);
  showToast(`${name} coming soon`);
}

let toastTimeout;
function showToast(msg) {
  let toast = document.getElementById("nk-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "nk-toast";
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.display = "block";
  toast.classList.remove("toast-pop");
  void toast.offsetWidth;
  toast.classList.add("toast-pop");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.style.display = "none";
    toast.classList.remove("toast-pop");
  }, 2500);
}

document.addEventListener("pointerdown", (event) => {
  const target = event.target.closest("button, a, .dot, .deal-card, .product-card");
  if (!target) return;
  touchPulse(target);
  makeRipple(event, target);
  haptic(HAPTICS.tap);
}, { passive: true });

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeProductDetails();
});

document.getElementById("nk-hero").addEventListener("mouseenter", stopSlider);
document.getElementById("nk-hero").addEventListener("mouseleave", startSlider);
window.addEventListener("storage", (event) => {
  if ([PRODUCT_STORAGE_KEY, SETTINGS_STORAGE_KEY, COUPON_STORAGE_KEY].includes(event.key)) reloadAdminData();
});
applySiteSettings();
startSlider();
renderProducts(NK_PRODUCTS, "nk-product-grid");
updateCartUI();
initScrollReveal();

function initScrollReveal() {
  const card = document.getElementById("scroll-reveal-card");
  const header = document.querySelector(".scroll-reveal-header");
  if (!card) return;

  let raf = null;

  function update() {
    raf = null;
    const rect = card.parentElement.getBoundingClientRect();
    const winH = window.innerHeight;
    // progress: 0 = section bottom just entered viewport, 1 = animation complete
    const progress = Math.min(1, Math.max(0, (winH - rect.top) / (winH * 0.85)));

    const rotateX = 20 * (1 - progress);
    const scale = 1.05 - 0.05 * progress;
    card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) scale(${scale})`;
    if (header) header.style.transform = `translateY(${-38 * progress}px)`;
  }

  window.addEventListener("scroll", () => {
    if (!raf) raf = requestAnimationFrame(update);
  }, { passive: true });

  update();
}
