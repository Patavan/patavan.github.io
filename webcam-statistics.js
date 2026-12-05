"use strict";

async function loadWebcamStatistics() {
  const language = document.documentElement.lang;
  const english = language.startsWith("en");
  const source = english ? "/webcams.en.html" : "/webcams.html";
  const response = await fetch(source, { cache: "no-cache" });
  if (!response.ok) return;
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  const names = new Intl.DisplayNames(language, { type: "region" });
  const number = new Intl.NumberFormat(language);
  const collator = new Intl.Collator(language);
  const search = document.querySelector("#webcam-search");
  const select = document.querySelector("#webcam-country");
  const sort = document.querySelector("#webcam-sort");
  const list = document.querySelector("#webcam-list");
  const status = document.querySelector("#webcam-results");
  const grouped = new Map();

  for (const offer of page.querySelectorAll("[data-webcam-country]")) {
    const code = offer.dataset.webcamCountry;
    const link = offer.querySelector("a[href][data-location]");
    if (!link) continue;
    const country = grouped.get(code) ?? { label: names.of(code), code, count: 0, href: "#webcam-" + code, offers: [] };
    const name = link.firstChild.textContent.trim();
    country.offers.push({ name, location: link.dataset.location, url: link.getAttribute("href") });
    country.count++;
    grouped.set(code, country);
  }
  const countries = [...grouped.values()].sort((a, b) => collator.compare(a.label, b.label));
  document.querySelector("#webcam-total").textContent = number.format(countries.reduce((sum, row) => sum + row.count, 0));
  renderStatisticsCharts(document.querySelector("#webcam-statistics"), countries,
    english ? "Share of webcam offers" : "Anteile der Webcam-Angebote");
  for (const country of countries) select.add(new Option(country.label, country.code));

  const requestedCountry = new URLSearchParams(location.search).get("land");
  if (grouped.has(requestedCountry)) select.value = requestedCountry;

  function render() {
    list.replaceChildren();
    const query = search.value.trim().toLocaleLowerCase(language);
    let count = 0;
    for (const country of countries) {
      if (select.value && select.value !== country.code) continue;
      const offers = country.offers
        .filter(offer => [offer.name, offer.location, country.label].join(" ").toLocaleLowerCase(language).includes(query))
        .sort((a, b) => collator.compare(a.name, b.name) * (sort.value === "desc" ? -1 : 1));
      if (!offers.length) continue;
      count += offers.length;
      const group = document.createElement("section");
      group.id = "webcam-" + country.code;
      const heading = document.createElement("h3");
      heading.textContent = country.label + " · " + number.format(offers.length);
      const entries = document.createElement("ul");
      for (const offer of offers) {
        const item = document.createElement("li");
        const name = document.createElement("strong");
        name.textContent = offer.name;
        const region = document.createElement("span");
        region.textContent = offer.location;
        const link = document.createElement("a");
        link.href = offer.url;
        link.textContent = english ? "View webcams" : "Webcams ansehen";
        link.setAttribute("aria-label", link.textContent + " · " + offer.name);
        item.append(name, region, link);
        entries.append(item);
      }
      group.append(heading, entries);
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
    render();
  });
  sort.addEventListener("change", render);
  render();
}

loadWebcamStatistics().catch(console.error);
