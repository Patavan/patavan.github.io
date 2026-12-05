"use strict";

const englishMediaNav = document.documentElement.lang === "en";
const mediaHome = englishMediaNav ? "/index.en.html" : "/";
const mediaStats = englishMediaNav ? "/statistik.en.html" : "/statistik.html";
const cameFromStats = new URLSearchParams(location.search).get("von") === "statistik";
const mediaReferrer = document.referrer ? new URL(document.referrer) : null;
const mediaInternalReferrer = mediaReferrer?.origin === location.origin;
const expectedReferrer = cameFromStats
  ? /^\/statistik(?:\.en)?\.html$/
  : /^(?:\/|\/index(?:\.en)?\.html)$/;
const canReturnInHistory = mediaInternalReferrer &&
  expectedReferrer.test(mediaReferrer.pathname) && history.length > 1;

for (const back of document.querySelectorAll("[data-media-back]")) {
  back.href = cameFromStats ? `${mediaStats}#media-statistics` : `${mediaHome}#medienverzeichnis`;
  back.addEventListener("click", event => {
    if (!canReturnInHistory || event.button || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || event.defaultPrevented) return;
    event.preventDefault();
    history.back();
  });
}

for (const home of document.querySelectorAll("[data-media-home]")) {
  home.hidden = !cameFromStats;
}
