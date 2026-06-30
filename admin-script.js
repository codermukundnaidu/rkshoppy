const PRODUCT_KEY = "rk-admin-products";
const ORDER_KEY = "rk-admin-orders";
const SETTINGS_KEY = "rk-admin-settings";
const COUPON_KEY = "rk-admin-coupons";
const PASSWORD_KEY = "rk-admin-password";
const SESSION_KEY = "rk-admin-session";
const DEFAULT_PASSWORD = "rkshoppy8899";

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

function $(id) {
  return document.getElementById(id);
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function money(value) {
  return "Rs." + Number(value || 0).toLocaleString("en-IN");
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

function initials(name = "RK") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "RK";
}

function getPassword() {
  return localStorage.getItem(PASSWORD_KEY) || DEFAULT_PASSWORD;
}

function resetPasswordFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("reset-admin") !== "1") return;
  localStorage.setItem(PASSWORD_KEY, DEFAULT_PASSWORD);
  sessionStorage.removeItem(SESSION_KEY);
  history.replaceState(null, "", window.location.pathname);
}

function getProducts() {
  return readJSON(PRODUCT_KEY, []);
}

function saveProducts(products) {
  writeJSON(PRODUCT_KEY, products);
}

function getOrders() {
  return readJSON(ORDER_KEY, []);
}

function saveOrders(orders) {
  writeJSON(ORDER_KEY, orders);
}

function getSettings() {
  return { ...DEFAULT_SETTINGS, ...readJSON(SETTINGS_KEY, {}) };
}

function getCoupons() {
  return readJSON(COUPON_KEY, DEFAULT_COUPONS);
}

function setAuthed(isAuthed) {
  $("admin-login").hidden = isAuthed;
  $("admin-app").hidden = !isAuthed;
  if (isAuthed) renderAll();
}

function checkSession() {
  setAuthed(sessionStorage.getItem(SESSION_KEY) === "yes");
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeek(date) {
  const day = date.getDay() || 7;
  const start = startOfDay(date);
  start.setDate(start.getDate() - day + 1);
  return start;
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function startOfYear(date) {
  return new Date(date.getFullYear(), 0, 1);
}

function salesSince(orders, start) {
  return orders
    .filter((order) => order.status !== "Cancelled" && new Date(order.createdAt) >= start)
    .reduce((sum, order) => sum + Number(order.totals?.total || 0), 0);
}

function renderStats() {
  const products = getProducts();
  const orders = getOrders();
  const now = new Date();
  const totalMoney = salesSince(orders, new Date(0));
  const paidMoney = orders
    .filter((order) => order.status !== "Cancelled" && order.paymentStatus === "Paid")
    .reduce((sum, order) => sum + Number(order.totals?.total || 0), 0);
  const pendingMoney = orders
    .filter((order) => order.status !== "Cancelled" && order.paymentStatus !== "Paid")
    .reduce((sum, order) => sum + Number(order.totals?.total || 0), 0);

  const cards = [
    ["Today", money(salesSince(orders, startOfDay(now))), "Sales today"],
    ["This Week", money(salesSince(orders, startOfWeek(now))), "Sales this week"],
    ["This Month", money(salesSince(orders, startOfMonth(now))), "Sales this month"],
    ["This Year", money(salesSince(orders, startOfYear(now))), "Sales this year"],
    ["Total Money", money(totalMoney), `${orders.length} total orders`],
    ["Paid", money(paidMoney), "Received payments"],
    ["Pending", money(pendingMoney), "COD or pending"],
    ["Products", products.length, "Items live on site"],
  ];

  $("admin-stats").innerHTML = cards.map(([label, value, note]) => `
    <article class="admin-stat-card">
      <span>${label}</span>
      <strong>${value}</strong>
      <small>${note}</small>
    </article>
  `).join("");
}

function renderProducts() {
  const query = $("admin-product-search").value.trim().toLowerCase();
  const products = getProducts().filter((product) =>
    [product.name, product.brand, product.category, product.variant].some((value) => String(value || "").toLowerCase().includes(query))
  );

  if (products.length === 0) {
    $("admin-product-list").innerHTML = '<div class="admin-empty">No products uploaded yet.</div>';
    return;
  }

  $("admin-product-list").innerHTML = products.map((product) => `
    <article class="admin-list-item">
      <div class="admin-thumb">${product.image ? `<img src="${esc(product.image)}" alt="">` : esc(product.icon || initials(product.name))}</div>
      <div>
        <strong>${esc(product.name)}</strong>
        <span>${esc(product.brand || "RK")} | ${esc(product.category)} | ${esc(product.variant || "No variant")}</span>
        <small>${money(product.price)} | Stock ${Number(product.stock || 0)}</small>
      </div>
      <div class="admin-row-actions">
        <button onclick="editProduct('${product.id}')"><i class="fa-solid fa-pen"></i></button>
        <button class="admin-danger-soft" onclick="deleteProduct('${product.id}')"><i class="fa-solid fa-trash"></i></button>
      </div>
    </article>
  `).join("");
}

function resetProductForm() {
  $("product-form").reset();
  $("product-id").value = "";
  $("product-preview").innerHTML = "";
  $("product-category").value = "staples";
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function saveProduct(event) {
  event.preventDefault();
  const fileImage = await readImageFile($("product-image-file").files[0]);
  const image = fileImage || $("product-image-url").value.trim();
  const name = $("product-name").value.trim();
  const id = $("product-id").value || "product-" + Date.now();
  const product = {
    id,
    name,
    brand: $("product-brand").value.trim() || "RK Super Shoppy",
    category: $("product-category").value,
    badge: $("product-badge").value,
    price: Number($("product-price").value || 0),
    compareAt: Number($("product-compare").value || 0) || null,
    stock: Number($("product-stock").value || 0),
    variant: $("product-variant").value.trim(),
    image,
    icon: initials(name),
    rating: 5,
    reviews: 0,
  };

  const products = getProducts();
  const index = products.findIndex((item) => item.id === id);
  if (index >= 0) products[index] = product;
  else products.unshift(product);
  saveProducts(products);
  resetProductForm();
  renderAll();
}

function editProduct(id) {
  const product = getProducts().find((item) => item.id === id);
  if (!product) return;
  $("product-id").value = product.id;
  $("product-name").value = product.name || "";
  $("product-brand").value = product.brand || "";
  $("product-category").value = product.category || "staples";
  $("product-badge").value = product.badge || "";
  $("product-price").value = product.price || 0;
  $("product-compare").value = product.compareAt || "";
  $("product-stock").value = product.stock || 0;
  $("product-variant").value = product.variant || "";
  $("product-image-url").value = product.image?.startsWith("data:") ? "" : product.image || "";
  $("product-preview").innerHTML = product.image ? `<img src="${esc(product.image)}" alt="">` : "";
  window.location.hash = "products";
}

function deleteProduct(id) {
  const products = getProducts();
  const product = products.find((item) => item.id === id);
  if (!product || !confirm(`Delete ${product.name}?`)) return;
  saveProducts(products.filter((item) => item.id !== id));
  const cart = readJSON("nk-cart", []).filter((item) => item.id !== id);
  writeJSON("nk-cart", cart);
  renderAll();
}

function renderOrders() {
  const orders = getOrders();
  $("orders-count").textContent = `${orders.length} orders`;
  if (orders.length === 0) {
    $("orders-list").innerHTML = '<div class="admin-empty">No orders yet. Checkout orders from the storefront will appear here.</div>';
    return;
  }

  $("orders-list").innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>Order</th>
          <th>Items</th>
          <th>Total</th>
          <th>Payment</th>
          <th>Status</th>
          <th>Date</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        ${orders.map((order) => `
          <tr>
            <td><strong>${esc(order.id)}</strong></td>
            <td>${order.items.map((item) => `${esc(item.name)} x ${item.qty}`).join("<br>")}</td>
            <td>${money(order.totals?.total)}</td>
            <td>
              <span>${esc(order.paymentMethod || "Cash on Delivery")}</span>
              <select onchange="updatePaymentStatus('${order.id}', this.value)">
                ${["Pending", "Paid", "Failed", "Refunded"].map((status) => `<option ${order.paymentStatus === status ? "selected" : ""}>${status}</option>`).join("")}
              </select>
            </td>
            <td>
              <select onchange="updateOrderStatus('${order.id}', this.value)">
                ${["New", "Accepted", "Packed", "Out for Delivery", "Delivered", "Cancelled"].map((status) => `<option ${order.status === status ? "selected" : ""}>${status}</option>`).join("")}
              </select>
            </td>
            <td>${new Date(order.createdAt).toLocaleString("en-IN")}</td>
            <td><button class="admin-danger-soft" onclick="deleteOrder('${order.id}')"><i class="fa-solid fa-trash"></i></button></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function updatePaymentStatus(id, status) {
  const orders = getOrders().map((order) => order.id === id ? { ...order, paymentStatus: status } : order);
  saveOrders(orders);
  renderAll();
}

function updateOrderStatus(id, status) {
  const orders = getOrders().map((order) => order.id === id ? { ...order, status } : order);
  saveOrders(orders);
  renderAll();
}

function deleteOrder(id) {
  if (!confirm(`Delete order ${id}?`)) return;
  saveOrders(getOrders().filter((order) => order.id !== id));
  renderAll();
}

function renderSettings() {
  const settings = getSettings();
  $("setting-site-name").value = settings.siteName;
  $("setting-site-sub").value = settings.siteSub;
  $("setting-delivery-label").value = settings.deliveryLabel;
  $("setting-announcement").value = settings.announcement;
  $("setting-hero-title").value = settings.heroTitle;
  $("setting-hero-text").value = settings.heroText;
  $("setting-delivery-fee").value = settings.deliveryFee;
  $("setting-free-delivery").value = settings.freeDeliveryAt;
  $("setting-checkout-note").value = settings.checkoutNote;
}

function saveSettings(event) {
  event.preventDefault();
  writeJSON(SETTINGS_KEY, {
    siteName: $("setting-site-name").value.trim() || DEFAULT_SETTINGS.siteName,
    siteSub: $("setting-site-sub").value.trim() || DEFAULT_SETTINGS.siteSub,
    deliveryLabel: $("setting-delivery-label").value.trim() || DEFAULT_SETTINGS.deliveryLabel,
    announcement: $("setting-announcement").value.trim() || DEFAULT_SETTINGS.announcement,
    heroTitle: $("setting-hero-title").value.trim() || DEFAULT_SETTINGS.heroTitle,
    heroText: $("setting-hero-text").value.trim() || DEFAULT_SETTINGS.heroText,
    deliveryFee: Number($("setting-delivery-fee").value || 0),
    freeDeliveryAt: Number($("setting-free-delivery").value || 0),
    checkoutNote: $("setting-checkout-note").value.trim() || DEFAULT_SETTINGS.checkoutNote,
  });
  alert("Site controls saved.");
}

function renderCoupons() {
  const coupons = getCoupons();
  $("coupon-list").innerHTML = Object.entries(coupons).map(([code, coupon]) => `
    <article class="admin-list-item">
      <div>
        <strong>${esc(code)}</strong>
        <span>${esc(coupon.desc || coupon.type)} | Min ${money(coupon.min)}</span>
      </div>
      <div class="admin-row-actions">
        <button onclick="fillCoupon('${esc(code)}')"><i class="fa-solid fa-pen"></i></button>
        <button class="admin-danger-soft" onclick="deleteCoupon('${esc(code)}')"><i class="fa-solid fa-trash"></i></button>
      </div>
    </article>
  `).join("");
}

function fillCoupon(code) {
  const coupon = getCoupons()[code];
  if (!coupon) return;
  $("coupon-code").value = code;
  $("coupon-type").value = coupon.type || "percent";
  $("coupon-value").value = coupon.value || 0;
  $("coupon-min").value = coupon.min || 0;
  $("coupon-max").value = coupon.max || "";
  $("coupon-desc").value = coupon.desc || "";
}

function saveCoupon(event) {
  event.preventDefault();
  const code = $("coupon-code").value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!code) return;
  const coupons = getCoupons();
  coupons[code] = {
    type: $("coupon-type").value,
    value: Number($("coupon-value").value || 0),
    min: Number($("coupon-min").value || 0),
    max: Number($("coupon-max").value || 0) || undefined,
    desc: $("coupon-desc").value.trim() || code,
  };
  writeJSON(COUPON_KEY, coupons);
  $("coupon-form").reset();
  renderCoupons();
}

function deleteCoupon(code) {
  const coupons = getCoupons();
  delete coupons[code];
  writeJSON(COUPON_KEY, coupons);
  renderCoupons();
}

function changePassword(event) {
  event.preventDefault();
  if ($("current-password").value !== getPassword()) {
    alert("Current password is incorrect.");
    return;
  }
  localStorage.setItem(PASSWORD_KEY, $("new-password").value);
  $("password-form").reset();
  alert("Admin password changed.");
}

function renderAll() {
  renderStats();
  renderProducts();
  renderOrders();
  renderSettings();
  renderCoupons();
}

$("admin-login-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const username = $("admin-username").value.trim().toLowerCase();
  const password = $("admin-password").value.trim();
  const ok = username === "admin" && password === getPassword();
  if (!ok) {
    $("admin-login-error").textContent = "Invalid admin username or password.";
    return;
  }
  $("admin-login-error").textContent = "";
  sessionStorage.setItem(SESSION_KEY, "yes");
  setAuthed(true);
});

$("admin-logout").addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_KEY);
  setAuthed(false);
});

$("product-form").addEventListener("submit", saveProduct);
$("reset-product-form").addEventListener("click", resetProductForm);
$("admin-product-search").addEventListener("input", renderProducts);
$("settings-form").addEventListener("submit", saveSettings);
$("coupon-form").addEventListener("submit", saveCoupon);
$("password-form").addEventListener("submit", changePassword);

$("product-image-file").addEventListener("change", async () => {
  const image = await readImageFile($("product-image-file").files[0]);
  $("product-preview").innerHTML = image ? `<img src="${esc(image)}" alt="">` : "";
});

$("clear-products-btn").addEventListener("click", () => {
  if (!confirm("Remove all products from the storefront?")) return;
  saveProducts([]);
  writeJSON("nk-cart", []);
  renderAll();
});

$("clear-orders-btn").addEventListener("click", () => {
  if (!confirm("Clear all orders and payment records?")) return;
  saveOrders([]);
  renderAll();
});

resetPasswordFromUrl();
checkSession();
