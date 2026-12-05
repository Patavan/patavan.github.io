"use strict";

(async () => {
  const count = document.querySelector("[data-publishing-count]");
  const list = document.querySelector("[data-publishing-list]");
  if (!count && !list) return;
  const status = document.querySelector("[data-publishing-status]");
  const language = document.documentElement.lang;
  const english = language.startsWith("en");

  try {
    const response = await fetch("/publikationskanaele.json", {cache: "no-cache"});
    if (!response.ok) throw new Error("Publishing channels unavailable");
    const channels = await response.json();
    if (count) count.textContent = new Intl.NumberFormat(language).format(channels.length);
    if (!list) return;

    const fragment = document.createDocumentFragment();
    for (const channel of channels) {
      const row = document.createElement("li");
      const link = document.createElement("a");
      const text = document.createElement("span");
      const name = document.createElement("strong");
      const description = document.createElement("small");
      const arrow = document.createElement("span");
      const url = new URL(english && channel.urlEn ? channel.urlEn : channel.url, location.origin);
      const locale = new URLSearchParams(location.search).get("lang");
      if (locale && url.origin === location.origin) url.searchParams.set("lang", locale);
      link.href = url.href;
      name.textContent = channel.name;
      description.textContent = english ? channel.description.en : channel.description.de;
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = url.origin === location.origin ? "→" : "↗";
      text.append(name, description);
      link.append(text, arrow);
      row.append(link);
      fragment.append(row);
    }
    list.replaceChildren(fragment);
    status.hidden = true;
  } catch (error) {
    if (status) status.textContent = english ? "Publishing channels could not be loaded." : "Die Veröffentlichungskanäle konnten nicht geladen werden.";
    console.error(error);
  }
})();
