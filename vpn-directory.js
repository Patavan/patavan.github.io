const form = document.querySelector(".vpn-filters");
const empty = document.querySelector(".vpn-empty");
const countries = [...document.querySelectorAll(".channel-country")];
const vpnParams = new URLSearchParams(location.search);
const requestedCountry = countries.find(country => country.dataset.vpnCountry === vpnParams.get("land"));
const normalize = (text) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

function filterPlans() {
  const query = normalize(form.elements.query.value);
  const cost = form.elements.cost.value;
  let total = 0;
  for (const country of countries) {
    if (requestedCountry && country !== requestedCountry) {
      country.hidden = true;
      continue;
    }
    let count = 0;
    for (const group of country.querySelectorAll("[data-cost]")) {
      const cards = [...group.querySelectorAll("li")];
      let shown = 0;
      for (const card of cards) {
        const match = (!cost || cost === group.dataset.cost)
          && normalize(card.querySelector("strong").textContent).includes(query);
        card.hidden = !match;
        if (match) shown++;
      }
      group.hidden = !shown && (cards.length > 0 || Boolean(query) || (cost && cost !== group.dataset.cost));
      count += shown;
    }
    country.querySelector(".vpn-count span").textContent = count;
    country.hidden = count === 0;
    if (count && (query || cost)) country.open = true;
    total += count;
  }
  const formatted = new Intl.NumberFormat(document.documentElement.lang).format(total);
  document.querySelector(".vpn-results").textContent =
    formatted + (document.documentElement.lang.startsWith("en") ? " plans" : " Tarife");
  empty.hidden = total !== 0;
}

form.hidden = false;
form.addEventListener("input", filterPlans);
form.addEventListener("change", filterPlans);
form.addEventListener("submit", (event) => event.preventDefault());
filterPlans();

const requestedPlan = vpnParams.get("tarif");
if (requestedCountry) {
  document.querySelector("[data-vpn-all]")?.removeAttribute("hidden");
  requestedCountry.open = true;
  const targetPlan = requestedPlan && [...requestedCountry.querySelectorAll(".vpn-plan")].find(plan =>
    plan.querySelector("summary strong").textContent.trim() === requestedPlan);
  if (targetPlan) targetPlan.open = true;
  (targetPlan || requestedCountry).scrollIntoView();
}
