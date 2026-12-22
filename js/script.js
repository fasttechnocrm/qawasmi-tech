/* Al Qawasmi Tech storefront logic. Data lives in data/config.js, data/products.js and data/services.js. */
let lang = "ar",
  category = "all",
  showAll = false,
  cart = [],
  wishlist = [],
  selectedProduct = null,
  detailQuantity = 1,
  quoteConfig = null,
  appFilter = "all",
  toastTimer;
const $ = (s) => document.querySelector(s),
  $$ = (s) => document.querySelectorAll(s),
  t = (ar, en) => (lang === "ar" ? ar : en),
  icon = (n) => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`,
  escapeHTML = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function thumb(p) {
  return image(p).replace("/products/", "/products/thumbs/");
}
function image(p) {
  return CONFIG.images[p.image] || CONFIG.images.hero;
}
function name(p) {
  return t(p.ar, p.en);
}
function productById(id) {
  return PRODUCTS.find((p) => p.id === Number(id));
}
function price(p) {
  return p.price === null
    ? t("السعر حسب الطلب", "Request a quote")
    : new Intl.NumberFormat(lang, { style: "currency", currency: CONFIG.currency }).format(p.price);
}
function saveState() {
  try {
    localStorage.setItem("qawasmi-cart", JSON.stringify(cart));
    localStorage.setItem("qawasmi-wishlist", JSON.stringify(wishlist));
  } catch {
    notify(
      t("التخزين غير متاح، ستبقى السلة لهذه الجلسة.", "Storage unavailable. Cart is saved for this session only."),
    );
  }
  updateCount();
}
function restoreState() {
  try {
    const c = JSON.parse(localStorage.getItem("qawasmi-cart") || "[]");
    if (Array.isArray(c))
      cart = c
        .filter((x) => x && productById(x.id) && Number.isInteger(x.qty) && x.qty > 0)
        .map((x) => ({ id: Number(x.id), qty: Math.min(99, x.qty) }));
    const w = JSON.parse(localStorage.getItem("qawasmi-wishlist") || "[]");
    if (Array.isArray(w)) wishlist = [...new Set(w.map(Number).filter((id) => productById(id)))];
  } catch {
    cart = [];
    wishlist = [];
  }
  updateCount();
}
function updateCount() {
  $("#cartCount").textContent = String(cart.reduce((a, x) => a + x.qty, 0));
}
function notify(message) {
  $("#toast").textContent = message;
  $("#toast").classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("visible"), 3200);
}
function openDialog(id) {
  const dialog = $(id);
  if (!dialog.open) {
    dialog.showModal();
    document.body.style.overflow = "hidden";
  }
}
function closeDialog(dialog) {
  dialog.close();
  if (!document.querySelector("dialog[open]")) document.body.style.overflow = "";
}
function localize(root = document) {
  root.querySelectorAll("[data-ar]").forEach((el) => (el.textContent = el.dataset[lang]));
  root.querySelectorAll("[data-ar-placeholder]").forEach((el) => (el.placeholder = el.dataset[lang + "Placeholder"]));
}
function setLanguage() {
  lang = lang === "ar" ? "en" : "ar";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  $("#languageButton").textContent = lang === "ar" ? "EN" : "عربي";
  document.title = t("القواسمي تيك | مستقبل العرض الرقمي", "AL QAWASMI TECH | The Future of Digital Displays");
  localize();
  renderTabs();
  renderProducts();
  renderServices();
  renderApplications();
  if ($("#cartDialog").open) renderCart();
  if ($("#wishlistDialog").open) renderWishlist();
  if ($("#detailsDialog").open && selectedProduct) renderDetails(selectedProduct);
  updateConfigurator();
}
function renderTabs() {
  $("#categoryTabs").innerHTML = CATEGORIES.map(
    (c) => `<button class="tab ${category === c[0] ? "active" : ""}" data-cat="${c[0]}">${t(c[1], c[2])}</button>`,
  ).join("");
}
function filteredProducts() {
  const q = $("#productSearch").value.trim().toLowerCase(),
    environment = $("#environmentFilter").value,
    resolution = $("#resolutionFilter").value,
    pitch = $("#pitchFilter").value,
    bright = $("#brightnessFilter").value,
    size = $("#sizeFilter").value,
    max = $("#priceFilter").value;
  let items = PRODUCTS.filter(
    (p) =>
      (category === "all" || p.category === category) &&
      (!q ||
        [
          p.ar,
          p.en,
          p.pitch,
          p.resolution,
          p.descAr,
          p.descEn,
          (p.chips || []).join(" "),
          (CATEGORIES.find((c) => c[0] === p.category) || []).join(" "),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q)) &&
      (!environment || p.environment === environment) &&
      (!resolution || p.resolution === resolution) &&
      (!pitch || p.pitch === pitch) &&
      (!bright || (bright === "high" ? p.brightness >= 5000 : p.brightness < 5000)) &&
      (!size || p.size === size) &&
      (!max || (p.price !== null && p.price <= Number(max))),
  );
  const sort = $("#sortSelect").value;
  if (sort === "newest") items.sort((a, b) => b.newness - a.newness);
  if (sort === "low" || sort === "high")
    items.sort((a, b) =>
      a.price === null
        ? b.price === null
          ? 0
          : 1
        : b.price === null
          ? -1
          : sort === "low"
            ? a.price - b.price
            : b.price - a.price,
    );
  return items;
}
function card(p) {
  const cat = CATEGORIES.find((c) => c[0] === p.category);
  return `<article class="product-card" data-open-product="${p.id}" tabindex="0" aria-label="${escapeHTML(t("عرض تفاصيل ", "View details for ") + name(p))}"><div class="product-picture"><img src="${thumb(p)}" width="640" height="480" decoding="async" alt="${escapeHTML(name(p))}" loading="lazy"><span class="tag">${p.resolution}</span><button class="icon-btn ${wishlist.includes(p.id) ? "active" : ""}" data-wish="${p.id}" aria-label="${t("حفظ في المفضلة", "Save to wishlist")}" title="${t("حفظ في المفضلة", "Save to wishlist")}" aria-pressed="${wishlist.includes(p.id)}">${icon("heart")}</button></div><div class="product-info"><small>${cat ? t(cat[1], cat[2]) : ""}</small><h3><a href="#products" data-product="${p.id}">${name(p)}</a></h3><p>${t(p.descAr, p.descEn)}</p><div class="specs">${(p.chips || []).map((c) => `<span>${escapeHTML(String(c))}</span>`).join("")}</div><div class="product-footer"><button class="btn text small" data-product="${p.id}" title="${t("عرض التفاصيل", "View details")}"><strong>${price(p)}</strong></button><button class="icon-btn" data-add="${p.id}" aria-label="${t("أضف إلى السلة", "Add to cart")}" title="${t("أضف إلى السلة", "Add to cart")}">${icon("cart")}</button></div></div></article>`;
}
function renderProducts() {
  let items = filteredProducts();
  const anyFilter =
    category !== "all" ||
    $("#productSearch").value ||
    ["environment", "resolution", "pitch", "brightness", "size", "availability", "price"].some(
      (x) => $("#" + x + "Filter").value,
    );
  $("#productGrid").innerHTML = items.length
    ? (showAll || anyFilter ? items : items.slice(0, 4)).map(card).join("")
    : `<div class="empty">${t("لا توجد شاشات مطابقة. جرّب تغيير التصفية.", "No matching displays. Try changing your filters.")}</div>`;
  $("#showAllButton").hidden = showAll || anyFilter || items.length <= 4;
}
function addToCart(id, qty = 1) {
  const p = productById(id);
  if (!p) return;
  const item = cart.find((x) => x.id === p.id);
  if (item) item.qty = Math.min(99, item.qty + qty);
  else cart.push({ id: p.id, qty: Math.min(99, qty) });
  saveState();
  notify(t("أُضيفت الشاشة إلى سلة طلباتك", "Display added to your request cart"));
  if ($("#cartDialog").open) renderCart();
}
function toggleWishlist(id) {
  id = Number(id);
  if (!productById(id)) return;
  wishlist = wishlist.includes(id) ? wishlist.filter((x) => x !== id) : [...wishlist, id];
  saveState();
  renderProducts();
  if ($("#wishlistDialog").open) renderWishlist();
  notify(
    wishlist.includes(id)
      ? t("تم الحفظ في المفضلة", "Saved to your wishlist")
      : t("أُزيلت من المفضلة", "Removed from your wishlist"),
  );
}
function renderDetails(p) {
  selectedProduct = p;
  detailQuantity = 1;
  $("#detailsBody").innerHTML =
    `<div class="details-layout"><div><div class="details-photo"><img id="detailImage" src="${image(p)}" alt="${escapeHTML(name(p))}"></div><div class="gallery-thumbs"><button data-gallery="${image(p)}" aria-label="Product image"><img src="${image(p)}" alt="Product view"></button><button data-gallery="${CONFIG.images.hero}" aria-label="Illustrative installation"><img src="${CONFIG.images.hero}" alt="Illustrative installation"></button></div></div><div><div class="eyebrow">AL QAWASMI TECH</div><h2>${name(p)}</h2><p>${t(p.descAr, p.descEn)}</p><span class="tag">${t("المواصفات من كتالوجات " + p.resolution + " الرسمية — تُؤكَّد في عرض السعر", "Specifications from official " + p.resolution + " catalogs — confirmed in quotation")}</span><div class="technical">${(p.specs || []).map((x) => `<div>${t(x[0], x[1])}<strong dir="auto">${escapeHTML(String(x[2]))}</strong></div>`).join("")}<div>${t("الاستخدام", "Environment")}<strong>${p.environment === "indoor" ? t("داخلي", "Indoor") : t("خارجي / واجهات", "Outdoor / facades")}</strong></div><div>${t("السعر", "Price")}<strong>${t("حسب الطلب — عرض سعر", "On request — quotation")}</strong></div></div></div><p>${t("التركيب يتطلب مراجعة الموقع والتوصيلات الكهربائية والهيكل الحامل من فريق متخصص.", "Installation requires a professional site, power, and structural assessment.")}</p><div class="row wrap"><div class="quantity"><button class="icon-btn" id="detailMinus" aria-label="Decrease quantity">${icon("minus")}</button><span id="detailQty">1</span><button class="icon-btn" id="detailPlus" aria-label="Increase quantity">${icon("plus")}</button></div><button class="btn primary" id="detailAdd">${icon("cart")}${t("أضف إلى السلة", "Add to cart")}</button><button class="btn outline" data-product-quote="${p.id}">${t("عرض سعر", "Get a quote")}</button></div></div></div><div class="details-related"><h3>${t("حلول قد تناسبك", "Related solutions")}</h3><div class="row">${PRODUCTS.filter(
      (x) => x.id !== p.id && x.category === p.category,
    )
      .slice(0, 4)
      .map((x) => `<button class="btn outline small" data-product="${x.id}">${name(x)}</button>`)
      .join("")}</div></div>`;
  openDialog("#detailsDialog");
  try {
    window.CELINE_product && window.CELINE_product(p.id);
  } catch (e) {}
}
function totals() {
  const priced = cart.reduce((a, x) => {
      const p = productById(x.id);
      return a + (p && p.price !== null ? p.price * x.qty : 0);
    }, 0),
    unknown = cart.some((x) => productById(x.id)?.price === null);
  return { priced, unknown, count: cart.reduce((a, x) => a + x.qty, 0) };
}
function renderCart() {
  const total = totals();
  $("#cartBody").innerHTML = cart.length
    ? cart
        .map((item) => {
          const p = productById(item.id);
          if (!p) return "";
          return `<div class="cart-item"><img src="${thumb(p)}" decoding="async" alt="${escapeHTML(name(p))}"><div class="cart-item-info"><h4>${name(p)}</h4><small>${price(p)}</small><div class="row between" style="margin-top:12px"><div class="quantity"><button class="icon-btn" data-qty="${p.id}" data-delta="-1" aria-label="Decrease quantity">${icon("minus")}</button><span>${item.qty}</span><button class="icon-btn" data-qty="${p.id}" data-delta="1" aria-label="Increase quantity">${icon("plus")}</button></div><button class="icon-btn" data-remove="${p.id}" aria-label="Remove item">${icon("close")}</button></div></div></div>`;
        })
        .join("") +
      `<div class="cart-summary"><div class="row between"><span>${t("عدد الوحدات", "Total units")}</span><strong>${total.count}</strong></div><div class="row between"><span>${t("المجموع الفرعي", "Subtotal")}</span><strong>${total.unknown ? t("بانتظار عرض السعر", "Awaiting quotation") : new Intl.NumberFormat(lang, { style: "currency", currency: CONFIG.currency }).format(total.priced)}</strong></div><div class="row between"><span>${t("الإجمالي", "Total")}</span><strong>${total.unknown ? t("يحدد بعد المراجعة", "Subject to review") : new Intl.NumberFormat(lang, { style: "currency", currency: CONFIG.currency }).format(total.priced)}</strong></div><p class="form-note">${t("الأسعار والشحن والضرائب تُؤكد في عرض السعر. لم يتم خصم أي مبلغ.", "Prices, delivery, and taxes are confirmed in the quote. No amount has been charged.")}</p><button class="btn primary" id="checkoutButton">${t("تجهيز الطلب", "Prepare order")}${icon("arrow")}</button><button class="btn outline" id="cartQuote">${t("طلب عرض سعر للسلة", "Get a quote for this cart")}</button></div>`
    : `<div class="empty">${icon("cart")}<h3>${t("سلتك بانتظار رؤيتك", "Your cart awaits your vision")}</h3><p>${t("أضف الشاشات التي تناسب مشروعك.", "Add displays that suit your project.")}</p><button class="btn primary" id="cartExplore" style="margin-top:20px">${t("استكشف المنتجات", "Explore products")}</button></div>`;
}
function renderWishlist() {
  $("#wishlistBody").innerHTML = wishlist.length
    ? wishlist
        .map((id) => productById(id))
        .filter(Boolean)
        .map(card)
        .join("")
    : `<div class="empty">${t("لم تحفظ أي شاشات بعد.", "No saved displays yet.")}</div>`;
}
function configuration() {
  const width = Number($("#configWidth").value),
    height = Number($("#configHeight").value);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 0.5 || width > 30 || height < 0.5 || height > 15)
    return null;
  const pitch = Number($("#configPitch").value.slice(1));
  return {
    type: $("#configType").value,
    width,
    height,
    pitch: $("#configPitch").value,
    environment: $("#configEnvironment").value,
    mount: $("#configMount").value,
    resolution: $("#configResolution").value,
    area: width * height,
    pixels: [Math.round((width * 1000) / pitch), Math.round((height * 1000) / pitch)],
  };
}
function updateConfigurator() {
  const c = configuration();
  if (!c) {
    $("#configArea").textContent = "—";
    $("#configPixels").textContent = "—";
    return;
  }
  $("#configArea").textContent = `${Number(c.area.toFixed(2))} m²`;
  $("#configPixels").textContent = `${c.pixels[0]} × ${c.pixels[1]}`;
  $("#previewDimensions").textContent = ` ${c.width.toFixed(1)} × ${c.height.toFixed(1)} m`;
  $("#screenModel").style.aspectRatio = `${c.width}/${c.height}`;
  $("#screenModel").style.width = `${Math.min(88, Math.max(35, c.width * 14))}%`;
  $("#screenModel").style.opacity = c.type === "Transparent LED" ? ".7" : "1";
  $("#screenModel").style.borderBottomWidth = c.mount === "stand" ? "20px" : "8px";
}
function openQuote(p = null, config = null, fromCart = false) {
  quoteConfig = config;
  $("#quoteForm").hidden = false;
  $("#quoteSuccess").hidden = true;
  $("#quoteForm").reset();
  $("#quoteType").value = p
    ? name(p)
    : config
      ? config.type
      : fromCart
        ? t("شاشات سلة الطلبات", "Request cart displays")
        : t("حل عرض رقمي", "Digital display solution");
  $("#quoteDimensions").value = config ? `${config.width} × ${config.height} m` : "";
  $("#quoteEnvironment").value = config ? config.environment : p ? p.environment : "indoor";
  $("#quoteMessage").value = config
    ? `${config.type} | ${config.width} × ${config.height} m | ${config.pitch} | ${config.resolution} | ${config.mount} | ${config.area} m²`
    : fromCart
      ? cart.map((x) => `${name(productById(x.id))} × ${x.qty}`).join("\n")
      : "";
  openDialog("#quoteDialog");
}
function downloadRequest(kind, data) {
  const payload = {
    brand: CONFIG.brand,
    kind,
    status: "LOCAL_DRAFT_NOT_SUBMITTED",
    createdAt: new Date().toISOString(),
    ...data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = `al-qawasmi-${kind}-draft.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return payload;
}
function successHTML() {
  return `<div class="success-panel">${icon("check")}<h3>${t("مسودة طلبك جاهزة", "Your request draft is ready")}</h3><p>${t("تم تحميل الطلب على جهازك. لم يُرسل إلى الشركة ولم تتم معالجة أي مدفوعات. احتفظ بالملف لمشاركته مع فريقنا.", "Your draft was downloaded to this device. It has not been sent to the company and no payment was processed. Keep the file to share with our team.")}</p><button class="btn outline" data-close>${t("متابعة الاستكشاف", "Continue exploring")}</button></div>`;
}
function openCheckout() {
  if (!cart.length) return;
  closeDialog($("#cartDialog"));
  $("#checkoutForm").hidden = false;
  $("#checkoutSuccess").hidden = true;
  $("#checkoutSummary").innerHTML =
    `<h3>${t("ملخص الطلب", "Order summary")}</h3><p class="form-note">${cart.map((x) => `${escapeHTML(name(productById(x.id)))} × ${x.qty}`).join("<br>")}<br>${t("الإجمالي: بانتظار عرض السعر", "Total: awaiting quotation")}</p>`;
  openDialog("#checkoutDialog");
}
function renderServices() {
  $("#serviceGrid").innerHTML = SERVICES.map(
    (s) => `<article class="service reveal">${icon(s[0])}<h3>${t(s[1], s[2])}</h3><p>${t(s[3], s[4])}</p></article>`,
  ).join("");
  observeReveals();
}
function renderApplications() {
  const apps = [
    { category: "commercial", image: "outdoor", ar: "المباني والمساحات التجارية", en: "Commercial buildings" },
    { category: "retail", image: "interactive", ar: "تجارب تسوق تفاعلية", en: "Interactive retail experiences" },
    { category: "corporate", image: "indoor", ar: "مساحات عمل ملهمة", en: "Inspiring corporate spaces" },
  ];
  $("#applicationGrid").innerHTML = apps
    .filter((x) => appFilter === "all" || x.category === appFilter)
    .map(
      (x) =>
        `<a class="application" href="#products" data-category="${{ outdoor: "cyberpunk", interactive: "smartfilm", indoor: "mls" }[x.image] || "all"}"><img src="${CONFIG.images[x.image]}" alt="${t(x.ar, x.en)} — illustrative" loading="lazy"><div class="application-label"><small>${t("تطبيق توضيحي", "ILLUSTRATIVE APPLICATION")}</small><h3>${t(x.ar, x.en)}</h3></div></a>`,
    )
    .join("");
}
let revealObserver;
function observeReveals() {
  if (!revealObserver)
    revealObserver = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            revealObserver.unobserve(e.target);
          }
        }),
      { threshold: 0.08 },
    );
  $$(".reveal:not(.in)").forEach((el) => revealObserver.observe(el));
}
function selectCategory(value) {
  category = value;
  showAll = true;
  renderTabs();
  renderProducts();
}
function resetFilters() {
  category = "all";
  $("#productSearch").value = "";
  ["environment", "resolution", "pitch", "brightness", "size", "availability", "price"].forEach(
    (x) => ($("#" + x + "Filter").value = ""),
  );
  $("#sortSelect").value = "featured";
  showAll = false;
  renderTabs();
  renderProducts();
}
function contact(channel) {
  const value = CONFIG.contact[channel];
  if (!value) {
    notify(
      t(
        "بيانات التواصل الرسمية غير مضافة بعد. يمكنك تحميل طلب التواصل.",
        "Official contact details are not configured yet. You can download a contact request.",
      ),
    );
    $("#contact").scrollIntoView({ behavior: "smooth" });
    return;
  }
  if (channel === "whatsapp") window.open(`https://wa.me/${value.replace(/\D/g, "")}`, "_blank", "noopener");
  else window.location.href = channel === "email" ? `mailto:${value}` : `tel:${value}`;
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("button,a");
  if (!target) {
    const card = e.target.closest(".product-card[data-open-product]");
    if (card && !e.target.closest("input,select,textarea,label,[contenteditable],[role=button],[role=link]")) {
      const p = productById(card.dataset.openProduct);
      if (p) renderDetails(p);
    }
    return;
  }
  if (target.hasAttribute("data-close")) {
    closeDialog(target.closest("dialog"));
    return;
  }
  if (target.dataset.cat) {
    selectCategory(target.dataset.cat);
    return;
  }
  if (target.dataset.category) {
    selectCategory(target.dataset.category);
  }
  if (target.dataset.product) {
    e.preventDefault();
    const p = productById(target.dataset.product);
    if (p) renderDetails(p);
  }
  if (target.dataset.add) addToCart(Number(target.dataset.add));
  if (target.dataset.wish) toggleWishlist(target.dataset.wish);
  if (target.hasAttribute("data-quote")) openQuote();
  if (target.dataset.solutionQuote) {
    openQuote();
    $("#quoteType").value = target.dataset.solutionQuote;
  }
  if (target.dataset.productQuote) {
    const p = productById(target.dataset.productQuote);
    closeDialog($("#detailsDialog"));
    openQuote(p);
  }
  if (target.dataset.remove) {
    cart = cart.filter((x) => x.id !== Number(target.dataset.remove));
    saveState();
    renderCart();
  }
  if (target.dataset.qty) {
    const item = cart.find((x) => x.id === Number(target.dataset.qty));
    if (item) {
      item.qty = Math.max(1, Math.min(99, item.qty + Number(target.dataset.delta)));
      saveState();
      renderCart();
    }
  }
  if (target.dataset.gallery) $("#detailImage").src = target.dataset.gallery;
  if (target.dataset.contact) contact(target.dataset.contact);
  if (target.dataset.appFilter) {
    appFilter = target.dataset.appFilter;
    $$("[data-app-filter]").forEach((b) => b.classList.toggle("active", b.dataset.appFilter === appFilter));
    renderApplications();
  }
  switch (target.id) {
    case "detailMinus":
      detailQuantity = Math.max(1, detailQuantity - 1);
      $("#detailQty").textContent = detailQuantity;
      break;
    case "detailPlus":
      detailQuantity = Math.min(99, detailQuantity + 1);
      $("#detailQty").textContent = detailQuantity;
      break;
    case "detailAdd":
      if (selectedProduct) addToCart(selectedProduct.id, detailQuantity);
      break;
    case "checkoutButton":
      openCheckout();
      break;
    case "cartQuote":
      closeDialog($("#cartDialog"));
      openQuote(null, null, true);
      break;
    case "cartExplore":
      closeDialog($("#cartDialog"));
      $("#products").scrollIntoView();
      break;
  }
  if (target.closest("#menuDialog") && target.tagName === "A") closeDialog($("#menuDialog"));
});
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches(".product-card[data-open-product]")) {
    e.preventDefault();
    if (e.repeat) return;
    const p = productById(e.target.dataset.openProduct);
    if (p) renderDetails(p);
  }
});
$$("dialog").forEach((d) => {
  d.addEventListener("click", (e) => {
    if (e.target === d) {
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(d);
    }
  });
  d.addEventListener("close", () => {
    if (!document.querySelector("dialog[open]")) document.body.style.overflow = "";
  });
  d.addEventListener("cancel", () => (document.body.style.overflow = ""));
});
$("#languageButton").onclick = setLanguage;
$("#cartButton").onclick = () => {
  renderCart();
  openDialog("#cartDialog");
};
$("#wishlistButton").onclick = () => {
  renderWishlist();
  openDialog("#wishlistDialog");
};
$("#accountButton").onclick = () => openDialog("#accountDialog");
$("#accountWishlist").onclick = () => {
  closeDialog($("#accountDialog"));
  renderWishlist();
  openDialog("#wishlistDialog");
};
$("#menuButton").onclick = () => openDialog("#menuDialog");
$("#searchButton").onclick = () => {
  $("#products").scrollIntoView();
  setTimeout(() => $("#productSearch").focus(), 250);
};
$("#backTop").onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
$("#filterButton").onclick = () => {
  const open = $("#advancedFilters").classList.toggle("open");
  $("#filterButton").setAttribute("aria-expanded", String(open));
};
$("#resetFilters").onclick = resetFilters;
$("#showAllButton").onclick = () => {
  showAll = true;
  renderProducts();
};
let searchTimer;
$("#productSearch").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderProducts, 180);
});
$("#sortSelect").onchange = renderProducts;
$$("#advancedFilters input,#advancedFilters select").forEach((el) => el.addEventListener("input", renderProducts));
$$(".config-fields input,.config-fields select").forEach((el) => el.addEventListener("input", updateConfigurator));
$("#configQuote").onclick = () => {
  const c = configuration();
  if (!c) {
    notify(
      t(
        "أدخل عرضاً بين 0.5 و30 متراً وارتفاعاً بين 0.5 و15 متراً.",
        "Enter a width from 0.5 to 30 m and a height from 0.5 to 15 m.",
      ),
    );
    return;
  }
  openQuote(null, c);
};
let rotated = false,
  dimmed = false;
$("#rotatePreview").onclick = () => {
  rotated = !rotated;
  $("#screenModel").style.transform = rotated ? "rotateY(-20deg) rotateX(3deg)" : "rotateY(15deg) rotateX(3deg)";
};
$("#brightnessPreview").onclick = () => {
  dimmed = !dimmed;
  $("#screenModel").style.filter = dimmed ? "brightness(.55)" : "brightness(1)";
};
$("#quoteForm").onsubmit = (e) => {
  e.preventDefault();
  downloadRequest("quote", { customer: Object.fromEntries(new FormData(e.target)), configuration: quoteConfig });
  $("#quoteForm").hidden = true;
  $("#quoteSuccess").hidden = false;
  $("#quoteSuccess").innerHTML = successHTML();
};
$("#checkoutForm").onsubmit = (e) => {
  e.preventDefault();
  if (!cart.length) return;
  downloadRequest("order", {
    customer: Object.fromEntries(new FormData(e.target)),
    items: cart.map((x) => ({
      product: productById(x.id).en,
      id: x.id,
      quantity: x.qty,
      unitPrice: productById(x.id).price,
    })),
    total: totals().unknown ? null : totals().priced,
    currency: CONFIG.currency,
  });
  $("#checkoutForm").hidden = true;
  $("#checkoutSuccess").hidden = false;
  $("#checkoutSuccess").innerHTML = successHTML();
};
$("#contactForm").onsubmit = (e) => {
  e.preventDefault();
  downloadRequest("contact", { customer: Object.fromEntries(new FormData(e.target)) });
  notify(t("تم تحميل مسودة التواصل. لم يتم إرسالها.", "Contact draft downloaded. It has not been sent."));
};
let scrollScheduled = false;
window.addEventListener(
  "scroll",
  () => {
    if (scrollScheduled) return;
    scrollScheduled = true;
    requestAnimationFrame(() => {
      $("#header").classList.toggle("scrolled", window.scrollY > 20);
      $("#backTop").classList.toggle("visible", window.scrollY > 600);
      scrollScheduled = false;
    });
  },
  { passive: true },
);
$$("[data-image]").forEach((el) => (el.src = CONFIG.images[el.dataset.image]));
restoreState();
renderTabs();
renderProducts();
renderServices();
renderApplications();
updateConfigurator();
observeReveals();
requestAnimationFrame(() => $("#loader").classList.add("loaded"));
setTimeout(() => $("#loader").remove(), 600);
// Browser-only visual layer: scroll-linked choreography, pointer depth and a procedural wave field.
// This fallback and background remain independent of the bundled 3D cinema.
function initVisualExperience() {
  if (typeof window.matchMedia !== "function") return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)"),
    fine = window.matchMedia("(pointer:fine)"),
    canvas = $("#techAtmosphere"),
    hero = $("#futureHero"),
    track = $("#home"),
    story = $("#pixelStory");
  const modules = [
    [-42, -28, -12],
    [0, -55, 8],
    [42, -28, 12],
    [-42, 28, -10],
    [0, 55, 6],
    [42, 28, 10],
  ];
  $("#moduleWall").innerHTML = modules
    .map(
      (m, i) =>
        `<div class="led-module" style="--mx:${m[0]};--my:${m[1]};--mr:${m[2]};--col:${i % 3};--row:${Math.floor(i / 3)}"><img src="${CONFIG.images.indoor}" alt="" aria-hidden="true"></div>`,
    )
    .join("");
  let scheduled = false,
    pointer = { x: 0, y: 0 },
    ctx = null,
    width = 0,
    height = 0,
    colors = [],
    lastFrame = 0,
    frameId = 0;
  try {
    ctx = canvas.getContext("2d");
  } catch {}
  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const styles = getComputedStyle(document.documentElement);
    colors = ["--primary", "--blue", "--violet"].map((x) => styles.getPropertyValue(x).trim());
    updateScroll();
  }
  function updateScroll() {
    scheduled = false;
    const available = Math.max(1, track.offsetHeight - hero.offsetHeight),
      progress = Math.max(0, Math.min(1, -track.getBoundingClientRect().top / available));
    hero.style.setProperty("--scene-progress", reduce.matches ? 0 : progress.toFixed(4));
    const rect = story.getBoundingClientRect(),
      assembly = Math.max(
        0,
        Math.min(1, (window.innerHeight * 0.7 - rect.top) / Math.max(1, story.offsetHeight * 0.55)),
      );
    story.style.setProperty("--assembly", reduce.matches ? 1 : assembly.toFixed(4));
    $$(".section-head,.about-visual").forEach((el, i) => (el.style.transitionDelay = `${(i % 3) * 70}ms`));
  }
  function requestScroll() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(updateScroll);
    }
  }
  function draw(time) {
    frameId = 0;
    if (!ctx || document.hidden) return;
    if (time - lastFrame < (width < 700 ? 42 : 30)) {
      frameId = requestAnimationFrame(draw);
      return;
    }
    lastFrame = time;
    ctx.clearRect(0, 0, width, height);
    const phase = reduce.matches ? 0 : time * 0.00028,
      scroll = window.scrollY * 0.0004;
    // Multiple fine ribbons form a luminous signal surface, rather than decorative blobs.
    for (let band = 0; band < 3; band++) {
      const base = height * (0.42 + band * 0.17),
        gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, colors[band % 3]);
      gradient.addColorStop(0.5, colors[(band + 1) % 3]);
      gradient.addColorStop(1, colors[(band + 2) % 3]);
      ctx.strokeStyle = gradient;
      for (let line = 0; line < (width < 700 ? 7 : 13); line++) {
        ctx.beginPath();
        ctx.lineWidth = line === 3 ? 1.3 : 0.65;
        ctx.globalAlpha = line === 3 ? 0.34 : 0.1;
        for (let x = 0; x <= width; x += width < 700 ? 18 : 24) {
          const nx = x / width,
            y =
              base +
              Math.sin(nx * 7 + phase + band + scroll) * height * 0.07 +
              Math.sin(nx * 12 - phase * 0.7 + line * 0.065) * height * 0.025 +
              line * 5 +
              pointer.y * 12 * Math.sin(nx * Math.PI);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    // Drifting wireframe display silhouettes move with the signal, never above interactive content.
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 6; i++) {
      const x = ((i * 0.193 * width + phase * 18) % (width + 100)) - 70,
        y = height * (0.18 + (i % 3) * 0.26) + Math.sin(phase + i) * 14 + pointer.y * 8,
        w = 28 + (i % 3) * 15,
        h = w * 0.6;
      ctx.strokeStyle = colors[i % 3];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(phase * 0.3 + i) * 0.14);
      ctx.strokeRect(0, 0, w, h);
      ctx.beginPath();
      ctx.moveTo(w / 2, h);
      ctx.lineTo(w / 2, h + 7);
      ctx.moveTo(w * 0.3, h + 7);
      ctx.lineTo(w * 0.7, h + 7);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (!reduce.matches) frameId = requestAnimationFrame(draw);
  }
  function resume() {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    if (!document.hidden) frameId = requestAnimationFrame(draw);
  }
  document.addEventListener(
    "pointermove",
    (e) => {
      if (reduce.matches || !fine.matches) return;
      pointer.x = (e.clientX / width - 0.5) * 2;
      pointer.y = (e.clientY / height - 0.5) * 2;
      hero.style.setProperty("--pointer-x", pointer.x.toFixed(3));
      hero.style.setProperty("--pointer-y", pointer.y.toFixed(3));
      const card = e.target.closest(".product-card");
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--tilt-y", `${((e.clientX - r.left) / r.width - 0.5) * 7}deg`);
        card.style.setProperty("--tilt-x", `${((e.clientY - r.top) / r.height - 0.5) * -5}deg`);
      }
    },
    { passive: true },
  );
  document.addEventListener("pointerout", (e) => {
    const card = e.target.closest(".product-card");
    if (card && !card.contains(e.relatedTarget)) {
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
    }
  });
  window.addEventListener("scroll", requestScroll, { passive: true });
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", resume);
  reduce.addEventListener("change", () => {
    updateScroll();
    resume();
  });
  resize();
  resume();
}
initVisualExperience();
