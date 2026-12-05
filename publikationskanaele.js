"use strict";

(async () => {
  const list = document.querySelector("[data-publishing-list]");
  if (!list) return;
  const tiles = list.hasAttribute("data-publishing-tiles");
  const status = document.querySelector("[data-publishing-status]");
  const language = document.documentElement.lang;
  const english = language.startsWith("en");

  try {
    const response = await fetch("/publikationskanaele.json", {cache: "no-cache"});
    if (!response.ok) throw new Error("Publishing channels unavailable");
    const channels = await response.json();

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
      if (tiles) {
        const emblem = document.createElement("span");
        emblem.className = "app-channel-icon";
        emblem.setAttribute("aria-hidden", "true");
        const fallback = () => {
          emblem.dataset.fallback = "";
          emblem.textContent = channel.monogram || channel.name.match(/\p{L}/gu)?.slice(0, 2).join("").toUpperCase() || "•";
        };
        if (channel.icon) {
          const image = document.createElement("img");
          image.src = channel.icon;
          image.alt = "";
          image.width = 28;
          image.height = 28;
          image.addEventListener("error", fallback, {once: true});
          emblem.append(image);
        } else {
          fallback();
        }
        name.textContent = channel.name;
        link.append(emblem, name);
        row.append(link);
        fragment.append(row);
        continue;
      }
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
    if (status) status.hidden = true;
  } catch (error) {
    if (status) status.textContent = english ? "App showcase sites could not be loaded." : "Die Websites zur App-Vorstellung konnten nicht geladen werden.";
    console.error(error);
  }
})();
