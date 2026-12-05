"use strict";

const selectedWeatherSource = new URLSearchParams(location.search).get("anbieter");
for (const link of document.querySelectorAll(".site-language a[lang]")) {
  const target = new URL(link.href);
  target.pathname = target.pathname.replace("statistik-wetter", "wetterquelle");
  if (selectedWeatherSource) target.searchParams.set("anbieter", selectedWeatherSource);
  link.href = target.href;
}
