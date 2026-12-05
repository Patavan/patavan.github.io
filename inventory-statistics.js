"use strict";

const inventory = document.querySelector("[data-inventory]");
const language = document.documentElement.lang;
const number = new Intl.NumberFormat(language);

async function fetchInventory(path, format) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Inventory unavailable: ${path}`);
  return response[format]();
}

function makeInventoryList(title, rows) {
  const section = document.createElement("details");
  section.className = "stats-detail";
  const summary = document.createElement("summary");
  const name = document.createElement("span");
  name.className = "stats-detail-name";
  name.textContent = title;
  const count = document.createElement("span");
  count.className = "stats-detail-count";
  count.textContent = number.format(rows.length);
  count.setAttribute("aria-label", `${count.textContent} ${statsEnglish ? "entries" : "Einträge"}`);
  summary.append(name, document.createTextNode(" "), count);
  const list = document.createElement("ul");
  for (const { label, href, note, cost, platforms } of rows) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.textContent = label;
    link.href = href;
    item.append(link);
    if (platforms?.length) {
      const badges = document.createElement("span");
      badges.className = "stats-app-platforms";
      for (const platform of platforms) {
        const badge = document.createElement("span");
        badge.dataset.device = platform;
        badge.textContent = platform;
        badges.append(badge);
      }
      item.append(badges);
    } else if (note) {
      const description = document.createElement("span");
      description.textContent = note;
      if (cost) description.dataset.planCost = cost;
      item.append(description);
    }
    list.append(item);
  }
  section.append(summary, list);
  return section;
}

function renderWeatherStationList(stations, browser) {
  const search = browser.querySelector("input");
  const filter = browser.querySelector("select");
  const result = browser.querySelector("[data-station-results]");
  const list = browser.querySelector("[data-station-groups]");
  const more = browser.querySelector("button");
  const regionNames = new Intl.DisplayNames([language], { type: "region" });
  const normalize = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const displayName = station => /^\d+$/.test(station.name.trim())
    ? (statsEnglish ? "Unnamed station" : "Station ohne Namen")
    : station.name;
  const indexed = [...stations].sort((a, b) => a.name.localeCompare(b.name, language, { numeric: true }))
    .map(station => ({
      ...station,
      filter: /^[A-Z]{2}$/.test(station.country) ? station.country : "ZZ",
      search: normalize(`${displayName(station)} ${station.region ?? ""} ${station.country ?? ""} ${/^[A-Z]{2}$/.test(station.country) ? regionNames.of(station.country) : ""} ${station.provider ?? ""}`),
    }));
  const regions = [...new Set(indexed.map(station => station.filter).filter(Boolean))]
    .map(code => [code, code === "ZZ" ? (statsEnglish ? "Unknown country" : "Land unbekannt") : regionNames.of(code)])
    .sort((a, b) => {
      const priority = code => code === "DE" ? 0 : code === "ZZ" ? 2 : 1;
      return priority(a[0]) - priority(b[0]) || a[1].localeCompare(b[1], language);
    });
  for (const [code, label] of regions) filter.add(new Option(label, code));
  let limit = 100;

  function showStations() {
    const terms = normalize(search.value.trim()).split(/\s+/);
    const matches = indexed.filter(station => (!filter.value || station.filter === filter.value)
      && terms.every(term => station.search.includes(term)));
    const shown = Math.min(limit, matches.length);
    result.textContent = statsEnglish
      ? `${number.format(matches.length)} of ${number.format(stations.length)} stations · ${number.format(shown)} displayed`
      : `${number.format(matches.length)} von ${number.format(stations.length)} Stationen · ${number.format(shown)} angezeigt`;
    function stationRow(station) {
      const row = document.createElement("li");
      const link = document.createElement(station.url ? "a" : "span");
      if (station.url) link.href = station.url;
      link.textContent = displayName(station);
      const meta = document.createElement("small");
      meta.textContent = [
        station.filter !== "ZZ" && regionNames.of(station.filter),
        station.region && station.region !== regionNames.of(station.filter) && station.region,
      ].filter(Boolean).join(" · ");
      row.append(link, meta);
      return row;
    }

    const groups = new Map();
    for (const station of matches) {
      if (!groups.has(station.filter)) groups.set(station.filter, []);
      groups.get(station.filter).push(station);
    }
    const sections = [];
    let remaining = limit;
    for (const [code, label] of regions) {
      const countryStations = groups.get(code);
      if (!countryStations?.length || remaining === 0) continue;
      const section = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = `${label} · ${number.format(countryStations.length)}`;
      const rows = document.createElement("ul");
      rows.className = "station-link-list";
      const visibleStations = countryStations.slice(0, remaining);
      rows.append(...visibleStations.map(stationRow));
      remaining -= visibleStations.length;
      section.append(heading, rows);
      sections.push(section);
    }
    list.replaceChildren(...sections);
    more.hidden = shown === matches.length;
  }

  function resetResults() {
    limit = 100;
    showStations();
  }

  search.addEventListener("input", resetResults);
  filter.addEventListener("change", resetResults);
  more.addEventListener("click", () => {
    limit += 100;
    showStations();
  });
  showStations();
  browser.hidden = false;
}

async function updateInventory() {
  const source = inventory.dataset.source;
  if (inventory.dataset.inventory === "apps") {
    const { apps } = await fetchInventory(source, "json");
    inventory.querySelector("[data-total]").textContent = number.format(apps.length);
    const details = inventory.querySelector("[data-inventory-details]");
    const sortedApps = [...apps].sort((a, b) => a.name.localeCompare(b.name, language));
    const appRows = records => records.map(app => {
      const profile = new URL(statsEnglish ? "/app-profil.en.html" : "/app-profil.html", location.origin);
      profile.searchParams.set("app", app.id);
      const locale = new URLSearchParams(location.search).get("lang");
      if (locale) profile.searchParams.set("lang", locale);
      return { label: app.name, href: profile.href, platforms: app.platforms };
    });
    details.append(makeInventoryList(statsEnglish ? "All apps" : "Alle Apps", appRows(sortedApps)));
    const rows = [...inventory.querySelectorAll("[data-platform]")].map(cell => {
      const platform = cell.dataset.platform;
      const available = sortedApps.filter(app => app.platforms.includes(platform));
      cell.textContent = number.format(available.length);
      const group = makeInventoryList(platform, appRows(available));
      group.id = `apps-${platform.toLowerCase()}`;
      details.append(group);
      return { label: platform, count: available.length, href: `#${group.id}` };
    });
    renderStatisticsCharts(inventory, rows, statsEnglish ? "Share of platform listings (apps can count more than once)" : "Anteile an Plattform-Zuordnungen (Apps können mehrfach zählen)");
    return;
  }

  const html = await fetchInventory(source, "text");
  const directory = new DOMParser().parseFromString(html, "text/html");
  if (inventory.dataset.inventory === "weather") {
    const sources = [...directory.querySelectorAll("[data-weather-sources] > li > a")];
    if (!sources.length) return;
    const [stationInventory, refreshedDwd] = await Promise.all([
      fetchInventory("/wetter-stationen.json", "json").catch(() => ({})),
      fetch("https://raw.githubusercontent.com/Patavan/patavan.github.io/weather-stations/dwd-stationen.json", {
        signal: AbortSignal.timeout(3500),
      }).then(response => response.ok ? response.json() : null).catch(() => null),
    ]);
    if (refreshedDwd?.stations?.length && refreshedDwd.date >= (stationInventory.dwd?.date || "")) {
      stationInventory.dwd = refreshedDwd;
    }
    const detailRoute = statsEnglish ? "/wetterquelle.en.html" : "/wetterquelle.html";
    const serviceNotes = {
      "open-meteo": {
        de: "Open-Meteo stellt Vorhersagen verschiedener Wetterdienste über eine API bereit. Je nach Standort und gewünschtem Modell verwendet der Dienst beispielsweise Modellrechnungen des DWD, ECMWF oder NOAA. Die Vorhersage für einen Ort wird aus den Modellrastern berechnet.",
        en: "Open-Meteo provides forecasts from several weather services through an API. Depending on the location and model selected, it can use forecasts from DWD, ECMWF or NOAA. Point forecasts are calculated from model grids.",
        href: "https://open-meteo.com/en/docs",
      },
      ecmwf: {
        de: "Das ECMWF verarbeitet Beobachtungen von Wetterdiensten, Satelliten und weiteren Messsystemen. Sie helfen, den Ausgangszustand der Atmosphäre zu bestimmen. Darauf bauen die Vorhersagen des physikalischen IFS und des KI-Systems AIFS auf.",
        en: "ECMWF uses observations from weather services, satellites and other observing systems to estimate the initial state of the atmosphere. This feeds forecasts from its physics-based IFS and its AI-based AIFS.",
        href: "https://www.ecmwf.int/en/forecasts",
      },
      rainviewer: {
        de: "RainViewer bündelt Wetterradarbilder öffentlicher und anderer Radarbetreiber. Aus aufeinanderfolgenden Radarbildern erstellt der Dienst eine animierte Niederschlagskarte. Die Radarstandorte sind in der Abdeckungskarte des Anbieters dokumentiert.",
        en: "RainViewer combines weather radar imagery from public agencies and other operators. Successive radar images form an animated precipitation map. RainViewer documents the radar locations in its coverage map.",
        href: "https://www.rainviewer.com/coverage.html",
      },
    };
    const rows = sources.map(source => {
      const label = source.textContent.trim();
      const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      return {
        label, slug, count: 1,
        href: `${detailRoute}?anbieter=${encodeURIComponent(slug)}`,
        provider: new URL(source.getAttribute("href"), location.origin).href,
      };
    });

    for (const [slug, stationData] of Object.entries(stationInventory)) {
      if (!stationData.label || rows.some(row => row.slug === slug)) continue;
      rows.push({
        label: stationData.label,
        slug,
        href: `${detailRoute}?anbieter=${encodeURIComponent(slug)}`,
      });
    }
    const total = inventory.querySelector("[data-total]");
    const stationRows = rows.flatMap(row => {
      const count = stationInventory[row.slug]?.stations.length;
      return count ? [{ ...row, count }] : [];
    });
    if (total) {
      total.textContent = number.format(stationRows.reduce((sum, row) => sum + row.count, 0));
      inventory.querySelector("[data-weather-provider-total]").textContent = number.format(rows.length);
      inventory.querySelector("[data-weather-provider-stations]").textContent = number.format(stationRows.length);
      inventory.querySelector("[data-weather-provider-other]").textContent = number.format(rows.length - stationRows.length);
    }

    if (inventory.hasAttribute("data-weather-detail")) {
      const slug = new URLSearchParams(location.search).get("anbieter");
      if (!slug) {
        const heading = document.querySelector("h1");
        heading.textContent = statsEnglish ? "GittiWedia · Station archive" : "GittiWedia · Stationsarchiv";
        document.title = heading.textContent;
        const body = inventory.querySelector("[data-weather-station-count]");
        body.hidden = true;
        const links = document.createElement("ul");
        links.className = "station-link-list station-provider-list";
        const browser = inventory.querySelector("[data-station-browser]");
        const stations = stationRows.flatMap(row => stationInventory[row.slug].stations.map(station => ({
          ...station, country: station.country || (row.slug === "dwd" ? "DE" : undefined), provider: row.label,
        })));
        renderWeatherStationList(stations, browser);
        for (const row of rows.filter(row => stationInventory[row.slug]?.stations.length)) {
          const item = document.createElement("li");
          const link = document.createElement("a");
          link.href = row.href;
          link.textContent = row.label;
          item.append(link);
          links.append(item);
        }
        inventory.append(links);
        inventory.hidden = false;
        inventory.previousElementSibling.hidden = true;
        return;
      }
      if (slug === "eigene-wetterstation") {
        const heading = document.querySelector("h1");
        heading.textContent = statsEnglish ? "Own weather station" : "Eigene Wetterstation";
        document.title = `${heading.textContent} · MO Apps`;
        inventory.querySelector("h2").hidden = true;
        inventory.querySelector("[data-weather-station-count]").textContent = statsEnglish
          ? "No own weather station has been entered yet."
          : "Hier ist noch keine eigene Wetterstation eingetragen.";
        inventory.hidden = false;
        inventory.previousElementSibling.hidden = true;
        return;
      }
      const source = rows.find(row => row.slug === slug);
      if (!source) return;
      document.querySelector("h1").textContent = source.label;
      document.title = `${source.label} · MO Apps`;
      const stationData = stationInventory[slug];
      const service = serviceNotes[slug];
      if (service) {
        inventory.querySelector("h2").textContent = statsEnglish ? "Where the data comes from" : "Woher die Daten kommen";
        const description = inventory.querySelector("[data-weather-station-count]");
        description.textContent = statsEnglish ? service.en : service.de;
        const reference = document.createElement("a");
        reference.href = service.href;
        reference.textContent = statsEnglish ? "Official documentation" : "Offizielle Dokumentation";
        description.after(reference);
      }
      if (stationData?.stations.length) {
        const stationCount = number.format(stationData.stations.length);
        const description = inventory.querySelector("[data-weather-station-count]");
        const date = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" })
          .format(new Date(stationData.archiveDate || stationData.date));
        description.textContent = statsEnglish
          ? `${stationCount} stations · Data as of ${date}`
          : `${stationCount} Stationen · Datenstand ${date}`;
        if (stationData.attribution) {
          const credit = document.createElement("small");
          credit.textContent = [stationData.attribution, stationData.licence].filter(Boolean).join(" · ");
          if (stationData.source) {
            const sourceLink = document.createElement("a");
            sourceLink.href = stationData.source;
            sourceLink.textContent = credit.textContent;
            credit.replaceChildren(sourceLink);
          }
          description.after(credit);
        }
        const stations = stationData.stations.map(station => ({
          country: slug === "dwd" ? "DE" : undefined, ...station,
        }));
        renderWeatherStationList(stations, inventory.querySelector("[data-station-browser]"));
      }
      inventory.hidden = false;
      inventory.previousElementSibling.hidden = true;
      return;
    }

    renderStatisticsCharts(inventory, stationRows, statsEnglish
      ? "Share of station locations listed here"
      : "Anteile der hier gelisteten Messstationen");
    const serviceRows = rows.filter(row => serviceNotes[row.slug] && !stationInventory[row.slug]?.stations.length);
    if (serviceRows.length) {
      const section = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = statsEnglish ? "Weather services without station entries" : "Wetterdienste ohne Stationseinträge";
      const links = document.createElement("ul");
      links.className = "station-link-list";
      for (const service of serviceRows) {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = service.href;
        link.textContent = service.label;
        item.append(link);
        links.append(item);
      }
      section.append(heading, links);
      inventory.append(section);
    }
    return;
  }

  const cards = [...inventory.querySelectorAll("[data-country]")];
  const requested = new URLSearchParams(location.search).get("land");
  const selected = cards.find(card => card.dataset.country === requested);
  if (selected) {
    inventory.querySelector("h2").textContent = selected.querySelector("[data-vpn-country-link]").textContent;
    inventory.querySelector("[data-vpn-country-back]")?.removeAttribute("hidden");
  }
  const countryRows = [];
  const uniqueProviders = new Set();
  const details = inventory.querySelector("[data-inventory-details]");
  details.hidden = !selected;
  const detailHeading = inventory.querySelector("[data-vpn-detail-heading]");
  if (detailHeading) detailHeading.hidden = !selected;
  for (const card of cards) {
    card.hidden = Boolean(selected && card !== selected);
    if (card.hidden) continue;
    const section = directory.querySelector(`[data-vpn-country="${card.dataset.country}"]`);
    if (!section) continue;
    const plans = [...section.querySelectorAll(".vpn-plan")];
    const providers = new Set(plans.map(plan => plan.dataset.vpnProvider));
    if (!plans.length || providers.has(undefined)) continue;
    for (const provider of providers) uniqueProviders.add(provider);
    const label = (card.querySelector("[data-vpn-country-link]") || card.querySelector("dt")).textContent;
    const directoryUrl = new URL(source, location.origin);
    directoryUrl.searchParams.set("land", card.dataset.country);
    const planRows = plans.map(plan => {
      const title = plan.querySelector("summary strong").textContent.trim();
      const planUrl = new URL(directoryUrl);
      planUrl.searchParams.set("tarif", title);
      const cost = plan.closest("[data-cost]").dataset.cost;
      return {
        label: title, href: planUrl.href, cost,
        note: cost === "free" ? (statsEnglish ? "Free" : "Kostenlos") : (statsEnglish ? "Paid" : "Kostenpflichtig"),
      };
    }).sort((a, b) => a.label.localeCompare(b.label, language));
    const statisticsHref = "?land=" + encodeURIComponent(card.dataset.country);
    if (selected) {
      const group = makeInventoryList(label, planRows);
      group.open = true;
      details.append(group);
    }
    countryRows.push({ label, count: plans.length, href: selected ? directoryUrl.href : statisticsHref });
    const free = plans.filter(plan => plan.closest("[data-cost]").dataset.cost === "free").length;
    const providerCount = card.querySelector("[data-vpn-provider-count]");
    if (!providerCount) {
      card.querySelector("[data-vpn-count]").textContent = statsEnglish
        ? `${number.format(providers.size)} providers · ${number.format(plans.length)} plans`
        : `${number.format(providers.size)} Anbieter · ${number.format(plans.length)} Tarife`;
      card.querySelector("[data-vpn-cost]").textContent = statsEnglish
        ? `${number.format(free)} free · ${number.format(plans.length - free)} paid`
        : `${number.format(free)} kostenlos · ${number.format(plans.length - free)} kostenpflichtig`;
      continue;
    }
    providerCount.textContent = number.format(providers.size);
    card.querySelector("[data-vpn-plan-count]").textContent = number.format(plans.length);
    card.querySelector("[data-vpn-free]").textContent = number.format(free);
    card.querySelector("[data-vpn-paid]").textContent = number.format(plans.length - free);
    const share = new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 });
    const freeShare = card.querySelector("[data-vpn-free-share]");
    const paidShare = card.querySelector("[data-vpn-paid-share]");
    if (freeShare) freeShare.textContent = share.format(free / plans.length);
    if (paidShare) paidShare.textContent = share.format((plans.length - free) / plans.length);
    card.querySelector(".vpn-country-split span").style.inlineSize = `${100 * free / plans.length}%`;
  }
  const total = countryRows.reduce((sum, row) => sum + row.count, 0);
  inventory.querySelector("[data-vpn-total]").textContent = number.format(total);
  inventory.querySelector("[data-vpn-providers]").textContent = number.format(uniqueProviders.size);
  if (selected) {
    const free = Number(selected.querySelector("[data-vpn-free]").textContent);
    renderStatisticsCharts(inventory, [
      { label: statsEnglish ? "Free" : "Kostenlos", count: free },
      { label: statsEnglish ? "Paid" : "Kostenpflichtig", count: total - free },
    ], statsEnglish ? "Plans by cost" : "Tarife nach Zugang");
  } else {
    renderStatisticsCharts(inventory, countryRows, statsEnglish
      ? "Share of country plan listings"
      : "Anteile an den Tarif-Einträgen aller Länder");
  }
}

function openInventorySection() {
  const id = location.hash.slice(1);
  const target = id && document.getElementById(id);
  if (target?.matches(".stats-detail")) target.open = true;
}

window.addEventListener("hashchange", openInventorySection);
updateInventory().then(openInventorySection).catch(console.error);
