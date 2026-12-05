for (const year of document.querySelectorAll("[data-copyright-year]")) {
  year.textContent = new Date().getFullYear();
}

const selectedLocale = new URLSearchParams(location.search).get("lang");
const supportedLocales = new Set(["zh-CN", "ru", "ar", "he", "it", "es", "pt", "fr", "el", "ja", "nl", "no"]);

async function applyLocale(locale) {
  const languageCode = locale === "zh-CN" ? locale : locale.split("-")[0];
  const ideaLabels = {"ar": ["أرسل فكرة", "عبر البريد الإلكتروني"], "he": ["שליחת רעיון", "בדוא״ל"], "ru": ["Предложить идею", "По электронной почте"], "zh-CN": ["提交创意", "通过电子邮件"], "es": ["Enviar una idea", "Por correo electrónico"], "it": ["Invia un’idea", "Via email"], "pt": ["Enviar uma ideia", "Por e-mail"], "fr": ["Proposer une idée", "Par e-mail"], "el": ["Υποβολή ιδέας", "Μέσω email"], "ja": ["アイデアを送る", "メールで送信"], "nl": ["Dien een idee in", "Per e-mail"], "no": ["Send inn en idé", "På e-post"]};
  const idea = ideaLabels[languageCode];
  if (idea) {
    const action = document.querySelector(".site-ideas");
    if (action) {
      action.querySelector("strong").textContent = idea[0];
    }
  }
  const isEnglishHistory = languageCode === "en" && location.pathname === "/versionen.en.html";
  let dictionary = {};
  if (supportedLocales.has(languageCode) || isEnglishHistory) {
    const request = await fetch(`/locale-${languageCode}.json?v=language-text-review`);
    if (!request.ok) throw new Error("Language unavailable");
    dictionary = await request.json();
    if (location.pathname === "/video-im-fahrzeug.en.html" ||
        document.querySelector('main a[href="/video-im-fahrzeug.en.html"]')) {
      try {
        const response = await fetch("/video-im-fahrzeug-locales.json");
        if (response.ok) {
          const { keys, locales } = await response.json();
          const translations = locales[languageCode];
          if (translations?.length === keys.length) {
            keys.forEach((key, index) => { dictionary[key] = translations[index]; });
          }
        }
      } catch {
        // Retain the general site translations and the English page as a fallback.
      }
    }
  }
  document.documentElement.lang = locale;
  if (locale === "ar" || locale === "he") document.documentElement.dir = "rtl";

  const translateNode = (node) => {
    const original = node.nodeValue.trim();
    const translated = dictionary[original];
    if (typeof translated === "string" && translated) node.nodeValue = node.nodeValue.replace(original, () => translated);
  };

  function translate(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement.closest('.app-name, #jump-program option:not([value=""]), script, style, code, .channel-status li strong')
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    let textNode;
    while ((textNode = walker.nextNode())) translateNode(textNode);
    for (const element of [root, ...root.querySelectorAll("[alt], [aria-label], [placeholder], [title], optgroup[label]")]) {
      for (const attribute of ["alt", "aria-label", "placeholder", "title", "label"]) {
        const value = element.getAttribute(attribute);
        if (value && dictionary[value]) element.setAttribute(attribute, dictionary[value]);
      }
    }
  }

  for (const section of document.querySelectorAll("title, .site-header, main, .page-nav, .site-feedback, .site-ideas, .language-group > p")) translate(section);
  if (Object.keys(dictionary).length) {
    for (const history of document.querySelectorAll(".dev-history[lang=de]")) history.lang = locale;
  }
  document.addEventListener("mo-app-catalog-rendered", () => {
    translate(document.getElementById("jump-program"));
    translate(document.getElementById("catalog-status"));
    translate(document.getElementById("apple-apps"));
    translate(document.getElementById("android-apps"));
  });

  for (const link of document.querySelectorAll('a[href]')) {
    if (link.closest(".site-language")) continue;
    const url = new URL(link.href);
    const targetMatches = locale === "de-BE"
      ? url.pathname === "/" || (url.pathname.endsWith(".html") && !url.pathname.endsWith(".en.html"))
      : url.pathname.endsWith(".en.html");
    if (url.origin === location.origin && targetMatches) {
      url.searchParams.set("lang", locale);
      link.href = url.href;
    }
  }
  const language = document.querySelector(`.language-options a[lang="${locale}"]`);
  const summary = document.querySelector(".site-language summary");
  if (language && summary) summary.textContent = language.textContent;
}

if ((!selectedLocale && location.pathname === "/versionen.en.html") || supportedLocales.has(selectedLocale) || ["en-US", "de-BE", "nl-BE", "fr-BE"].includes(selectedLocale)) {
  applyLocale(selectedLocale || "en").catch(console.error);
}

document.addEventListener("DOMContentLoaded", () => {
  const pageLocale = selectedLocale || document.documentElement.lang;
  const languageCode = pageLocale.toLowerCase().split("-")[0];
  const labels = {
    de: ["Zurück", "Zur Startseite"], en: ["Back", "Home"],
    fr: ["Retour", "Accueil"], it: ["Indietro", "Home"], es: ["Volver", "Inicio"],
    pt: ["Voltar", "Início"], nl: ["Terug", "Startpagina"], no: ["Tilbake", "Forside"],
    el: ["Πίσω", "Αρχική"], ru: ["Назад", "Главная"], ar: ["رجوع", "الرئيسية"],
    he: ["חזרה", "דף הבית"], ja: ["戻る", "ホーム"], zh: ["返回", "首页"],
  };
  const [backLabel, homeLabel] = labels[languageCode] || labels.en;
  const englishPage = location.pathname.endsWith(".en.html");
  const homeUrl = new URL(englishPage ? "/index.en.html" : "/", location.origin);
  if (selectedLocale) homeUrl.searchParams.set("lang", selectedLocale);
  const navigations = [...document.querySelectorAll("nav.page-nav")];
  const mainContent = document.querySelector("main");
  if (!navigations.length && mainContent) {
    const nav = document.createElement("nav");
    nav.className = "page-nav";
    nav.setAttribute("aria-label", `${backLabel} / ${homeLabel}`);
    mainContent.before(nav);
    navigations.push(nav);
  }

  for (const nav of navigations) {
    const previousBack = nav.querySelector("[data-stats-back], [data-media-back]");
    const back = document.createElement("a");
    back.href = previousBack?.href || homeUrl.href;
    back.textContent = `← ${backLabel}`;
    back.dataset.siteBack = "";
    back.addEventListener("click", event => {
      if (history.length < 2 || !document.referrer ||
          event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.back();
    });

    const home = document.createElement("a");
    home.href = homeUrl.href;
    home.textContent = homeLabel;
    home.dataset.siteHome = "";
    home.addEventListener("click", event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const isHome = /^\/(?:index(?:\.en)?\.html)?$/.test(location.pathname);
      if (isHome && new URL(home.href).search === location.search) {
        event.preventDefault();
        if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
        window.scrollTo(0, 0);
      }
    });

    for (const link of [...nav.children]) {
      if (link === previousBack || link.matches("a[data-media-home], a[data-site-home], a[data-site-back]") ||
          (link.matches("a[href]") && /^\/(?:index(?:\.en)?\.html)?$/.test(new URL(link.href).pathname))) {
        link.remove();
      }
    }
    nav.prepend(back, document.createTextNode(" "), home);
  }
});
