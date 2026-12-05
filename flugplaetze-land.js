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

  for (const link of document.querySelectorAll(".language-options a[href]")) {
    const translation = new URL(link.href);
    translation.searchParams.set("land", code);
    link.href = translation.href;
  }
}

loadFlightCountry().catch(console.error);
