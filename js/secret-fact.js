const secretButton = document.querySelector(".secret-fact-button");
const secretText = document.querySelector("#secret-fact-text");
const secretStatus = document.querySelector(".secret-fact-status");
const secretCube = document.querySelector(".secret-cube");
const confettiLayer = document.querySelector(".secret-confetti");
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

let hideTimer = 0;

function animateCube() {
  if (reducedMotionPreference.matches) {
    return;
  }

  secretCube.classList.remove("is-jumping");
  secretCube.getBoundingClientRect();
  secretCube.classList.add("is-jumping");
}

function createConfetti() {
  confettiLayer.replaceChildren();

  if (reducedMotionPreference.matches) {
    return;
  }

  const colors = ["var(--color-primary)", "var(--color-primary-hover)", "var(--color-soft-accent)"];

  for (let index = 0; index < 12; index += 1) {
    const piece = document.createElement("span");
    const angle = (Math.PI * 2 * index) / 12;
    const distance = 42 + Math.random() * 28;

    piece.className = "secret-confetti-piece";
    piece.setAttribute("aria-hidden", "true");
    piece.style.setProperty("--confetti-x", `${Math.cos(angle) * distance}px`);
    piece.style.setProperty("--confetti-y", `${Math.sin(angle) * distance}px`);
    piece.style.backgroundColor = colors[index % colors.length];
    piece.addEventListener("animationend", () => piece.remove(), { once: true });
    confettiLayer.append(piece);
  }
}

function toggleSecretFact() {
  const reveal = secretButton.getAttribute("aria-expanded") !== "true";

  window.clearTimeout(hideTimer);
  secretButton.setAttribute("aria-expanded", String(reveal));
  secretButton.setAttribute(
    "aria-label",
    reveal ? "Hide the fun fact about me" : "Reveal a fun fact about me"
  );
  secretStatus.textContent = reveal ? "A fun fact is now revealed." : "The fun fact is hidden.";
  animateCube();

  if (reveal) {
    secretText.hidden = false;
    window.requestAnimationFrame(() => {
      if (secretButton.getAttribute("aria-expanded") === "true") {
        secretText.classList.add("is-visible");
      }
    });
    createConfetti();
    return;
  }

  secretText.classList.remove("is-visible");
  hideTimer = window.setTimeout(() => {
    if (secretButton.getAttribute("aria-expanded") === "false") {
      secretText.hidden = true;
    }
  }, reducedMotionPreference.matches ? 160 : 320);
}

secretButton.addEventListener("click", toggleSecretFact);
secretCube.addEventListener("animationend", (event) => {
  if (event.animationName === "secret-cube-jump") {
    secretCube.classList.remove("is-jumping");
  }
});
