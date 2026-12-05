"use strict";

(async () => {
  const section = document.querySelector("[data-traffic-overview]");
  if (!section) return;
  const {language, t} = await window.moFeatureTranslation;
  const counts = new Intl.NumberFormat(language);
  const percentages = new Intl.NumberFormat(language, {style: "percent", maximumFractionDigits: 2});
  const dates = new Intl.DateTimeFormat(language, {dateStyle: "medium", timeZone: "UTC"});
  const regions = new Intl.DisplayNames(language, {type: "region"});
  const from = section.querySelector("#overview-from");
  const to = section.querySelector("#overview-to");
  const status = section.querySelector("[role=status]");
  const content = section.querySelector("[data-overview-charts]");
  const countryBars = section.querySelector("#traffic-country-bars");
  const endpoint = section.dataset.trafficOverview;
  const countryPage = section.hasAttribute("data-traffic-country");
  const params = new URLSearchParams(location.search);
  const countryCode = (params.get("land") || "").toUpperCase();
  const validCountry = /^[A-Z]{2}$/.test(countryCode);
  if (params.get("from")) from.value = params.get("from");
  if (params.get("to")) to.value = params.get("to");
  const unknown = t("Unbekannt", "Unknown");
  const weekdayFormat = new Intl.DateTimeFormat(language, {weekday: "short", timeZone: "UTC"});
  const weekdays = Array.from({length: 7}, (_, day) => weekdayFormat.format(Date.UTC(2024, 0, 7 + day)));

  // Country groupings derived from Unicode CLDR territory containment.
  const groups = {
  "002": "DZ EG EH LY MA SD TN EA IC BF BJ CI CV GH GM GN GW LR ML MR NE NG SH SL SN TG AO CD CF CG CM GA GQ ST TD BI DJ ER ET IO KE KM MG MU MW MZ RE RW SC SO SS TF TZ UG YT ZM ZW BW LS NA SZ ZA",
  "009": "AU CC CX HM NF NZ FJ NC PG SB VU FM GU KI MH MP NR PW UM AS CK NU PF PN TK TO TV WF WS AC CP DG TA",
  "142": "AE AM AZ BH CY GE IL IQ JO KW LB OM PS QA SA SY TR YE TM TJ KG KZ UZ CN HK JP KP KR MN MO TW AF BD BT IN IR LK MV NP PK BN ID KH LA MM MY PH SG TH TL VN",
  "150": "GG IM JE AX DK EE FI FO GB IE IS LT LV NO SE SJ CQ AT BE CH DE FR LI LU MC NL BG BY CZ HU MD PL RO RU SK UA AD AL BA ES GI GR HR IT ME MK MT RS PT SI SM VA XK",
  "003": "BM CA GL PM US BZ CR GT HN MX NI PA SV AG AI AW BB BL BQ BS CU CW DM DO GD GP HT JM KN KY LC MF MQ MS PR SX TC TT VC VG VI",
  "005": "AR BO BR BV CL CO EC FK GF GS GY PE PY SR UY VE",
  "AQ": "AQ"
};
  const continentByCountry = new Map(Object.entries(groups).flatMap(([region, countries]) =>
    countries.split(" ").map(country => [country, region])));
  const regionName = code => code === "ZZ" ? unknown : regions.of(code);
  if (countryPage && validCountry) {
    const title = t("Zugriffsstatistik", "Traffic statistics") + " · " + regionName(countryCode);
    document.querySelector("main h1").textContent = title;
    document.title = title + " · MO Apps";
  }
  const time = hour => String(hour).padStart(2, "0") + ":00";
  const endTime = hour => String(hour).padStart(2, "0") + ":59";
  const dayPeriods = [
    {start: 0, end: 6, name: t("Nachts", "Night")},
    {start: 6, end: 12, name: t("Morgens", "Morning")},
    {start: 12, end: 15, name: t("Mittags", "Midday")},
    {start: 15, end: 18, name: t("Nachmittags", "Afternoon")},
    {start: 18, end: 24, name: t("Abends", "Evening")},
  ];
  const periodLabel = period => period.name + " · " + time(period.start) + "–" + endTime(period.end - 1);
  let shownHours = "all";

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function sum(rows) {
    return rows.reduce((total, row) => total + row.count, 0);
  }

  function group(rows, key) {
    const totals = new Map();
    for (const row of rows) {
      const label = key(row.label);
      totals.set(label, (totals.get(label) ?? 0) + row.count);
    }
    return [...totals].map(([label, count]) => ({label, count}));
  }

  function plot(title, rows, {
    columns = false, total = sum(rows),
    maximum = Math.max(1, ...rows.map(row => row.count)), showZeros = false,
  } = {}) {
    if (!total && !showZeros) {
      return element("p", t("Für diesen Zeitraum liegen keine Daten vor.", "No data for this period."));
    }
    const list = element("ul", "", columns ? "traffic-columns" : "traffic-bars stats-chart-legend");
    if (columns) {
      list.style.setProperty("--columns", rows.length);
      list.tabIndex = 0;
      list.setAttribute("aria-label", title);
    }
    for (const [index, {label, count, href}] of rows.entries()) {
      const item = element("li");
      item.style.setProperty("--chart-color", statsColors[index % statsColors.length]);
      if (columns) {
        const share = total ? count / total : 0;
        const description = counts.format(count) + " · " + percentages.format(share);
        const track = element("span", "", "traffic-column-track");
        const fill = element("span", "", "traffic-column-fill");
        fill.style.setProperty("--height", (100 * count / maximum) + "%");
        track.append(fill);
        item.title = label + " · " + description;
        item.append(element("strong", counts.format(count)), track, element("span", label));
        if (count) item.append(element("small", percentages.format(share)));
      } else {
        const track = element("span", "", "stats-chart-track");
        track.style.setProperty("--chart-width", (100 * count / total) + "%");
        track.setAttribute("aria-hidden", "true");
        const name = element(href ? "a" : "span", label);
        if (href) name.href = href;
        item.append(name, statisticValue(count, total), track);
      }
      list.append(item);
    }
    return list;
  }

  function chart(title, rows, {columns = false, note = ""} = {}) {
    const card = element("section", "", "traffic-overview-card");
    card.append(element("h3", title));
    if (note) card.append(element("p", note, "traffic-overview-note"));
    card.append(plot(title, rows, {columns}));
    return card;
  }

  function hourChart(hours) {
    const title = t("Uhrzeit", "Hour");
    const card = element("section", "", "traffic-overview-card traffic-hour-card");
    const header = element("div", "", "traffic-hour-heading");
    const label = element("label", t("Uhrzeit anzeigen", "Show hours"));
    const select = element("select");
    select.id = "traffic-hour-range";
    label.append(select);
    header.append(element("h3", title), label);
    const periods = element("optgroup");
    periods.label = t("Tageszeiten", "Times of day");
    for (const [index, period] of dayPeriods.entries()) periods.append(new Option(periodLabel(period), "period-" + index));
    const singles = element("optgroup");
    singles.label = t("Einzelne Stunden", "Individual hours");
    for (const [hour, row] of hours.entries()) {
      singles.append(new Option(row.label + "–" + endTime(hour), "hour-" + hour));
    }
    select.append(new Option(t("Alle 24 Stunden", "All 24 hours"), "all"), periods, singles);
    select.value = shownHours;
    const output = element("div", "", "traffic-hour-output");
    const total = sum(hours);
    const maximum = Math.max(1, ...hours.map(row => row.count));
    function update() {
      shownHours = select.value;
      const [kind, index] = shownHours.split("-");
      const period = kind === "period" ? dayPeriods[Number(index)] : null;
      const rows = period ? hours.slice(period.start, period.end) :
        kind === "hour" ? hours.slice(Number(index), Number(index) + 1) : hours;
      const list = plot(title, rows, {columns: true, total, maximum, showZeros: true});
      list.classList.add("traffic-hour-columns");
      list.toggleAttribute("data-all-hours", rows.length === 24);
      output.replaceChildren(list);
    }
    select.addEventListener("change", update);
    card.append(header, element("p", t(
      "Berliner Zeit. Die Prozentanteile beziehen sich auf alle Aufrufe im gewählten Datumsbereich.",
      "Berlin time. Percentages are based on all views in the selected date range."
    ), "traffic-overview-note"), output);
    update();
    return card;
  }

  const byCount = (a, b) => b.count - a.count;
  let pageNames;
  function getPageNames() {
    pageNames ??= fetch("/traffic-pages.json").then(response => response.json())
      .then(pages => new Map(pages.map(page => [page.path, page.title]))).catch(() => new Map());
    return pageNames;
  }

  function render(data, names) {
    const hourMap = new Map(data.hours.map(row => [Number(row.label), row.count]));
    const hours = Array.from({length: 24}, (_, hour) => ({label: time(hour), count: hourMap.get(hour) ?? 0}));
    const periods = dayPeriods.map(period => ({
      label: periodLabel(period), count: sum(hours.slice(period.start, period.end)),
    }));
    const byWeekday = new Map(group(data.dates, day => new Date(day + "T00:00:00Z").getUTCDay())
      .map(row => [row.label, row.count]));
    const week = [1, 2, 3, 4, 5, 6, 0].map(day => ({label: weekdays[day], count: byWeekday.get(day) ?? 0}));
    const sourceNames = {
      "apple-app": t("Apple-App", "Apple app"),
      "android-app": t("Android-App", "Android app"),
      unknown: t("Ohne App-Kennung", "No app label"),
    };
    content.replaceChildren(
      hourChart(hours),
      chart(t("Wochentage", "Days of the week"), week, {columns: true}),
      chart(t("Tageszeiten", "Times of day"), periods),
      chart(t("Aufrufe je Datum", "Views by date"), data.dates.map(row =>
        ({...row, label: dates.format(new Date(row.label + "T00:00:00Z"))})))
    );

    if (countryPage) {
      const total = sum(data.dates);
      section.querySelector("[data-country-views]").textContent = counts.format(total);
      section.querySelector("[data-country-share]").textContent = percentages.format(data.allViews ? total / data.allViews : 0);
      section.querySelector("[data-country-pages]").textContent = counts.format(data.pages.length);
      const pages = [...data.pages].sort(byCount).map(({label: path, count}) => ({
        label: path === "/" ? t("Startseite", "Home page") : (names.get(path) ?? path),
        count, href: names.has(path) ? path : undefined,
      }));
      const pageShare = section.querySelector("[data-country-page-share]");
      const leaders = pages.slice(0, 8);
      const others = total - sum(leaders);
      if (others) leaders.push({label: t("Weitere Seiten", "Other pages"), count: others});
      pageShare.hidden = !total;
      renderStatisticsCharts(pageShare, leaders, t("Anteil je Seite", "Share by page"), true);
      section.querySelector("[data-country-page-bars]").replaceChildren(chart(t("Meistbesuchte Seiten", "Most viewed pages"), pages));
    } else {
      renderTrafficWorldMap(data.countries);
      const continents = group(data.countries, country => continentByCountry.get(country) ?? "ZZ")
        .sort(byCount).map(row => ({...row, label: regionName(row.label)}));
      const countries = [...data.countries].sort(byCount).map(row => ({
        ...row, label: regionName(row.label), href: trafficCountryUrl(row.label),
      }));
      const browserNames = {
        single: t("Neu · an einem Tag beobachtet", "New · seen on one day"),
        returning: t("Wiederkehrend · an mehreren Tagen", "Returning · seen on multiple days"),
      };
      content.append(
        chart(t("Kontinente", "Continents"), continents),
        chart(t("Neue und wiederkehrende Browser", "New and returning browsers"),
          data.browsers.map(row => ({...row, label: browserNames[row.label]})), {
            note: t("Freiwillig erfasste Browser im gewählten Zeitraum, höchstens für die letzten 30 Tage.",
              "Opted-in browsers in the selected period, limited to the last 30 days."),
          })
      );
      countryBars.replaceChildren(chart(t("Aufrufe und Anteil je Land", "Views and share by country"), countries));
    }
    content.append(chart(t("Einstieg über Apps", "App entry"),
      data.sources.map(row => ({...row, label: sourceNames[row.label] ?? sourceNames.unknown}))));
  }

  const duration = section.querySelector("[data-traffic-duration]");
  const durationStatus = duration?.querySelector("[role=status]");
  const durationRows = duration?.querySelector("ul");

  const secondsFormat = new Intl.NumberFormat(language, {style: "unit", unit: "second"});
  const minutesFormat = new Intl.NumberFormat(language, {style: "unit", unit: "minute"});

  function formatDuration(seconds) {
    const rounded = Math.round(seconds);
    const minutes = Math.floor(rounded / 60);
    const remainder = rounded % 60;
    const brief = secondsFormat.format(remainder);
    return minutes ? minutesFormat.format(minutes) + " " + brief : brief;
  }

  async function loadDuration(params, current) {
    const url = new URL(duration.dataset.trafficDuration);
    for (const [name, value] of params) url.searchParams.set(name, value);
    try {
      const response = await fetch(url, {cache: "no-cache"});
      if (!response.ok) throw new Error("Duration statistics unavailable");
      const data = await response.json();
      const samples = data.reduce((total, row) => total + row.samples, 0);
      const names = samples ? await getPageNames() : new Map();
      if (current !== sequence) return;
      durationRows.replaceChildren();
      if (!samples) {
        durationStatus.textContent = t("Noch keine Verweildauer für diesen Zeitraum erfasst.",
          "No viewing time has been recorded for this period yet.");
        return;
      }
      const seconds = data.reduce((total, row) => total + row.seconds, 0);
      durationStatus.textContent = t(
        "Durchschnitt: {duration} · {count} gemessene Aufrufe",
        "Average: {duration} · {count} measured views",
        {duration: formatDuration(seconds / samples), count: counts.format(samples)}
      );
      const rows = data.map(row => ({...row, average: row.seconds / row.samples}))
        .sort((a, b) => b.average - a.average);
      const maximum = rows[0].average;
      for (const [index, row] of rows.entries()) {
        const item = element("li");
        item.style.setProperty("--chart-color", statsColors[index % statsColors.length]);
        const label = row.page === "/" ? t("Startseite", "Home page") : (names.get(row.page) ?? row.page);
        const value = element("strong", formatDuration(row.average), "traffic-duration-amount");
        value.title = t("{count} gemessene Aufrufe", "{count} measured views", {count: counts.format(row.samples)});
        const track = element("span", "", "stats-chart-track");
        track.style.setProperty("--chart-width", (100 * row.average / maximum) + "%");
        track.setAttribute("aria-hidden", "true");
        item.append(element("span", label), value, track);
        durationRows.append(item);
      }
    } catch {
      if (current !== sequence) return;
      durationRows.replaceChildren();
      durationStatus.textContent = t("Die Verweildauer ist gerade nicht erreichbar.", "Viewing time is temporarily unavailable.");
    }
  }

  const searchBars = section.querySelector("#traffic-search-bars");

  async function loadSearchTerms(filters, current) {
    const title = t("Häufigste Suchbegriffe · Top 20", "Most frequent search terms · Top 20");
    const note = t("Abgeschlossene Suchen nach erfassten öffentlichen Begriffen. Prozentanteile beziehen sich auf die angezeigten Begriffe.",
      "Completed searches for tracked public terms. Percentages refer to the displayed terms.");
    const url = new URL("https://bodtke.org/statistik/suchstatistik.php");
    url.search = filters.toString();
    searchBars.replaceChildren(chart(title, [], {note: t("Suchstatistik wird geladen …", "Loading search statistics …")}));
    try {
      const response = await fetch(url, {cache: "no-cache"});
      if (!response.ok) throw new Error("Search statistics unavailable");
      const rows = await response.json();
      if (current === sequence) searchBars.replaceChildren(chart(title, rows, {note}));
    } catch {
      if (current === sequence) searchBars.replaceChildren(chart(title, [], {
        note: t("Die Suchstatistik ist gerade nicht erreichbar.", "Search statistics are temporarily unavailable."),
      }));
    }
  }

  let sequence = 0;
  async function load() {
    const current = ++sequence;
    if (countryPage && !validCountry) {
      status.textContent = t("Bitte wähle ein Land in der Weltkarte.", "Choose a country on the world map.");
      return;
    }
    if (from.value && to.value && from.value > to.value) {
      status.textContent = t("Das Startdatum liegt nach dem Enddatum.", "The start date is after the end date.");
      return;
    }
    const url = new URL(endpoint);
    if (from.value) url.searchParams.set("from", from.value);
    if (to.value) url.searchParams.set("to", to.value);
    const back = section.querySelector("[data-traffic-country-back]");
    if (back) {
      const map = new URL(back.href);
      map.search = url.search;
      const language = params.get("lang");
      if (language) map.searchParams.set("lang", language);
      back.href = map.href;
      url.searchParams.set("land", countryCode);
      for (const link of document.querySelectorAll('.site-language a[href*="statistik-zugriffe-land"]')) {
        const target = new URL(link.href);
        for (const key of ["land", "from", "to"]) {
          const value = url.searchParams.get(key);
          if (value) target.searchParams.set(key, value);
          else target.searchParams.delete(key);
        }
        link.href = target.href;
      }
    }
    if (duration) loadDuration(url.searchParams, current);
    if (searchBars) loadSearchTerms(url.searchParams, current);
    try {
      const response = await fetch(url, {cache: "no-cache"});
      if (!response.ok) throw new Error("Statistics unavailable");
      const data = await response.json();
      const names = countryPage && data.pages.length ? await getPageNames() : new Map();
      if (current !== sequence) return;
      render(data, names);
      status.textContent = t(
        "{count} Aufrufe im gewählten Zeitraum", "{count} views in the selected period",
        {count: counts.format(sum(data.dates))}
      );
    } catch {
      if (current === sequence) status.textContent = t("Die Auswertung ist gerade nicht erreichbar.", "Statistics are temporarily unavailable.");
    }
  }

  from.addEventListener("change", load);
  to.addEventListener("change", load);
  load();
})();
