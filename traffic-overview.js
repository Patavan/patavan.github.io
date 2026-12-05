"use strict";

(() => {
  const section = document.querySelector("[data-traffic-overview]");
  if (!section) return;
  const language = document.documentElement.lang;
  const english = language.startsWith("en");
  const t = (de, en) => english ? en : de;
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
  const unknown = t("Unbekannt", "Unknown");
  const weekdays = t(["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);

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
  const time = hour => String(hour).padStart(2, "0") + ":00";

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

  function chart(title, rows, {columns = false, note = ""} = {}) {
    const card = element("section", "", "traffic-overview-card");
    card.append(element("h3", title));
    if (note) card.append(element("p", note, "traffic-overview-note"));
    const total = sum(rows);
    if (!total) {
      card.append(element("p", t("Für diesen Zeitraum liegen keine Daten vor.", "No data for this period.")));
      return card;
    }
    const list = element("ul", "", columns ? "traffic-columns" : "traffic-bars stats-chart-legend");
    if (columns) {
      list.style.setProperty("--columns", rows.length);
      list.tabIndex = 0;
      list.setAttribute("aria-label", title);
    }
    const max = Math.max(...rows.map(row => row.count));
    for (const [index, {label, count}] of rows.entries()) {
      const item = element("li");
      item.style.setProperty("--chart-color", statsColors[index % statsColors.length]);
      if (columns) {
        const description = counts.format(count) + " · " + percentages.format(count / total);
        const track = element("span", "", "traffic-column-track");
        const fill = element("span", "", "traffic-column-fill");
        fill.style.setProperty("--height", (100 * count / max) + "%");
        track.append(fill);
        item.title = label + " · " + description;
        item.append(element("strong", counts.format(count)), track, element("span", label));
        if (count) item.append(element("small", percentages.format(count / total)));
      } else {
        const track = element("span", "", "stats-chart-track");
        track.style.setProperty("--chart-width", (100 * count / total) + "%");
        track.setAttribute("aria-hidden", "true");
        item.append(element("span", label), statisticValue(count, total), track);
      }
      list.append(item);
    }
    card.append(list);
    return card;
  }

  function render(data) {
    renderTrafficWorldMap(data.countries);
    const hourMap = new Map(data.hours.map(row => [Number(row.label), row.count]));
    const hours = Array.from({length: 24}, (_, hour) => ({label: time(hour), count: hourMap.get(hour) ?? 0}));
    const dayPeriods = t(
      ["Nachts · 00–06 Uhr", "Morgens · 06–12 Uhr", "Mittags · 12–15 Uhr", "Nachmittags · 15–18 Uhr", "Abends · 18–24 Uhr"],
      ["Night · 00–06", "Morning · 06–12", "Midday · 12–15", "Afternoon · 15–18", "Evening · 18–24"]
    );
    const boundaries = [0, 6, 12, 15, 18, 24];
    const periods = dayPeriods.map((label, index) => ({
      label, count: sum(hours.slice(boundaries[index], boundaries[index + 1])),
    }));
    const byWeekday = new Map(group(data.dates, day => new Date(day + "T00:00:00Z").getUTCDay())
      .map(row => [row.label, row.count]));
    const week = [1, 2, 3, 4, 5, 6, 0].map(day => ({label: weekdays[day], count: byWeekday.get(day) ?? 0}));
    const byCount = (a, b) => b.count - a.count;
    const continents = group(data.countries, country => continentByCountry.get(country) ?? "ZZ")
      .sort(byCount).map(row => ({...row, label: regionName(row.label)}));
    const countries = [...data.countries].sort(byCount).map(row => ({...row, label: regionName(row.label)}));
    const sourceNames = {
      "apple-app": t("Apple-App", "Apple app"),
      "android-app": t("Android-App", "Android app"),
      unknown: t("Ohne App-Kennung", "No app label"),
    };
    const browserNames = {
      single: t("Neu · an einem Tag beobachtet", "New · seen on one day"),
      returning: t("Wiederkehrend · an mehreren Tagen", "Returning · seen on multiple days"),
    };
    content.replaceChildren(
      chart(t("Uhrzeit", "Hour"), hours, {columns: true, note: t("Berliner Zeit", "Berlin time")}),
      chart(t("Wochentage", "Days of the week"), week, {columns: true}),
      chart(t("Tageszeiten", "Times of day"), periods),
      chart(t("Aufrufe je Datum", "Views by date"), data.dates.map(row =>
        ({...row, label: dates.format(new Date(row.label + "T00:00:00Z"))}))),
      chart(t("Kontinente", "Continents"), continents),
      chart(t("Neue und wiederkehrende Browser", "New and returning browsers"),
        data.browsers.map(row => ({...row, label: browserNames[row.label]})), {
          note: t("Freiwillig erfasste Browser im gewählten Zeitraum, höchstens für die letzten 30 Tage.",
            "Opted-in browsers in the selected period, limited to the last 30 days."),
        }),
      chart(t("Einstieg über Apps", "App entry"),
        data.sources.map(row => ({...row, label: sourceNames[row.label] ?? sourceNames.unknown})))
    );
    countryBars.replaceChildren(chart(t("Aufrufe und Anteil je Land", "Views and share by country"), countries));
  }

  const duration = section.querySelector("[data-traffic-duration]");
  const durationStatus = duration.querySelector("[role=status]");
  const durationRows = duration.querySelector("ul");
  let pageNames;

  function formatDuration(seconds) {
    const rounded = Math.round(seconds);
    const minutes = Math.floor(rounded / 60);
    const remainder = rounded % 60;
    const brief = counts.format(remainder) + t(" Sek.", " sec");
    return minutes ? counts.format(minutes) + t(" Min. ", " min ") + brief : brief;
  }

  async function loadDuration(params, current) {
    const url = new URL(duration.dataset.trafficDuration);
    url.search = params.toString();
    try {
      const response = await fetch(url, {cache: "no-cache"});
      if (!response.ok) throw new Error("Duration statistics unavailable");
      const data = await response.json();
      const samples = data.reduce((total, row) => total + row.samples, 0);
      if (samples && !pageNames) {
        pageNames = fetch("/traffic-pages.json").then(response => response.json())
          .then(pages => new Map(pages.map(page => [page.path, page.title]))).catch(() => new Map());
      }
      const names = samples ? await pageNames : new Map();
      if (current !== sequence) return;
      durationRows.replaceChildren();
      if (!samples) {
        durationStatus.textContent = t("Noch keine Verweildauer für diesen Zeitraum erfasst.",
          "No viewing time has been recorded for this period yet.");
        return;
      }
      const seconds = data.reduce((total, row) => total + row.seconds, 0);
      durationStatus.textContent = t(
        "Durchschnitt: " + formatDuration(seconds / samples) + " · " + counts.format(samples) + " gemessene Aufrufe",
        "Average: " + formatDuration(seconds / samples) + " · " + counts.format(samples) + " measured views"
      );
      const rows = data.map(row => ({...row, average: row.seconds / row.samples}))
        .sort((a, b) => b.average - a.average);
      const maximum = rows[0].average;
      for (const [index, row] of rows.entries()) {
        const item = element("li");
        item.style.setProperty("--chart-color", statsColors[index % statsColors.length]);
        const label = row.page === "/" ? t("Startseite", "Home page") : (names.get(row.page) ?? row.page);
        const value = element("strong", formatDuration(row.average), "traffic-duration-amount");
        value.title = t(counts.format(row.samples) + " gemessene Aufrufe", counts.format(row.samples) + " measured views");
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

  let sequence = 0;
  async function load() {
    const current = ++sequence;
    if (from.value && to.value && from.value > to.value) {
      status.textContent = t("Das Startdatum liegt nach dem Enddatum.", "The start date is after the end date.");
      return;
    }
    const url = new URL(endpoint);
    if (from.value) url.searchParams.set("from", from.value);
    if (to.value) url.searchParams.set("to", to.value);
    loadDuration(url.searchParams, current);
    try {
      const response = await fetch(url, {cache: "no-cache"});
      if (!response.ok) throw new Error("Statistics unavailable");
      const data = await response.json();
      if (current !== sequence) return;
      render(data);
      status.textContent = t(
        counts.format(sum(data.dates)) + " Aufrufe im gewählten Zeitraum",
        counts.format(sum(data.dates)) + " views in the selected period"
      );
    } catch {
      if (current === sequence) status.textContent = t("Die Auswertung ist gerade nicht erreichbar.", "Statistics are temporarily unavailable.");
    }
  }

  from.addEventListener("change", load);
  to.addEventListener("change", load);
  load();
})();
