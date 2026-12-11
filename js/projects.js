const projectDialog = document.querySelector(".project-dialog");
const projectTriggers = Array.from(document.querySelectorAll("[data-project-trigger]"));
const dialogTitle = document.querySelector("#project-dialog-title");
const dialogDetails = document.querySelector("#project-dialog-details");
const dialogRole = document.querySelector(".project-role p");
const watchLink = document.querySelector(".watch-on-youtube");
const closeButton = document.querySelector(".project-dialog-close");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let activeTrigger = null;
let closeTimer = 0;

function openProject(trigger) {
  activeTrigger = trigger;
  dialogTitle.textContent = trigger.dataset.title;
  dialogDetails.textContent = trigger.dataset.details;
  dialogRole.textContent = trigger.dataset.role;
  watchLink.href = trigger.dataset.video;
  projectDialog.classList.remove("is-closing");

  if (!projectDialog.open) {
    projectDialog.showModal();
  }
}

function finishClosing() {
  closeTimer = 0;
  if (projectDialog.open) {
    projectDialog.close();
  }
  projectDialog.classList.remove("is-closing");
}

function closeProject() {
  if (!projectDialog.open || projectDialog.classList.contains("is-closing")) {
    return;
  }

  if (reducedMotion.matches) {
    finishClosing();
    return;
  }

  projectDialog.classList.add("is-closing");
  closeTimer = window.setTimeout(finishClosing, 300);
}

projectTriggers.forEach((trigger) => {
  trigger.addEventListener("click", () => openProject(trigger));
});

closeButton.addEventListener("click", closeProject);

projectDialog.addEventListener("click", (event) => {
  if (event.target === projectDialog) {
    closeProject();
  }
});

projectDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeProject();
});

projectDialog.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    closeProject();
    return;
  }

  if (event.key !== "Tab") {
    return;
  }

  const focusableElements = Array.from(
    projectDialog.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')
  ).filter((element) => !element.hidden);
  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  if (!firstElement || !lastElement) {
    return;
  }

  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
  } else if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  } else if (!projectDialog.contains(document.activeElement)) {
    event.preventDefault();
    firstElement.focus();
  }
});

projectDialog.addEventListener("close", () => {
  window.clearTimeout(closeTimer);
  closeTimer = 0;
  projectDialog.classList.remove("is-closing");

  const triggerToRestore = activeTrigger;
  activeTrigger = null;
  triggerToRestore?.focus({ preventScroll: true });
});

if (!reducedMotion.matches && "IntersectionObserver" in window) {
  const revealTargets = Array.from(document.querySelectorAll("[data-project-reveal]"));
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.remove("is-pending");
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealTargets.forEach((target) => {
    target.classList.add("is-pending");
    revealObserver.observe(target);
  });
}
