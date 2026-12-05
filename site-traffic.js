"use strict";

(async () => {
  const language = document.documentElement.lang;
  const english = language.startsWith("en");
  const number = new Intl.NumberFormat(language);
  const titleSort = new Intl.Collator(language);
  const regions = new Intl.DisplayNames(language, { type: "region" });
  const countryName = code => code === "ZZ" ? (english ? "Unknown" : "Unbekannt") : regions.of(code);
  const report = document.querySelector("[data-traffic-report]");
  const home = document.querySelector("[data-traffic-home]");
  const status = document.querySelector("#traffic-status");
  const configuration = await fetch("/traffic-service.json", {cache: "no-cache"}).then(response => response.json());
  const base = configuration.base ? new URL(configuration.base, location.origin) : null;
  const service = base && (base.protocol === "https:" || base.origin === location.origin) ? base : null;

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
      const result = await fetch(new URL("widerruf", service), {
        method: "POST", body: new URLSearchParams({browser: token}), keepalive: true,
      });
      return result.ok;
    } catch {
      return false;
    }
  }

  const eligible = () => Boolean(browserChoice?.token && !browserChoice.revoked && browserChoice.until > Date.now());
  let recorded = false;

  async function recordView() {
    if (!service || !eligible() || recorded) return;
    recorded = true;
    const target = new URL("view", service);
    target.searchParams.set("page", location.pathname === "/index.html" ? "/" : location.pathname);
    const source = new URLSearchParams(location.search).get("quelle");
    if (source === "apple-app" || source === "android-app") target.searchParams.set("source", source);
    await fetch(target, {
      method: "POST", body: new URLSearchParams({browser: browserChoice.token}), keepalive: true,
    }).catch(() => undefined);
  }

  function storeChoice(value) {
    localStorage.setItem(browserKey, JSON.stringify(value));
    browserChoice = value;
  }

  async function setPreference(enabled) {
    if (enabled) {
      if (eligible()) return true;
      if (browserChoice?.token && !await revokeBrowser(browserChoice.token)) return false;
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      const token = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
      storeChoice({token, until: Date.now() + optedInFor});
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

  const preference = document.querySelector("#traffic-browser-choice");
  const preferenceStatus = document.querySelector("#traffic-browser-status");
  const banner = document.querySelector("[data-traffic-consent]");
  const bannerStatus = banner?.querySelector("[role=status]");
  const failure = english ? "Your choice could not be saved yet." : "Die Auswahl konnte noch nicht gespeichert werden.";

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

  if (service && banner && !(browserChoice?.until > Date.now())) {
    banner.hidden = false;
    const buttons = [...banner.querySelectorAll("button[data-traffic-choice]")];
    for (const button of buttons) {
      button.addEventListener("click", async () => {
        for (const choice of buttons) choice.disabled = true;
        try {
          const saved = await setPreference(button.dataset.trafficChoice === "allow");
          if (saved) {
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
      const result = await fetch(new URL("home", service), {cache: "no-cache"})
        .then(response => response.ok ? response.json() : null).catch(() => null);
      if (Number.isFinite(result?.count)) {
        home.textContent = number.format(result.count);
        document.querySelector("[data-traffic-home-status]")?.setAttribute("hidden", "");
      }
    }
  }

  if (service) {
    await recordView();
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
  const views = service ? await fetch(new URL("summary", service), {cache: "no-cache"})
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

  const pageTitle = page => page.path === "/" ? (english ? "Home page" : "Startseite") : page.title;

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
        leadingPages.push({label: english ? "Other pages" : "Weitere Seiten", count: remainder});
      }
      charts.hidden = !total;
      renderStatisticsCharts(charts, leadingPages, english ? "Share of page views" : "Anteil an den Seitenaufrufen");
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
        cell(details, "summary", english ? "By date and country" : "Nach Datum und Land");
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
      status.textContent = english ? `${pageCount} pages · ${formattedTotal} views` : `${pageCount} Seiten · ${formattedTotal} Aufrufe`;
    } else {
      status.textContent = english ? `${pageCount} pages · Counter not connected` : `${pageCount} Seiten · Zähler noch nicht verbunden`;
    }
  }

  search.addEventListener("input", render);
  sort?.addEventListener("change", render);
  for (const control of [from, to, country]) control.addEventListener("change", render);
  render();
})().catch(console.error);
