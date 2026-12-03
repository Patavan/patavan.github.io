for (const year of document.querySelectorAll("[data-copyright-year]")) {
  year.textContent = new Date().getFullYear();
}
