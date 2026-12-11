const statCards = [...document.querySelectorAll(".stat-card")];
const scoreLinks = [...document.querySelectorAll("[data-score-link]")];
const lightbox = document.querySelector(".achievement-lightbox");
const lightboxImage = lightbox?.querySelector(".lightbox-image");
const lightboxYear = lightbox?.querySelector(".lightbox-year");
const lightboxTitle = lightbox?.querySelector("#lightbox-title");
const lightboxDescription = lightbox?.querySelector("#lightbox-description");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function closeStatCard(card) {
  const toggle = card.querySelector(".stat-card-toggle");
  const details = card.querySelector(".stat-details");

  card.classList.remove("is-open", "score-highlight");
  toggle.setAttribute("aria-expanded", "false");
  details.setAttribute("aria-hidden", "true");
  details.inert = true;
}

function openStatCard(card, highlight = false) {
  statCards.forEach((otherCard) => {
    if (otherCard !== card) {
      closeStatCard(otherCard);
    }
  });

  const toggle = card.querySelector(".stat-card-toggle");
  const details = card.querySelector(".stat-details");
  card.classList.add("is-open");
  toggle.setAttribute("aria-expanded", "true");
  details.setAttribute("aria-hidden", "false");
  details.inert = false;
  updateScoreBars(card);

  if (highlight) {
    card.classList.remove("score-highlight");
    void card.offsetWidth;
    card.classList.add("score-highlight");
  }
}

function updateScoreBars(card) {
  const bars = [...card.querySelectorAll("[data-bar-value]")];
  const values = bars.map((bar) => Number(bar.dataset.barValue));
  const largestValue = Math.max(...values);

  if (!Number.isFinite(largestValue) || largestValue <= 0) {
    return;
  }

  bars.forEach((bar, index) => {
    const value = values[index];
    if (Number.isFinite(value) && value >= 0) {
      bar.style.setProperty("--bar-ratio", String(value / largestValue));
    }
  });
}

statCards.forEach((card) => {
  const toggle = card.querySelector(".stat-card-toggle");
  toggle.addEventListener("click", () => {
    if (toggle.getAttribute("aria-expanded") === "true") {
      closeStatCard(card);
    } else {
      openStatCard(card);
    }
  });

  card.addEventListener("click", (event) => {
    if (event.target.closest(".stat-card-toggle")) {
      return;
    }

    toggle.click();
  });
});

scoreLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    const card = document.getElementById(`stat-${link.dataset.scoreLink}`);
    if (!card) {
      return;
    }

    event.preventDefault();
    openStatCard(card, true);
    card.querySelector(".stat-card-toggle").focus({ preventScroll: true });
    card.scrollIntoView({
      behavior: reducedMotion.matches ? "auto" : "smooth",
      block: "center",
    });
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") {
    return;
  }

  if (lightbox?.open) {
    event.preventDefault();
    lightbox.close();
    return;
  }

  const openCard = statCards.find((card) => card.classList.contains("is-open"));
  if (openCard) {
    closeStatCard(openCard);
    openCard.querySelector(".stat-card-toggle").focus();
  }
});

if (lightbox && lightboxImage && lightboxYear && lightboxTitle && lightboxDescription) {
  document.querySelectorAll("[data-lightbox-trigger]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      lightboxImage.src = trigger.dataset.image;
      lightboxImage.alt = trigger.dataset.alt;
      lightboxYear.textContent = trigger.dataset.year;
      lightboxTitle.textContent = trigger.dataset.title;
      lightboxDescription.textContent = trigger.dataset.description;
      lightbox.showModal();
    });
  });

  lightbox.querySelector(".lightbox-close").addEventListener("click", () => {
    lightbox.close();
  });

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) {
      lightbox.close();
    }
  });
}
