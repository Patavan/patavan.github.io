"use strict";

(async () => {
  const {language, t} = (await window.moFeatureTranslation) ?? {
    language: document.documentElement.lang,
    t(de, en, values = {}) {
      return (document.documentElement.lang.startsWith("en") ? en : de)
        .replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
    },
  };
  const number = new Intl.NumberFormat(language);
  const titleSort = new Intl.Collator(language);
  const regions = new Intl.DisplayNames(language, { type: "region" });
  const countryName = code => code === "ZZ" ? (t("Unbekannt", "Unknown")) : regions.of(code);
  const report = document.querySelector("[data-traffic-report]");
  const home = document.querySelector("[data-traffic-home]");
  const status = document.querySelector("#traffic-status");
  const configuration = await fetch("/traffic-service.json", {cache: "no-cache"}).then(response => response.json());
  const base = configuration.base ? new URL(configuration.base, location.origin) : null;
  const service = base && (base.protocol === "https:" || base.origin === location.origin) ? base : null;

  function counterEndpoint(route) {
    if (!configuration.routeParameter) return new URL(route, service);
    const url = new URL(service);
    url.searchParams.set(configuration.routeParameter, route);
    return url;
  }

  const browserKey = "mo-statistics-browser";
  const optedInFor = 30 * 24 * 60 * 60 * 1000;
  let browserChoice;
  try {
    browserChoice = JSON.parse(localStorage.getItem(browserKey) || "null");
  } catch {
    browserChoice = null;
  }

  async function revokeBrowser(token) {
    if (!service || !token) return false;
    try {
      const result = await fetch(counterEndpoint("widerruf"), {
        method: "POST", body: new URLSearchParams({browser: token}), keepalive: true,
      });
      return result.ok;
    } catch {
      return false;
    }
  }

  const eligible = () => Boolean(browserChoice?.token && !browserChoice.revoked && browserChoice.until > Date.now());
  let recorded = false;
  const searchEndpoint = service && new URL(configuration.search || "../suchstatistik.php", service);
  const lastSearch = new WeakMap();
  const editedSearches = new WeakSet();
  const searchFields = 'input[type="search"]:not([autocomplete="postal-code"])';
  let searchCatalog;

  const normalizeSearch = value => value.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();

  function loadSearchCatalog() {
    if (!searchEndpoint || !eligible() || !browserChoice.searchTerms) return;
    const url = new URL(searchEndpoint);
    url.searchParams.set("catalog", "1");
    searchCatalog ??= fetch(url).then(response => {
      if (!response.ok) throw new Error("Search statistics unavailable");
      return response.json();
    }).then(terms => new Map(terms.map(term => [normalizeSearch(term), term])))
      .catch(() => { searchCatalog = undefined; });
  }

  document.addEventListener("input", event => {
    if (!event.isTrusted || !event.target.matches?.(searchFields)) return;
    editedSearches.add(event.target);
    if (!event.target.value.trim()) lastSearch.delete(event.target);
    loadSearchCatalog();
  });

  async function recordSearch(event) {
    const field = event.target;
    if (!event.isTrusted || !editedSearches.has(field) || !searchEndpoint || !eligible() || !browserChoice.searchTerms) return;
    const token = browserChoice.token;
    const value = normalizeSearch(field.value);
    if (!value || lastSearch.get(field) === value) return;
    lastSearch.set(field, value);
    loadSearchCatalog();
    const term = (await searchCatalog)?.get(value);
    if (!term || !eligible() || !browserChoice.searchTerms || browserChoice.token !== token) return;
    fetch(searchEndpoint, {
      method: "POST", body: new URLSearchParams({term}), keepalive: true,
    }).catch(() => undefined);
  }

  document.addEventListener("focusout", recordSearch);
  document.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.repeat && !event.isComposing) recordSearch(event);
  });
  loadSearchCatalog();


  function newToken() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function measureVisibleTime(session, token) {
    let saved = 0;
    let elapsed = 0;
    let visibleSince = document.hidden ? null : performance.now();
    const target = counterEndpoint("dauer");

    function report() {
      if (!eligible() || browserChoice.token !== token) return;
      const seconds = Math.min(86400, Math.floor(
        (elapsed + (visibleSince === null ? 0 : performance.now() - visibleSince)) / 1000
      ));
      if (seconds <= saved) return;
      fetch(target, {
        method: "POST",
        body: new URLSearchParams({browser: token, "view-session": session, seconds}),
        keepalive: true,
      }).then(response => {
        if (response.ok) saved = Math.max(saved, seconds);
      }).catch(() => undefined);
    }

    function pause() {
      if (visibleSince !== null) elapsed += performance.now() - visibleSince;
      visibleSince = null;
      report();
    }

    function resume() {
      if (!document.hidden && visibleSince === null) visibleSince = performance.now();
    }

    document.addEventListener("visibilitychange", () => document.hidden ? pause() : resume());
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", resume);
    const interval = setInterval(() => {
      if (!eligible() || browserChoice.token !== token || saved >= 86400) clearInterval(interval);
      else if (!document.hidden) report();
    }, 15000);
  }

  async function recordView() {
    if (!service || !eligible() || recorded) return;
    recorded = true;
    const target = counterEndpoint("view");
    target.searchParams.set("page", location.pathname === "/index.html" ? "/" : location.pathname);
    const source = new URLSearchParams(location.search).get("quelle");
    if (source === "apple-app" || source === "android-app") target.searchParams.set("source", source);
    const token = browserChoice.token;
    const body = new URLSearchParams({browser: token});
    const session = browserChoice.duration ? newToken() : null;
    if (session) body.set("view-session", session);
    const response = await fetch(target, {method: "POST", body, keepalive: true}).catch(() => null);
    if (session && response?.ok && eligible() && browserChoice.token === token) measureVisibleTime(session, token);
  }

  function storeChoice(value) {
    localStorage.setItem(browserKey, JSON.stringify(value));
    browserChoice = value;
  }

  async function setPreference(enabled) {
    if (enabled) {
      if (eligible()) {
        storeChoice({...browserChoice, duration: true});
        return true;
      }
      if (browserChoice?.token && !await revokeBrowser(browserChoice.token)) return false;
      storeChoice({token: newToken(), until: Date.now() + optedInFor, duration: true});
      return true;
    }
    const token = browserChoice?.token;
    const declined = {until: Date.now() + optedInFor};
    storeChoice(token ? {...declined, token, revoked: true} : declined);
    if (!token || await revokeBrowser(token)) {
      storeChoice(declined);
      return true;
    }
    return false;
  }

  if (browserChoice?.token && (browserChoice.revoked || browserChoice.until <= Date.now())) {
    browserChoice.revoked = true;
    if (await revokeBrowser(browserChoice.token)) {
      try {
        if (browserChoice.until > Date.now()) storeChoice({until: browserChoice.until});
        else {
          localStorage.removeItem(browserKey);
          browserChoice = null;
        }
      } catch {
        browserChoice = null;
      }
    }
  }

  window.addEventListener("storage", event => {
    if (event.key !== browserKey && event.key !== null) return;
    try {
      browserChoice = JSON.parse(event.newValue || "null");
    } catch {
      browserChoice = null;
    }
  });

  const preference = document.querySelector("#traffic-browser-choice");
  const preferenceStatus = document.querySelector("#traffic-browser-status");
  const banner = document.querySelector("[data-traffic-consent]");
  const bannerStatus = banner?.querySelector("[role=status]");
  const searchChoice = banner?.querySelector("[data-traffic-search-choice]");
  const failure = t("Die Auswahl konnte noch nicht gespeichert werden.", "Your choice could not be saved yet.");

  if (preference && preferenceStatus) {
    preference.disabled = !service;
    preference.checked = eligible();
    preferenceStatus.textContent = browserChoice?.revoked ? failure : "";
    preference.addEventListener("change", async () => {
      preference.disabled = true;
      try {
        preferenceStatus.textContent = await setPreference(preference.checked) ? "" : failure;
        if (eligible()) await recordView();
      } catch {
        preferenceStatus.textContent = failure;
      } finally {
        preference.checked = eligible();
        preference.disabled = false;
      }
    });
  }

  if (service && banner && (!(browserChoice?.until > Date.now()) || (eligible() && (!browserChoice.duration || (searchChoice && !("searchTerms" in browserChoice)))))) {
    banner.hidden = false;
    const buttons = [...banner.querySelectorAll("button[data-traffic-choice]")];
    for (const button of buttons) {
      button.addEventListener("click", async () => {
        for (const choice of buttons) choice.disabled = true;
        try {
          const saved = await setPreference(button.dataset.trafficChoice === "allow");
          if (saved) {
            if (eligible() && searchChoice) {
              storeChoice({...browserChoice, searchTerms: searchChoice.checked});
              loadSearchCatalog();
            }
            banner.hidden = true;
            if (eligible()) await recordView();
            await updateHomeCount();
          } else if (bannerStatus) bannerStatus.textContent = failure;
        } catch {
          if (bannerStatus) bannerStatus.textContent = failure;
        } finally {
          for (const choice of buttons) choice.disabled = false;
        }
      });
    }
  }

  async function updateHomeCount() {
    if (home) {
      const result = await fetch(counterEndpoint("home"), {cache: "no-cache"})
        .then(response => response.ok ? response.json() : null).catch(() => null);
      if (Number.isFinite(result?.count)) {
        home.textContent = number.format(result.count);
        document.querySelector("[data-traffic-home-status]")?.setAttribute("hidden", "");
      }
    }
  }

  if (service) {
    if (!banner || banner.hidden) await recordView();
    await updateHomeCount();
  }
  if (!report) return;

  const response = await fetch("/traffic-pages.json");
  if (!response.ok) return;
  const pages = await response.json();
  const search = document.querySelector("#traffic-search");
  const from = document.querySelector("#traffic-from");
  const to = document.querySelector("#traffic-to");
  const country = document.querySelector("#traffic-country");
  const sort = document.querySelector("#traffic-sort");
  const charts = report.querySelector(".traffic-charts");
  const tbody = document.querySelector("#traffic-pages");
  const views = service ? await fetch(counterEndpoint("summary"), {cache: "no-cache"})
    .then(result => result.ok ? result.json() : null).catch(() => null) : null;
  const countries = [...new Set((views ?? []).filter(row => row.day).map(row => row.country))]
    .sort((a, b) => titleSort.compare(countryName(a), countryName(b)));
  for (const code of countries) country.add(new Option(countryName(code), code));
  const hasDailyBreakdown = Boolean(views?.some(row => row.day));
  for (const control of [from, to, country]) control.disabled = !hasDailyBreakdown;

  function cell(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }

  const pageTitle = page => page.path === "/" ? (t("Startseite", "Home page")) : page.title;

  const byName = (a, b) => titleSort.compare(pageTitle(a.page), pageTitle(b.page)) ||
    titleSort.compare(a.page.path, b.page.path);
  const byViews = (a, b) => b.count - a.count || byName(a, b);

  function render() {
    const query = search.value.toLocaleLowerCase(language).trim();
    const filtered = new Map();
    for (const row of views ?? []) {
      if ((from.value && row.day < from.value) || (to.value && row.day > to.value) ||
          (country.value && row.country !== country.value)) continue;
      if (!filtered.has(row.page)) filtered.set(row.page, []);
      filtered.get(row.page).push(row);
    }
    const matches = pages.filter(page => [pageTitle(page), page.title, page.path].join(" ").toLocaleLowerCase(language).includes(query))
      .map(page => {
        const rows = filtered.get(page.path) ?? [];
        return {page, rows, count: rows.reduce((sum, row) => sum + row.count, 0)};
      });
    const visited = matches.filter(row => row.count > 0).sort(byViews);
    const total = visited.reduce((sum, row) => sum + row.count, 0);
    if (charts && typeof renderStatisticsCharts === "function") {
      const leadingPages = visited.slice(0, 8).map(({page, count}) => ({
        label: pageTitle(page), count, href: page.path,
      }));
      const remainder = total - leadingPages.reduce((sum, row) => sum + row.count, 0);
      if (remainder) {
        leadingPages.push({label: t("Weitere Seiten", "Other pages"), count: remainder});
      }
      charts.hidden = !total;
      charts.dataset.comparisonTitle = t("Aufrufe und Anteil je Seite", "Views and share by page");
      renderStatisticsCharts(charts, leadingPages, t("Anteil an den Seitenaufrufen", "Share of page views"));
    }
    tbody.replaceChildren();
    const homePage = matches.find(({page}) => page.path === "/");
    const comparators = {
      "name-asc": byName,
      "name-desc": (a, b) => byName(b, a),
      "views-asc": (a, b) => a.count - b.count || byName(a, b),
    };
    const ordered = matches.filter(row => row !== homePage).sort(comparators[sort?.value] ?? byViews);
    if (homePage) ordered.unshift(homePage);
    for (const {page, rows, count} of ordered) {
      const tr = document.createElement("tr");
      tr.toggleAttribute("data-traffic-start", page.path === "/");
      const title = cell(tr, "td", "");
      const link = cell(title, "a", pageTitle(page));
      link.href = page.path;
      const dailyRows = rows.filter(row => row.day);
      if (dailyRows.length) {
        const details = cell(title, "details", "");
        cell(details, "summary", t("Nach Datum und Land", "By date and country"));
        const list = cell(details, "ul", "");
        for (const row of dailyRows) {
          cell(list, "li", `${row.day} · ${countryName(row.country)} · ${number.format(row.count)}`);
        }
      }
      const amount = cell(tr, "td", "");
      cell(amount, "span", views ? number.format(count) : "–").className = "traffic-count";
      tbody.append(tr);
    }
    const pageCount = number.format(matches.length);
    if (views) {
      const formattedTotal = number.format(total);
      status.textContent = t("{pages} Seiten · {total} Aufrufe", "{pages} pages · {total} views", {pages: pageCount, total: formattedTotal});
    } else {
      status.textContent = t("{pages} Seiten · Zähler noch nicht verbunden", "{pages} pages · Counter not connected", {pages: pageCount});
    }
  }

  search.addEventListener("input", render);
  sort?.addEventListener("change", render);
  for (const control of [from, to, country]) control.addEventListener("change", render);
  render();
})().catch(console.error);
