"use strict";

const flightTableBody = document.querySelector("#flight-country-table tbody");
const flightRows = Array.from(flightTableBody.rows);
const flightSearch = document.querySelector("#flight-country-search");
const flightSort = document.querySelector("#flight-country-sort");
const flightResults = document.querySelector("#flight-country-results");
const flightLanguage = document.documentElement.lang;
const flightCollator = new Intl.Collator(flightLanguage, { sensitivity: "base" });
const flightCountFormat = new Intl.NumberFormat(flightLanguage);

function normalizeFlightText(text) {
  return text.toLocaleLowerCase(flightLanguage).normalize("NFD").replace(/\p{M}/gu, "");
}

function readFlightCount(row, index) {
  return Number(row.cells[index].textContent.replace(/\D/g, ""));
}

function filterFlightCountries() {
  const query = normalizeFlightText(flightSearch.value.trim());
  const shown = flightRows.filter(row =>
    normalizeFlightText(row.cells[0].textContent).includes(query) ||
    row.dataset.flightCountry.toLowerCase().startsWith(query));

  if (flightSort.value !== "default") {
    const [field, direction] = flightSort.value.split("-");
    const sign = direction === "asc" ? 1 : -1;
    shown.sort((a, b) => {
      const byName = flightCollator.compare(a.cells[0].textContent, b.cells[0].textContent);
      if (field === "name") return sign * byName;
      return sign * (readFlightCount(a, field) - readFlightCount(b, field)) || byName;
    });
  }

  flightTableBody.replaceChildren(...shown);
  const count = flightCountFormat.format(shown.length);
  flightResults.textContent = flightLanguage.startsWith("en")
    ? `${count} ${shown.length === 1 ? "country" : "countries"}`
    : `${count} ${shown.length === 1 ? "Land" : "Länder"}`;
}

flightSearch.addEventListener("input", filterFlightCountries);
flightSort.addEventListener("change", filterFlightCountries);
filterFlightCountries();
