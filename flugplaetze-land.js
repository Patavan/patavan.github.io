"use strict";

async function loadFlightCountry() {
  const code = new URLSearchParams(location.search).get("land");
  if (!code || !/^[A-Z]{2}$/.test(code)) return;

  const english = document.documentElement.lang.startsWith("en");
  const url = english ? "/statistik-flugplaetze.en.html" : "/statistik-flugplaetze.html";
  const response = await fetch(url);
  if (!response.ok) return;
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  const row = page.querySelector(`tr[data-flight-country="${code}"]`);
  if (!row) return;

  const country = row.cells[0].textContent;
  document.querySelector("#country-heading").textContent += ` · ${country}`;
  document.title = `${country} · ${document.title}`;
  const form = document.querySelector("#country-search");
  form.elements.namedItem("filter[Land]").value = code;

  const providerLink = document.querySelector("#country-dhv");
  const target = new URL(form.action);
  target.searchParams.set("filter[Land]", code);
  providerLink.href = target.href;

  const totals = document.querySelector("#country-totals");
  totals.querySelectorAll("dd").forEach((value, index) => {
    value.textContent = row.cells[index + 1].textContent;
  });
  for (const element of [totals, form, providerLink]) element.hidden = false;

  setupFlightPlaces(code, target, english);

  for (const link of document.querySelectorAll(".language-options a[href]")) {
    const translation = new URL(link.href);
    translation.searchParams.set("land", code);
    link.href = translation.href;
  }
}

loadFlightCountry().catch(console.error);

function setupFlightPlaces(country, target, english) {
  const section = document.querySelector("#flight-places");
  const file = document.querySelector("#flight-file");
  const search = document.querySelector("#flight-place-search");
  const type = document.querySelector("#flight-place-type");
  const status = document.querySelector("#flight-place-status");
  const list = document.querySelector("#flight-place-list");
  const more = document.querySelector("#flight-place-more");
  const language = document.documentElement.lang;
  const number = new Intl.NumberFormat(language);
  const collator = new Intl.Collator(language);
  const typeLabels = english
    ? { 1: "Take-off site", 2: "Landing site", 3: "DHV type 3" }
    : { 1: "Startplatz", 2: "Landeplatz", 3: "DHV-Typ 3" };
  let places = [];
  let limit = 50;

  function render() {
    const query = search.value.trim().toLocaleLowerCase(language);
    const matches = places.filter(place =>
      (!type.value || place.type === type.value) && place.search.includes(query));
    status.textContent = english ? `${number.format(matches.length)} results` : `${number.format(matches.length)} Treffer`;
    list.replaceChildren();
    for (const place of matches.slice(0, limit)) {
      const row = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = place.name + " · " + (typeLabels[place.type] ?? place.type);
      const info = document.createElement("p");
      info.textContent = [...new Set([place.site, place.town, place.region].filter(Boolean))].join(" · ");
      const link = document.createElement("a");
      const url = new URL(target);
      url.searchParams.set("filter[Name]", place.site || place.name);
      link.href = url.href;
      link.textContent = english ? "Find this flying site on DHV" : "Fluggelände beim DHV suchen";
      row.append(summary, info, link);
      list.append(row);
    }
    more.hidden = limit >= matches.length;
  }

  file.addEventListener("change", async () => {
    const selected = file.files[0];
    places = [];
    search.disabled = type.disabled = true;
    if (!selected) {
      render();
      return;
    }
    try {
      const xml = new DOMParser().parseFromString(await selected.text(), "application/xml");
      if (xml.querySelector("parsererror") || xml.documentElement.localName !== "DhvXml") {
        throw new Error("Invalid DHV XML");
      }
      const unique = new Map();
      for (const location of xml.querySelectorAll("FlyingSite > Location")) {
        const value = tag => location.querySelector(tag)?.textContent.trim() ?? "";
        if (value("LocationCountry") !== country) continue;
        const id = value("LocationID");
        const placeType = value("LocationType");
        const key = placeType + ":" + id;
        if (!id || unique.has(key)) continue;
        const name = value("LocationName");
        const site = location.parentElement.querySelector("SiteName")?.textContent.trim() ?? "";
        const town = value("Municipality");
        const region = value("Region");
        unique.set(key, {
          name, site, town, region, type: placeType,
          search: [name, site, town, region].join(" ").toLocaleLowerCase(language),
        });
      }
      places = [...unique.values()].sort((a, b) => collator.compare(a.name, b.name));
      search.disabled = type.disabled = false;
      limit = 50;
      render();
    } catch (error) {
      render();
      status.textContent = english ? "Select a valid DHV XML export." : "Bitte eine gültige DHV-XML-Datei auswählen.";
    }
  });
  const reset = () => { limit = 50; render(); };
  search.addEventListener("input", reset);
  type.addEventListener("change", reset);
  more.addEventListener("click", () => { limit += 50; render(); });
  section.hidden = false;
}
