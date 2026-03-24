const partialTargets = [
  { selector: "#site-header", url: "partials/header.html" },
  { selector: "#site-footer", url: "partials/footer.html" }
];

document.addEventListener("DOMContentLoaded", async () => {
  await loadPartials();
  setCurrentNav();
  setupMobileMenu();
  initCatalogPage();
  initHomeCatalogLinks();
  initHomeFeaturedSection();
});

async function loadPartials() {
  const requests = partialTargets.map(loadPartial);
  await Promise.all(requests);
}

async function loadPartial({ selector, url }) {
  const target = document.querySelector(selector);

  if (!target) {
    return;
  }

  try {
    const urlWithCacheBust = buildNoCacheUrl(url);

    const response = await fetch(urlWithCacheBust, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`Não foi possível carregar ${url}`);
    }

    target.innerHTML = await response.text();
  } catch (error) {
    console.warn("Falha ao carregar partial:", error);
  }
}

function buildNoCacheUrl(url) {
  const fullUrl = new URL(url, window.location.href);
  fullUrl.searchParams.set("_v", Date.now().toString());
  return fullUrl.toString();
}

function setCurrentNav() {
  const page = document.body.dataset.page;
  const currentPage = page === "produto" ? "produtos" : page;
  const navLinks = document.querySelectorAll("[data-nav]");

  navLinks.forEach((link) => {
    link.classList.toggle("is-current", link.dataset.nav === currentPage);
  });
}

function setupMobileMenu() {
  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");

  if (!menuToggle || !mainNav) {
    return;
  }

  menuToggle.addEventListener("click", () => {
    mainNav.classList.toggle("active");

    const expanded = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!expanded));
  });

  const navLinks = mainNav.querySelectorAll("a");

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      if (window.innerWidth <= 860) {
        mainNav.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });
  });
}

function initCatalogPage() {
  const catalogGrid =
    document.getElementById("catalogGrid") ||
    document.querySelector(".catalog-grid");

  if (!catalogGrid) {
    return;
  }

  const searchInput = document.getElementById("catalogSearch");
  const lineFilter = document.getElementById("lineFilter");
  const tempFilter = document.getElementById("tempFilter");
  const focusFilter = document.getElementById("focusFilter");
  const tagButtons = Array.from(document.querySelectorAll(".filter-tag"));
  const summaryText = document.querySelector(".catalog-summary p");

  const allProducts = Array.isArray(window.PRODUCTS_DATA) ? window.PRODUCTS_DATA : [];
  const hasDynamicData = allProducts.length > 0;

  const initialState = getCatalogStateFromUrl();
  let activeTag = initialState.tag || "todos";

  let emptyState = document.querySelector(".catalog-empty-state");

  if (!emptyState) {
    emptyState = document.createElement("div");
    emptyState.className = "catalog-empty-state";
    emptyState.style.display = "none";
    emptyState.style.padding = "28px";
    emptyState.style.border = "1px solid #eee7df";
    emptyState.style.borderRadius = "24px";
    emptyState.style.backgroundColor = "#fcfaf8";
    emptyState.style.color = "#6b6b6b";
    emptyState.style.lineHeight = "1.7";
    emptyState.innerHTML = `
      <strong style="display:block; margin-bottom:8px; color:#223126;">
        Nenhum produto encontrado
      </strong>
      <span>Tente buscar por outro nome, linha ou filtro.</span>
    `;

    catalogGrid.insertAdjacentElement("afterend", emptyState);
  }

  if (searchInput && initialState.search) {
    searchInput.value = initialState.search;
  }

  setSelectByNormalizedValue(lineFilter, initialState.line);
  setSelectByNormalizedValue(tempFilter, initialState.temp);
  setSelectByNormalizedValue(focusFilter, initialState.focus);
  activeTag = setActiveTagByValue(tagButtons, activeTag);

  if (searchInput) {
    searchInput.addEventListener("input", () => applyCatalogFilters());
  }

  if (lineFilter) {
    lineFilter.addEventListener("change", () => applyCatalogFilters());
  }

  if (tempFilter) {
    tempFilter.addEventListener("change", () => applyCatalogFilters());
  }

  if (focusFilter) {
    focusFilter.addEventListener("change", () => applyCatalogFilters());
  }

  tagButtons.forEach((tagButton) => {
    tagButton.setAttribute("role", "button");
    tagButton.setAttribute("tabindex", "0");

    tagButton.addEventListener("click", () => {
      tagButtons.forEach((button) => button.classList.remove("active"));
      tagButton.classList.add("active");
      activeTag = normalizeText(tagButton.textContent);
      applyCatalogFilters();
    });

    tagButton.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        tagButton.click();
      }
    });
  });

  applyCatalogFilters({ skipUrlSync: true });

  function applyCatalogFilters(options = {}) {
    const rawSearchTerm = searchInput ? searchInput.value.trim() : "";
    const rawLineValue = lineFilter ? lineFilter.value : "Todas";
    const rawTempValue = tempFilter ? tempFilter.value : "Todas";
    const rawFocusValue = focusFilter ? focusFilter.value : "Todos";

    const normalizedFilters = {
      searchTerm: normalizeText(rawSearchTerm),
      selectedLine: normalizeText(rawLineValue),
      selectedTemp: normalizeText(rawTempValue),
      selectedFocus: normalizeText(rawFocusValue),
      activeTag
    };

    let totalProducts = 0;
    let visibleCount = 0;

    if (hasDynamicData) {
      const filteredProducts = allProducts.filter((product) =>
        productMatchesCatalogFilters(product, normalizedFilters)
      );

      totalProducts = allProducts.length;
      visibleCount = filteredProducts.length;

      renderCatalogCards(catalogGrid, filteredProducts);
    } else {
      const cards = Array.from(catalogGrid.querySelectorAll(".catalog-card"));
      totalProducts = cards.length;

      cards.forEach((card) => {
        const cardData = getCatalogCardData(card);
        const shouldShow = cardMatchesCatalogFilters(cardData, normalizedFilters);

        card.style.display = shouldShow ? "" : "none";

        if (shouldShow) {
          visibleCount += 1;
        }
      });
    }

    if (summaryText) {
      updateCatalogSummary(summaryText, {
        totalProducts,
        visibleCount,
        rawSearchTerm,
        selectedLine: normalizedFilters.selectedLine,
        selectedTemp: normalizedFilters.selectedTemp,
        selectedFocus: normalizedFilters.selectedFocus,
        activeTag
      });
    }

    emptyState.style.display = visibleCount === 0 ? "block" : "none";
    catalogGrid.style.display = visibleCount === 0 ? "none" : "grid";

    if (!options.skipUrlSync) {
      syncCatalogUrl({
        search: rawSearchTerm,
        line: rawLineValue,
        temp: rawTempValue,
        focus: rawFocusValue,
        tag: activeTag
      });
    }
  }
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

  return (
    matchesSearch &&
    matchesLine &&
    matchesTemp &&
    matchesFocus &&
    matchesTag
  );
}

function getCatalogCardData(card) {
  const title = normalizeText(getText(card, ".catalog-title"));
  const description = normalizeText(getText(card, ".catalog-description"));
  const line = normalizeText(getText(card, ".catalog-badge"));
  const category = normalizeText(getText(card, ".catalog-code"));
  const status = normalizeText(getText(card, ".product-status"));
  const specs = normalizeText(
    Array.from(card.querySelectorAll(".catalog-specs span"))
      .map((item) => item.textContent)
      .join(" ")
  );

  return {
    title,
    description,
    line,
    category,
    status,
    specs,
    format: specs,
    searchableText: `${title} ${description} ${line} ${category} ${status} ${specs}`.trim()
  };
}

function cardMatchesCatalogFilters(cardData, filters) {
  const matchesSearch =
    !filters.searchTerm || cardData.searchableText.includes(filters.searchTerm);

  const matchesLine =
    filters.selectedLine === "todas" || cardData.line.includes(filters.selectedLine);

  const matchesTemp =
    filters.selectedTemp === "todas" ||
    cardData.status.includes(filters.selectedTemp) ||
    cardData.specs.includes(filters.selectedTemp);

  const matchesFocus =
    filters.selectedFocus === "todos" ||
    cardData.specs.includes(filters.selectedFocus);

  const matchesTag = checkTagMatch(filters.activeTag, cardData);

  return (
    matchesSearch &&
    matchesLine &&
    matchesTemp &&
    matchesFocus &&
    matchesTag
  );
}

function renderCatalogCards(catalogGrid, products) {
  if (!products.length) {
    catalogGrid.innerHTML = "";
    return;
  }

  catalogGrid.innerHTML = products.map(createCatalogCard).join("");
}

function updateCatalogSummary(summaryText, filters) {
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

  if (selectedLine !== "todas") {
    activeFilters.push(`linha: ${selectedLine}`);
  }

  if (selectedTemp !== "todas") {
    activeFilters.push(`conservação: ${selectedTemp}`);
  }

  if (selectedFocus !== "todos") {
    activeFilters.push(`formato: ${selectedFocus}`);
  }

  if (activeTag !== "todos") {
    activeFilters.push(`tag: ${activeTag}`);
  }

  if (rawSearchTerm) {
    summaryText.innerHTML = `<strong>${visibleCount} produto(s)</strong> encontrado(s) para “${escapeHTML(rawSearchTerm)}”.`;
    return;
  }

  if (activeFilters.length) {
    summaryText.innerHTML = `<strong>${visibleCount} produto(s)</strong> exibido(s) com ${activeFilters.join(" • ")}.`;
    return;
  }

  summaryText.innerHTML = `<strong>${totalProducts} produtos</strong> cadastrados nesta primeira vitrine.`;
}

function initHomeCatalogLinks() {
  const heroPrimaryButton = document.querySelector(".hero .btn-primary");
  const categoriesMainLink = document.querySelector(".categories-section .section-link");
  const homeCategories = Array.from(document.querySelectorAll(".categories-section .category-card"));
  const homeProductCards = Array.from(document.querySelectorAll(".featured-products-section .product-card"));

  if (heroPrimaryButton && heroPrimaryButton.getAttribute("href") === "produtos.html") {
    heroPrimaryButton.setAttribute("href", buildCatalogUrl());
  }

  if (categoriesMainLink && categoriesMainLink.getAttribute("href") === "produtos.html") {
    categoriesMainLink.setAttribute("href", buildCatalogUrl());
  }

  homeCategories.forEach((card) => {
    const title = normalizeText(getText(card, "h3"));
    const button = card.querySelector(".category-button");

    if (!button) {
      return;
    }

    if (title === "temperados") {
      button.setAttribute("href", buildCatalogUrl({ line: "Temperados" }));
      return;
    }

    if (title === "processados") {
      button.setAttribute("href", buildCatalogUrl({ line: "Processados" }));
      return;
    }

    if (title === "in natura") {
      button.setAttribute("href", buildCatalogUrl({ line: "In Natura" }));
      return;
    }

    if (title.includes("receitas")) {
      button.setAttribute("href", buildCatalogUrl({ tag: "destaques" }));
    }
  });

  homeProductCards.forEach((card) => {
    const badge = normalizeText(getText(card, ".product-badge"));
    const title = normalizeText(getText(card, "h3"));
    const metaText = normalizeText(
      Array.from(card.querySelectorAll(".product-meta span"))
        .map((item) => item.textContent)
        .join(" ")
    );

    const secondaryButton = card.querySelector(".product-btn-secondary");

    if (!secondaryButton) {
      return;
    }

    if (badge === "processados") {
      secondaryButton.setAttribute("href", buildCatalogUrl({ line: "Processados" }));
      return;
    }

    if (badge === "temperados") {
      secondaryButton.setAttribute("href", buildCatalogUrl({ line: "Temperados" }));
      return;
    }

    if (badge === "in natura") {
      secondaryButton.setAttribute("href", buildCatalogUrl({ line: "In Natura" }));
      return;
    }

    if (metaText.includes("bacon") || title.includes("bacon")) {
      secondaryButton.setAttribute("href", buildCatalogUrl({ tag: "bacon" }));
      return;
    }

    if (metaText.includes("costela") || title.includes("costela")) {
      secondaryButton.setAttribute("href", buildCatalogUrl({ tag: "costela" }));
      return;
    }

    if (metaText.includes("linguica") || title.includes("linguica")) {
      secondaryButton.setAttribute("href", buildCatalogUrl({ tag: "linguicas" }));
    }
  });
}

function initHomeFeaturedSection() {
  const homeGrid = document.getElementById("homeFeaturedGrid");
  const homeSection = document.querySelector(".featured-products-section");

  if (!homeGrid || !homeSection) {
    return;
  }

  const allProducts = Array.isArray(window.PRODUCTS_DATA) ? window.PRODUCTS_DATA : [];
  if (!allProducts.length) {
    return;
  }

  const summaryText =
    document.getElementById("homeFeaturedSummary") ||
    homeSection.querySelector(".catalog-summary p");

  const tagButtons = Array.from(homeSection.querySelectorAll(".product-tag"));
  let activeFilter = "destaques";

  const activeButton = tagButtons.find((button) => button.classList.contains("active"));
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
    const visibleProducts = getHomeProductsByFilter(filterKey, allProducts).slice(0, 3);

    homeGrid.innerHTML = visibleProducts.length
      ? visibleProducts.map(createHomeFeaturedCard).join("")
      : `
        <div class="catalog-empty-state" style="padding:28px; border:1px solid #eee7df; border-radius:24px; background:#fcfaf8;">
          <strong style="display:block; margin-bottom:8px; color:#223126;">Nenhum produto encontrado</strong>
          <span>Tente trocar o filtro da vitrine da home.</span>
        </div>
      `;

    if (summaryText) {
      if (filterKey === "destaques") {
        summaryText.innerHTML = `<strong>${visibleProducts.length} produto(s)</strong> selecionado(s) para abrir a vitrine principal da home.`;
      } else {
        summaryText.innerHTML = `<strong>${visibleProducts.length} produto(s)</strong> exibido(s) da linha ${escapeHTML(filterKey)}.`;
      }
    }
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

  return getCuratedHomeProducts(products);
}

function getCuratedHomeProducts(products) {
  const sortedProducts = [...products].sort((a, b) => getHomeProductScore(b) - getHomeProductScore(a));
  return sortedProducts.slice(0, 3);
}

function getHomeProductScore(product) {
  const text = getProductSearchableText(product);
  let score = 0;

  if (normalizeText(product.line).includes("temperados")) score += 7;
  if (normalizeText(product.line).includes("processados")) score += 5;
  if (normalizeText(product.line).includes("in natura")) score += 4;

  if (text.includes("destaque")) score += 8;
  if (text.includes("premium")) score += 6;
  if (text.includes("defumado")) score += 4;
  if (text.includes("bacon")) score += 3;
  if (text.includes("costela")) score += 3;
  if (text.includes("picanha")) score += 3;
  if (text.includes("linguica")) score += 2;

  if (product.image) score += 1;

  return score;
}

function createCatalogCard(product) {
  const productName = escapeHTML(product.name || "Produto");
  const productSlug = encodeURIComponent(product.slug || "");
  const productLine = escapeHTML(product.line || "Linha");
  const productCategory = escapeHTML(product.category || "Categoria");
  const productStatus = escapeHTML(product.status || "Catálogo");
  const productSummary = escapeHTML(product.summary || "");
  const productImage = escapeHTML(product.image || "");
  const productSpecs = Array.isArray(product.specs) ? product.specs : [];

  const isFeatured =
    normalizeText(product.status || "") === "destaque" ||
    normalizeText(product.format || "") === "destaque";

  return `
    <article class="catalog-card${isFeatured ? " catalog-card-featured" : ""}">
      <div class="catalog-card-image has-photo">
        <img src="${productImage}" alt="${productName}" loading="lazy" />
        <span class="catalog-badge">${productLine}</span>
      </div>

      <div class="catalog-card-body">
        <div class="catalog-card-top">
          <span class="catalog-code">${productCategory}</span>
          <span class="product-status">${productStatus}</span>
        </div>

        <h3 class="catalog-title">${productName}</h3>

        <p class="catalog-description">${productSummary}</p>

        <div class="catalog-specs">
          ${productSpecs
            .slice(0, 3)
            .map((spec) => `<span>${escapeHTML(spec)}</span>`)
            .join("")}
        </div>

        <div class="catalog-actions">
          <a href="produto.html?slug=${productSlug}" class="catalog-cta-primary">Ver produto</a>
          <a href="produto.html?slug=${productSlug}" class="catalog-cta-secondary">Solicitar cotação</a>
        </div>
      </div>
    </article>
  `;
}

function createHomeFeaturedCard(product) {
  const productName = escapeHTML(product.name || "Produto");
  const productSlug = encodeURIComponent(product.slug || "");
  const productLine = escapeHTML(product.line || "Linha");
  const productCategory = escapeHTML(product.category || "Categoria");
  const productStatus = escapeHTML(product.status || "Catálogo");
  const productSummary = escapeHTML(product.summary || "");
  const productImage = escapeHTML(product.image || "");
  const productSpecs = Array.isArray(product.specs) ? product.specs : [];

  return `
    <article class="product-card">
      <div class="product-card-image has-photo">
        <img src="${productImage}" alt="${productName}" loading="lazy" />
        <span class="product-badge">${productLine}</span>
      </div>

      <div class="product-card-body">
        <div class="product-card-top">
          <span class="product-code">${productCategory}</span>
          <span class="product-status">${productStatus}</span>
        </div>

        <h3>${productName}</h3>
        <p>${productSummary}</p>

        <div class="product-meta">
          ${productSpecs
            .slice(0, 3)
            .map((spec) => `<span>${escapeHTML(spec)}</span>`)
            .join("")}
        </div>

        <div class="product-actions">
          <a href="produto.html?slug=${productSlug}" class="product-btn-primary">Ver detalhes</a>
          <a href="${buildCatalogUrl({ line: product.line })}" class="product-btn-secondary">Ver catálogo</a>
        </div>
      </div>
    </article>
  `;
}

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

function getHomeFilterValue(button) {
  return (
    button.dataset.homeFilter ||
    normalizeText(button.textContent).replace(/\s+/g, "-")
  );
}

function getCatalogStateFromUrl() {
  const params = new URLSearchParams(window.location.search);

  return {
    search: params.get("q") || "",
    line: params.get("line") || "",
    temp: params.get("temp") || "",
    focus: params.get("focus") || "",
    tag: normalizeText(params.get("tag") || "")
  };
}

function setSelectByNormalizedValue(selectElement, value) {
  if (!selectElement || !value) {
    return;
  }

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
  const currentFile = window.location.pathname.split("/").pop() || "";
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
  const tag = normalizeText(filters.tag || "");

  if (search) {
    params.set("q", search);
  }

  if (line && normalizeText(line) !== "todas") {
    params.set("line", line);
  }

  if (temp && normalizeText(temp) !== "todas") {
    params.set("temp", temp);
  }

  if (focus && normalizeText(focus) !== "todos") {
    params.set("focus", focus);
  }

  if (tag && tag !== "todos") {
    params.set("tag", tag);
  }

  return params.toString();
}

function getText(element, selector) {
  const target = element.querySelector(selector);
  return target ? target.textContent.trim() : "";
}

function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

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

  if (activeTag === "bacon") {
    return searchableText.includes("bacon");
  }

  if (activeTag === "costela") {
    return searchableText.includes("costela");
  }

  if (activeTag === "linguicas") {
    return searchableText.includes("linguica");
  }

  if (activeTag === "destaques") {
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

function escapeHTML(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}