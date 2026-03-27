document.addEventListener("DOMContentLoaded", () => {
  initApp();
});

function initApp() {
  highlightCurrentNavigation();
  initCatalogPage();
  initHomeFeaturedSection();
}

/* ========================================
   NAVEGAÇÃO ATIVA
======================================== */
function highlightCurrentNavigation() {
  let attempts = 0;
  const maxAttempts = 40;

  const timer = setInterval(() => {
    attempts += 1;

    const navLinks = document.querySelectorAll(
      ".store-main-nav a, .store-mobile-nav a"
    );

    if (!navLinks.length && attempts < maxAttempts) {
      return;
    }

    clearInterval(timer);

    const currentFile = getCurrentPageFile();

    navLinks.forEach((link) => {
      const href = link.getAttribute("href") || "";
      const linkFile = getFileFromHref(href);

      const isStorePage =
        currentFile === "produtos.html" || currentFile === "produto.html";

      const isCurrent =
        linkFile === currentFile ||
        (isStorePage && linkFile === "produtos.html");

      link.classList.toggle("is-current", Boolean(isCurrent));
    });
  }, 120);
}

function getCurrentPageFile() {
  const path = window.location.pathname;
  const file = path.split("/").pop();
  return file || "index.html";
}

function getFileFromHref(href) {
  if (!href || href.startsWith("#")) return "";
  const cleanHref = href.split("?")[0].split("#")[0];
  return cleanHref.split("/").pop();
}

/* ========================================
   CATÁLOGO / PRODUTOS.HTML
======================================== */
function initCatalogPage() {
  const catalogGrid =
    document.getElementById("catalogGrid") ||
    document.querySelector(".catalog-grid");

  if (!catalogGrid) return;

  const searchInput = document.getElementById("catalogSearch");
  const lineFilter = document.getElementById("lineFilter");
  const tempFilter = document.getElementById("tempFilter");
  const focusFilter = document.getElementById("focusFilter");
  const sortFilter = document.getElementById("catalogSort");
  const tagButtons = Array.from(document.querySelectorAll(".filter-tag"));
  const summaryText =
    document.querySelector(".store-catalog-summary-text p") ||
    document.querySelector(".catalog-summary p");

  const allProducts = Array.isArray(window.PRODUCTS_DATA)
    ? window.PRODUCTS_DATA
    : [];

  const initialState = getCatalogStateFromUrl();
  let activeTag = initialState.tag || "todos";

  const emptyState = ensureCatalogEmptyState(catalogGrid);

  if (searchInput && initialState.search) {
    searchInput.value = initialState.search;
  }

  setSelectByNormalizedValue(lineFilter, initialState.line);
  setSelectByNormalizedValue(tempFilter, initialState.temp);
  setSelectByNormalizedValue(focusFilter, initialState.focus);
  setSelectByNormalizedValue(sortFilter, initialState.sort);
  activeTag = setActiveTagByValue(tagButtons, activeTag);

  searchInput?.addEventListener("input", applyCatalogFilters);
  lineFilter?.addEventListener("change", applyCatalogFilters);
  tempFilter?.addEventListener("change", applyCatalogFilters);
  focusFilter?.addEventListener("change", applyCatalogFilters);
  sortFilter?.addEventListener("change", applyCatalogFilters);

  tagButtons.forEach((button) => {
    button.setAttribute("role", "button");
    button.setAttribute("tabindex", "0");

    button.addEventListener("click", () => {
      tagButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      activeTag = normalizeText(button.textContent);
      applyCatalogFilters();
    });

    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        button.click();
      }
    });
  });

  applyCatalogFilters({ skipUrlSync: true });

  function applyCatalogFilters(options = {}) {
    const rawSearchTerm = searchInput ? searchInput.value.trim() : "";
    const rawLineValue = lineFilter ? lineFilter.value : "Todas";
    const rawTempValue = tempFilter ? tempFilter.value : "Todas";
    const rawFocusValue = focusFilter ? focusFilter.value : "Todos";
    const rawSortValue = sortFilter ? sortFilter.value : "Destaques";

    const normalizedFilters = {
      searchTerm: normalizeText(rawSearchTerm),
      selectedLine: normalizeText(rawLineValue),
      selectedTemp: normalizeText(rawTempValue),
      selectedFocus: normalizeText(rawFocusValue),
      selectedSort: normalizeText(rawSortValue),
      activeTag
    };

    let filteredProducts = allProducts.filter((product) =>
      productMatchesCatalogFilters(product, normalizedFilters)
    );

    filteredProducts = sortCatalogProducts(
      filteredProducts,
      normalizedFilters.selectedSort
    );

    renderCatalogCards(catalogGrid, filteredProducts);

    const visibleCount = filteredProducts.length;
    const totalProducts = allProducts.length;

    updateCatalogSummary(summaryText, {
      totalProducts,
      visibleCount,
      rawSearchTerm,
      selectedLine: normalizedFilters.selectedLine,
      selectedTemp: normalizedFilters.selectedTemp,
      selectedFocus: normalizedFilters.selectedFocus,
      activeTag
    });

    emptyState.style.display = visibleCount === 0 ? "block" : "none";
    catalogGrid.style.display = visibleCount === 0 ? "none" : "grid";

    if (!options.skipUrlSync) {
      syncCatalogUrl({
        search: rawSearchTerm,
        line: rawLineValue,
        temp: rawTempValue,
        focus: rawFocusValue,
        sort: rawSortValue,
        tag: activeTag
      });
    }
  }
}

function ensureCatalogEmptyState(catalogGrid) {
  let emptyState = document.querySelector(".catalog-empty-state");

  if (emptyState) return emptyState;

  emptyState = document.createElement("div");
  emptyState.className = "catalog-empty-state";
  emptyState.style.display = "none";
  emptyState.innerHTML = `
    <strong>Nenhum produto encontrado</strong>
    <span>Tente buscar por outro nome, linha ou filtro.</span>
  `;

  catalogGrid.insertAdjacentElement("afterend", emptyState);
  return emptyState;
}

function productMatchesCatalogFilters(product, filters) {
  const searchableText = getProductSearchableText(product);
  const normalizedLine = normalizeText(product.line || "");
  const normalizedStatus = normalizeText(product.status || "");
  const normalizedConservation = normalizeText(product.conservation || "");
  const normalizedFormat = normalizeText(product.format || "");
  const normalizedSpecs = normalizeText((product.specs || []).join(" "));
  const normalizedCategory = normalizeText(product.category || "");

  const matchesSearch =
    !filters.searchTerm || searchableText.includes(filters.searchTerm);

  const matchesLine =
    filters.selectedLine === "todas" || normalizedLine.includes(filters.selectedLine);

  const matchesTemp =
    filters.selectedTemp === "todas" ||
    normalizedStatus.includes(filters.selectedTemp) ||
    normalizedConservation.includes(filters.selectedTemp) ||
    normalizedSpecs.includes(filters.selectedTemp);

  const matchesFocus =
    filters.selectedFocus === "todos" ||
    normalizedFormat.includes(filters.selectedFocus) ||
    normalizedSpecs.includes(filters.selectedFocus);

  const matchesTag = checkTagMatch(filters.activeTag, {
    line: normalizedLine,
    category: normalizedCategory,
    searchableText,
    format: normalizedFormat,
    specs: normalizedSpecs,
    status: normalizedStatus,
    title: normalizeText(product.name || ""),
    description: normalizeText(product.summary || "")
  });

  return matchesSearch && matchesLine && matchesTemp && matchesFocus && matchesTag;
}

function sortCatalogProducts(products, sortKey) {
  const cloned = [...products];

  if (sortKey === "menor preco") {
    return cloned.sort((a, b) => getProductPriceValue(a) - getProductPriceValue(b));
  }

  if (sortKey === "maior preco") {
    return cloned.sort((a, b) => getProductPriceValue(b) - getProductPriceValue(a));
  }

  if (sortKey === "novidades") {
    return cloned.reverse();
  }

  return cloned.sort((a, b) => getCatalogProductScore(b) - getCatalogProductScore(a));
}

function getCatalogProductScore(product) {
  const text = getProductSearchableText(product);
  let score = 0;

  if (normalizeText(product.status).includes("destaque")) score += 8;
  if (normalizeText(product.format).includes("premium")) score += 6;
  if (normalizeText(product.line).includes("processados")) score += 5;
  if (normalizeText(product.line).includes("temperados")) score += 4;
  if (normalizeText(product.line).includes("in natura")) score += 3;
  if (text.includes("bacon")) score += 3;
  if (text.includes("costela")) score += 3;
  if (text.includes("linguica")) score += 2;
  if (text.includes("defumado")) score += 2;

  return score;
}

function renderCatalogCards(catalogGrid, products) {
  if (!products.length) {
    catalogGrid.innerHTML = "";
    return;
  }

  catalogGrid.innerHTML = products.map(createCatalogCard).join("");
}

function createCatalogCard(product) {
  return createSalesProductCard(product, {
    cardClassName: "catalog-product-card is-sales-card",
    primaryLabel: "Ver produto",
    secondaryLabel: "Pedir agora",
    primaryHref: `produto.html?slug=${encodeURIComponent(product.slug || "")}`,
    secondaryHref: buildWhatsAppProductUrl(product)
  });
}

function getProductNumericValue(value) {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function getProductDiscountPercentage(product) {
  const oldPrice = getProductNumericValue(product.oldPrice ?? product.comparePrice);
  const currentPrice = getProductNumericValue(
    product.currentPrice ?? product.salePrice ?? product.price
  );

  if (!oldPrice || !currentPrice || oldPrice <= currentPrice) {
    return 0;
  }

  return Math.round(((oldPrice - currentPrice) / oldPrice) * 100);
}

function getProductCardFlag(product) {
  const discount = getProductDiscountPercentage(product);
  const normalizedStatus = normalizeText(product.status || "");
  const normalizedFormat = normalizeText(product.format || "");
  const normalizedLine = normalizeText(product.line || "");

  if (discount > 0) return `${discount}% OFF`;
  if (normalizedStatus.includes("destaque")) return "Mais vendido";
  if (normalizedFormat.includes("premium")) return "Premium";
  if (normalizedLine.includes("temperados")) return "Pronto para assar";
  if (normalizedLine.includes("processados")) return "Top da semana";

  return "Escolha da loja";
}

function getProductCardHook(product) {
  const normalizedLine = normalizeText(product.line || "");
  const normalizedCategory = normalizeText(product.category || "");
  const normalizedFormat = normalizeText(product.format || "");
  const specs = normalizeText((product.specs || []).join(" "));

  if (normalizedCategory.includes("bacon")) {
    return "Ótimo giro de vitrine e forte apelo de compra.";
  }

  if (normalizedCategory.includes("costela")) {
    return "Perfeito para campanhas, combos e ocasiões especiais.";
  }

  if (normalizedCategory.includes("picanha")) {
    return "Corte de maior valor percebido para uma vitrine premium.";
  }

  if (normalizedLine.includes("temperados")) {
    return "Praticidade e apresentação forte para vender mais rápido.";
  }

  if (normalizedLine.includes("processados")) {
    return "Produto estratégico para varejo, kits e revenda.";
  }

  if (normalizedLine.includes("in natura")) {
    return "Boa opção para reforçar variedade e profundidade de mix.";
  }

  if (normalizedFormat.includes("premium") || specs.includes("premium")) {
    return "Item premium com visual mais forte e ticket mais alto.";
  }

  return "Produto com boa leitura comercial para o catálogo da loja.";
}

function getProductCardNote(product) {
  const normalizedConservation = normalizeText(product.conservation || "");
  const normalizedFormat = normalizeText(product.format || "");

  if (normalizedConservation.includes("resfriado")) {
    return "Atendimento rápido e negociação consultiva.";
  }

  if (normalizedConservation.includes("congelado")) {
    return "Ideal para pedido programado e vitrine comercial.";
  }

  if (normalizedFormat.includes("kit")) {
    return "Ótimo para combos, sazonalidade e campanhas.";
  }

  return "Preço visual para protótipo e pedido via WhatsApp.";
}

function createSalesProductCard(product, options = {}) {
  const {
    cardClassName = "",
    primaryLabel = "Ver produto",
    secondaryLabel = "Pedir agora",
    primaryHref = `produto.html?slug=${encodeURIComponent(product.slug || "")}`,
    secondaryHref = buildWhatsAppProductUrl(product)
  } = options;

  const productName = escapeHTML(product.name || "Produto");
  const productLine = escapeHTML(product.line || "Linha");
  const productCategory = escapeHTML(product.category || "Categoria");
  const productStatus = escapeHTML(product.status || "Catálogo");
  const productSummary = escapeHTML(product.summary || "");
  const productImage = escapeHTML(product.image || "");
  const productSpecs = Array.isArray(product.specs) ? product.specs : [];

  const oldPrice = getProductOldPriceLabel(product);
  const currentPrice = getProductCurrentPriceLabel(product);
  const installment = getProductInstallmentLabel(product);
  const productFlag = escapeHTML(getProductCardFlag(product));
  const productHook = escapeHTML(getProductCardHook(product));
  const productNote = escapeHTML(getProductCardNote(product));

  return `
    <article class="product-card shop-product-card ${cardClassName}">
      <div class="product-card-image has-photo">
        <img src="${productImage}" alt="${productName}" loading="lazy" />
        <span class="product-badge">${productLine}</span>
        <span class="product-card-flag">${productFlag}</span>
      </div>

      <div class="product-card-body">
        <div class="product-card-top">
          <span class="product-code">${productCategory}</span>
          <span class="product-status">${productStatus}</span>
        </div>

        <h3>${productName}</h3>
        <p>${productSummary}</p>

        <div class="product-card-hook">
          <i class="fa-solid fa-fire"></i>
          <span>${productHook}</span>
        </div>

        <div class="shop-card-price">
          <small>${oldPrice}</small>
          <strong>${currentPrice}</strong>
          <span>${installment}</span>
        </div>

        <div class="product-meta">
          ${productSpecs
            .slice(0, 3)
            .map((spec) => `<span>${escapeHTML(spec)}</span>`)
            .join("")}
        </div>

        <div class="product-actions">
          <a href="${escapeHTML(primaryHref)}" class="product-btn-primary">
            <i class="fa-solid fa-bag-shopping"></i>
            <span>${escapeHTML(primaryLabel)}</span>
          </a>

          <a href="${escapeHTML(secondaryHref)}" target="_blank" rel="noopener noreferrer" class="product-btn-secondary">
            <i class="fa-brands fa-whatsapp"></i>
            <span>${escapeHTML(secondaryLabel)}</span>
          </a>
        </div>

        <div class="product-card-note">
          <i class="fa-solid fa-circle-check"></i>
          <span>${productNote}</span>
        </div>
      </div>
    </article>
  `;
}

function updateCatalogSummary(summaryText, filters) {
  if (!summaryText) return;

  const {
    totalProducts,
    visibleCount,
    rawSearchTerm,
    selectedLine,
    selectedTemp,
    selectedFocus,
    activeTag
  } = filters;

  const activeFilters = [];

  if (selectedLine !== "todas") activeFilters.push(`linha: ${selectedLine}`);
  if (selectedTemp !== "todas") activeFilters.push(`conservação: ${selectedTemp}`);
  if (selectedFocus !== "todos") activeFilters.push(`formato: ${selectedFocus}`);
  if (activeTag !== "todos") activeFilters.push(`tag: ${activeTag}`);

  if (rawSearchTerm) {
    summaryText.innerHTML = `<strong>${visibleCount} produto(s)</strong> encontrado(s) para “${escapeHTML(rawSearchTerm)}”.`;
    return;
  }

  if (activeFilters.length) {
    summaryText.innerHTML = `<strong>${visibleCount} produto(s)</strong> exibido(s) com ${activeFilters.join(" • ")}.`;
    return;
  }

  summaryText.innerHTML = `<strong>${totalProducts} produtos</strong> disponíveis nesta vitrine.`;
}

/* ========================================
   HOME / DESTAQUES
======================================== */
function initHomeFeaturedSection() {
  const homeSection =
    document.querySelector(".featured-shop-products") ||
    document.querySelector(".featured-products-section");

  const homeGrid =
    document.getElementById("homeFeaturedGrid") ||
    homeSection?.querySelector(".featured-products-grid");

  if (!homeSection || !homeGrid) return;

  const allProducts = Array.isArray(window.PRODUCTS_DATA)
    ? window.PRODUCTS_DATA
    : [];

  if (!allProducts.length) return;

  const tagButtons = Array.from(homeSection.querySelectorAll(".product-tag"));
  let activeFilter = "destaques";

  const activeButton = tagButtons.find((button) =>
    button.classList.contains("active")
  );

  if (activeButton) {
    activeFilter = getHomeFilterValue(activeButton);
  }

  tagButtons.forEach((button) => {
    button.setAttribute("role", "button");
    button.setAttribute("tabindex", "0");

    button.addEventListener("click", () => {
      tagButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      activeFilter = getHomeFilterValue(button);
      renderHomeProducts(activeFilter);
    });

    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        button.click();
      }
    });
  });

  renderHomeProducts(activeFilter);

  function renderHomeProducts(filterKey) {
    const visibleProducts = getHomeProductsByFilter(filterKey, allProducts).slice(0, 4);

    homeGrid.innerHTML = visibleProducts.length
      ? visibleProducts.map(createHomeFeaturedCard).join("")
      : `
        <div class="catalog-empty-state">
          <strong>Nenhum produto encontrado</strong>
          <span>Tente trocar o filtro da vitrine.</span>
        </div>
      `;
  }
}

function getHomeProductsByFilter(filterKey, products) {
  const normalizedFilter = normalizeText(filterKey).replace(/\s+/g, "-");

  if (normalizedFilter === "processados") {
    return products.filter((product) => normalizeText(product.line).includes("processados"));
  }

  if (normalizedFilter === "temperados") {
    return products.filter((product) => normalizeText(product.line).includes("temperados"));
  }

  if (normalizedFilter === "in-natura") {
    return products.filter((product) => normalizeText(product.line).includes("in natura"));
  }

  if (normalizedFilter === "ofertas") {
    return [...products].sort((a, b) => getCatalogProductScore(b) - getCatalogProductScore(a));
  }

  return getCuratedHomeProducts(products);
}

function getCuratedHomeProducts(products) {
  return [...products].sort((a, b) => {
    const discountA = getProductDiscountPercentage(a);
    const discountB = getProductDiscountPercentage(b);

    if (discountB !== discountA) {
      return discountB - discountA;
    }

    return getCatalogProductScore(b) - getCatalogProductScore(a);
  });
}

function createHomeFeaturedCard(product) {
  return createSalesProductCard(product, {
    cardClassName: "is-sales-card",
    primaryLabel: "Ver produto",
    secondaryLabel: "Pedir agora",
    primaryHref: `produto.html?slug=${encodeURIComponent(product.slug || "")}`,
    secondaryHref: buildWhatsAppProductUrl(product)
  });
}

function getHomeFilterValue(button) {
  return (
    button.dataset.homeFilter ||
    normalizeText(button.textContent).replace(/\s+/g, "-")
  );
}

/* ========================================
   URL / FILTROS
======================================== */
function getCatalogStateFromUrl() {
  const params = new URLSearchParams(window.location.search);

  return {
    search: params.get("q") || "",
    line: params.get("line") || "",
    temp: params.get("temp") || "",
    focus: params.get("focus") || "",
    sort: params.get("sort") || "",
    tag: normalizeText(params.get("tag") || "")
  };
}

function setSelectByNormalizedValue(selectElement, value) {
  if (!selectElement || !value) return;

  const match = Array.from(selectElement.options).find(
    (option) => normalizeText(option.value) === normalizeText(value)
  );

  if (match) {
    selectElement.value = match.value;
  }
}

function setActiveTagByValue(tagButtons, value) {
  if (!Array.isArray(tagButtons) || !tagButtons.length) {
    return "todos";
  }

  const normalizedValue = normalizeText(value || "todos");

  const matchedButton =
    tagButtons.find((button) => normalizeText(button.textContent) === normalizedValue) ||
    tagButtons.find((button) => button.classList.contains("active")) ||
    tagButtons[0];

  tagButtons.forEach((button) => {
    button.classList.toggle("active", button === matchedButton);
  });

  return normalizeText(matchedButton.textContent);
}

function syncCatalogUrl(filters) {
  const queryString = buildCatalogQueryString(filters);
  const nextUrl = queryString ? `produtos.html?${queryString}` : "produtos.html";
  const currentFile = getCurrentPageFile();
  const currentUrl = `${currentFile}${window.location.search}`;

  if (currentFile === "produtos.html" && currentUrl !== nextUrl) {
    window.history.replaceState({}, "", nextUrl);
  }
}

function buildCatalogUrl(filters = {}) {
  const queryString = buildCatalogQueryString(filters);
  return queryString ? `produtos.html?${queryString}` : "produtos.html";
}

function buildCatalogQueryString(filters = {}) {
  const params = new URLSearchParams();

  const search = String(filters.search || "").trim();
  const line = String(filters.line || "").trim();
  const temp = String(filters.temp || "").trim();
  const focus = String(filters.focus || "").trim();
  const sort = String(filters.sort || "").trim();
  const tag = normalizeText(filters.tag || "");

  if (search) params.set("q", search);
  if (line && normalizeText(line) !== "todas") params.set("line", line);
  if (temp && normalizeText(temp) !== "todas") params.set("temp", temp);
  if (focus && normalizeText(focus) !== "todos") params.set("focus", focus);
  if (sort && normalizeText(sort) !== "destaques") params.set("sort", sort);
  if (tag && tag !== "todos") params.set("tag", tag);

  return params.toString();
}

/* ========================================
   PRODUTOS / PREÇO / WHATSAPP
======================================== */
function getProductSearchableText(product) {
  return normalizeText(
    [
      product.name,
      product.summary,
      product.description,
      product.line,
      product.category,
      product.status,
      product.conservation,
      product.format,
      ...(product.specs || [])
    ]
      .filter(Boolean)
      .join(" ")
  );
}

function getProductPriceValue(product) {
  const candidate =
    product.price ??
    product.currentPrice ??
    product.salePrice ??
    null;

  const parsed = Number(String(candidate).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
}

function getProductCurrentPriceLabel(product) {
  const price =
    product.currentPrice ??
    product.salePrice ??
    product.price ??
    null;

  if (price === null || price === undefined || price === "") {
    return "Solicitar valor";
  }

  return formatCurrency(price);
}

function getProductOldPriceLabel(product) {
  const oldPrice = product.oldPrice ?? product.comparePrice ?? null;

  if (oldPrice === null || oldPrice === undefined || oldPrice === "") {
    return "Valor sob consulta";
  }

  return formatCurrency(oldPrice);
}

function getProductInstallmentLabel(product) {
  if (product.installmentText) return product.installmentText;
  if (product.installments) return String(product.installments);
  if (product.price || product.currentPrice || product.salePrice) {
    return "Consulte condições de pagamento";
  }
  return "Atendimento comercial rápido";
}

function buildWhatsAppProductUrl(product) {
  const baseUrl = "https://wa.me/5531980392433";
  const text = `Olá! Tenho interesse no produto ${product.name || "Ciacarne"}. Pode me passar mais informações?`;
  return `${baseUrl}?text=${encodeURIComponent(text)}`;
}

function formatCurrency(value) {
  const numericValue = Number(String(value).replace(",", "."));

  if (!Number.isFinite(numericValue)) {
    return String(value);
  }

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(numericValue);
}

/* ========================================
   MATCH / HELPERS
======================================== */
function checkTagMatch(activeTag, data) {
  if (!activeTag || activeTag === "todos") {
    return true;
  }

  const {
    title = "",
    description = "",
    line = "",
    category = "",
    searchableText = "",
    format = "",
    specs = "",
    status = ""
  } = data;

  if (
    activeTag === "processados" ||
    activeTag === "temperados" ||
    activeTag === "in natura"
  ) {
    return line.includes(activeTag);
  }

  if (activeTag === "bacon") return searchableText.includes("bacon");
  if (activeTag === "costela") return searchableText.includes("costela");
  if (activeTag === "linguicas") return searchableText.includes("linguica");

  if (activeTag === "destaques" || activeTag === "mais vendidos") {
    return (
      status.includes("destaque") ||
      format.includes("premium") ||
      specs.includes("premium") ||
      category.includes("destaque")
    );
  }

  return (
    title.includes(activeTag) ||
    description.includes(activeTag) ||
    line.includes(activeTag) ||
    category.includes(activeTag) ||
    format.includes(activeTag) ||
    specs.includes(activeTag) ||
    searchableText.includes(activeTag)
  );
}

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function escapeHTML(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}