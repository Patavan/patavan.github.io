"use strict";

async function loadWebcamStatistics() {
  const language = document.documentElement.lang;
  const english = language.startsWith("en");
  const locale = english ? "en" : "de";
  const response = await fetch("/webcam-standorte.json", { cache: "no-cache" });
  if (!response.ok) return;
  const offers = await response.json();
  const names = new Intl.DisplayNames(language, { type: "region" });
  const number = new Intl.NumberFormat(language);
  const collator = new Intl.Collator(language);
  const search = document.querySelector("#webcam-search");
  const select = document.querySelector("#webcam-country");
  const sort = document.querySelector("#webcam-sort");
  const list = document.querySelector("#webcam-list");
  const status = document.querySelector("#webcam-results");
  const chart = document.querySelector("#webcam-statistics");
  const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(language);
  const grouped = new Map();

  for (const offer of offers) {
    const code = offer.country;
    const country = grouped.get(code) ?? {
      label: names.of(code), code, count: 0,
      href: "?land=" + encodeURIComponent(code) + "#webcam-directory-title", offers: [],
    };
    country.offers.push({ name: offer.name[locale], region: offer.region[locale], town: offer.town, url: offer.url });
    country.count++;
    grouped.set(code, country);
  }
  const countries = [...grouped.values()].sort((a, b) => collator.compare(a.label, b.label));
  for (const country of countries) select.add(new Option(country.label, country.code));
  const requestedCountry = new URLSearchParams(location.search).get("land");
  if (grouped.has(requestedCountry)) select.value = requestedCountry;

  function groupByLabel(entries, key) {
    const groups = new Map();
    for (const entry of entries) {
      if (!groups.has(entry[key])) groups.set(entry[key], []);
      groups.get(entry[key]).push(entry);
    }
    return [...groups].sort(([a], [b]) => collator.compare(a, b));
  }

  function renderChart() {
    const selected = grouped.get(select.value);
    const rows = selected
      ? groupByLabel(selected.offers, "region").map(([label, entries]) => ({label, count: entries.length}))
      : countries;
    document.querySelector("#webcam-total").textContent = number.format(rows.reduce((sum, row) => sum + row.count, 0));
    chart.querySelector("h2").textContent = selected ? selected.label : (english ? "Offers by country" : "Angebote nach Land");
    renderStatisticsCharts(chart, rows, selected
      ? (english ? "Offers by region" : "Angebote nach Region")
      : (english ? "Share of webcam offers" : "Anteile der Webcam-Angebote"));
  }

  function render() {
    list.replaceChildren();
    document.querySelector("#webcam-country-detail").hidden = !select.value;
    if (!select.value) return;
    const query = normalize(search.value.trim());
    let count = 0;
    for (const country of countries) {
      if (select.value && select.value !== country.code) continue;
      const matches = country.offers
        .filter(offer => normalize([offer.name, offer.region, offer.town, country.label].join(" ")).includes(query))
        .sort((a, b) => collator.compare(a.name, b.name) * (sort.value === "desc" ? -1 : 1));
      if (!matches.length) continue;
      count += matches.length;
      const group = document.createElement("section");
      group.id = "webcam-" + country.code;
      const heading = document.createElement("h3");
      heading.textContent = country.label + " · " + number.format(matches.length);
      group.append(heading);
      for (const [region, regionalOffers] of groupByLabel(matches, "region")) {
        const regionGroup = document.createElement("section");
        regionGroup.className = "webcam-region";
        const regionHeading = document.createElement("h4");
        regionHeading.textContent = region + " · " + number.format(regionalOffers.length);
        regionGroup.append(regionHeading);
        for (const [town, townOffers] of groupByLabel(regionalOffers, "town")) {
          const townGroup = document.createElement("div");
          townGroup.className = "webcam-town";
          const townHeading = document.createElement("h5");
          townHeading.textContent = town;
          const entries = document.createElement("ul");
          for (const offer of townOffers) {
            const item = document.createElement("li");
            const name = document.createElement("strong");
            name.textContent = offer.name;
            const link = document.createElement("a");
            link.href = offer.url;
            link.textContent = english ? "View webcams" : "Webcams ansehen";
            link.setAttribute("aria-label", link.textContent + " · " + offer.name);
            item.append(name, link);
            entries.append(item);
          }
          townGroup.append(townHeading, entries);
          regionGroup.append(townGroup);
        }
        group.append(regionGroup);
      }
      list.append(group);
    }
    status.textContent = english ? `${number.format(count)} results` : `${number.format(count)} Treffer`;
  }

  search.addEventListener("input", render);
  select.addEventListener("change", () => {
    const url = new URL(location.href);
    if (select.value) url.searchParams.set("land", select.value);
    else url.searchParams.delete("land");
    history.replaceState(history.state, "", url);
    renderChart();
    render();
  });
  sort.addEventListener("change", render);
  renderChart();
  render();
}

loadWebcamStatistics().catch(console.error);
