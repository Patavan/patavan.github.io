"use strict";

const filter = document.querySelector(".licence-filter");
const records = [...document.querySelectorAll(".licence-record")];
const search = filter.querySelector("input");
const empty = filter.querySelector("[role=status]");
const searchable = records.map(record => ({
  record,
  text: record.textContent.toLocaleLowerCase().replace(/\s+/g, " "),
}));

const counters = document.querySelectorAll(".licence-totals dd");
counters[0].textContent = records.filter(record => record.dataset.licenceState === "confirmed").length;
counters[1].textContent = records.filter(record => record.dataset.licenceState === "example").length;
filter.hidden = false;
search.addEventListener("input", () => {
  const terms = search.value.toLocaleLowerCase().trim().split(/\s+/);
  for (const {record, text} of searchable) {
    record.hidden = !terms.every(term => text.includes(term));
  }
  empty.hidden = records.some(record => !record.hidden);
});
