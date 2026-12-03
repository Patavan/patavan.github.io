for (const year of document.querySelectorAll("[data-copyright-year]")) {
  year.textContent = new Date().getFullYear();
}

const languageMenu = document.querySelector(".language-options");
if (languageMenu && location.hostname === "patavan.github.io") {
  const germanPage = languageMenu.querySelector('a[lang="de"]');
  const englishPage = languageMenu.querySelector('a[lang="en"]');
  const isEnglish = document.documentElement.lang === "en";
  const automaticLanguages = [
    ["it", "🇮🇹 Italiano"],
    ["es", "🇪🇸 Español"],
    ["pt", "🇵🇹 Português"],
    ["fr", "🇫🇷 Français"],
    ["el", "🇬🇷 Ελληνικά"],
    ["ar", "العربية"],
    ["zh-CN", "🇨🇳 简体中文"],
    ["ja", "🇯🇵 日本語"],
    ["ru", "🇷🇺 Русский"],
    ["nl", "🇳🇱 Nederlands"],
    ["no", "🇳🇴 Norsk"],
    ["nl", "🇧🇪 Nederlands (België)"],
    ["fr", "🇧🇪 Français (Belgique)"]
  ];

  const usEnglish = document.createElement("a");
  usEnglish.href = englishPage.href;
  usEnglish.lang = "en-US";
  usEnglish.textContent = "🇺🇸 English (US)";
  languageMenu.append(usEnglish);

  const label = document.createElement("p");
  label.className = "language-note";
  label.textContent = isEnglish ? "Automatic translation by Google" : "Automatische Übersetzung durch Google";
  languageMenu.append(label);

  for (const [language, name] of automaticLanguages) {
    const link = document.createElement("a");
    const translation = new URL("https://translate.google.com/translate");
    translation.search = new URLSearchParams({ sl: "de", tl: language, u: germanPage.href });
    link.href = translation.href;
    link.lang = language;
    link.textContent = name;
    languageMenu.append(link);
  }

  const germanBelgium = document.createElement("a");
  germanBelgium.href = germanPage.href;
  germanBelgium.lang = "de-BE";
  germanBelgium.textContent = "🇧🇪 Deutsch (Belgien)";
  languageMenu.append(germanBelgium);
}
