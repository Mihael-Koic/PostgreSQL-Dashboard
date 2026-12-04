"use strict";

const languageButtons = document.querySelectorAll("[data-lang-toggle]");
const mobileMenu = document.querySelector(".mobile-menu");
const preferredLanguage = navigator.language.toLowerCase().startsWith("hr")
  ? "hr"
  : "en";
let currentLanguage = preferredLanguage;

function setLanguage(language) {
  currentLanguage = language;
  document.documentElement.lang = language;

  document.querySelectorAll("[data-en][data-hr]").forEach((element) => {
    element.textContent = element.getAttribute(`data-${language}`);
  });

  document.querySelectorAll("[data-alt-en][data-alt-hr]").forEach((image) => {
    image.alt = image.getAttribute(`data-alt-${language}`);
  });

  document.querySelectorAll("[data-aria-en][data-aria-hr]").forEach((element) => {
    element.setAttribute(
      "aria-label",
      element.getAttribute(`data-aria-${language}`),
    );
  });

  document.querySelectorAll("[data-label-en][data-label-hr]").forEach((element) => {
    element.setAttribute(
      "aria-label",
      element.getAttribute(`data-label-${language}`),
    );
  });

  document.querySelectorAll("[data-content-en][data-content-hr]").forEach((element) => {
    element.setAttribute(
      "content",
      element.getAttribute(`data-content-${language}`),
    );
  });

  languageButtons.forEach((button) => {
    const nextLanguage = language === "hr" ? "en" : "hr";
    button.textContent = nextLanguage.toUpperCase();
    button.setAttribute(
      "aria-label",
      language === "hr" ? "Prebaci na engleski" : "Switch to Croatian",
    );
  });

  document.title = document.querySelector("title").textContent;
}

languageButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setLanguage(currentLanguage === "hr" ? "en" : "hr");
  });
});

mobileMenu?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileMenu.open = false;
  });
});

setLanguage(currentLanguage);
