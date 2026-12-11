const revealTargets = [...document.querySelectorAll("[data-reveal]")];
const counterTargets = [...document.querySelectorAll("[data-count]")];

if (
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
  "IntersectionObserver" in window
) {
  revealTargets.forEach((element) => element.classList.add("is-pending"));

  const targets = new Set([...revealTargets, ...counterTargets]);
  const observer = new IntersectionObserver(
    (entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        const { target } = entry;
        if (target.hasAttribute("data-count")) {
          animateCounter(target);
        } else {
          target.classList.remove("is-pending");
          target.classList.add("is-visible");
        }

        currentObserver.unobserve(target);
      });
    },
    { threshold: 0.18 }
  );

  targets.forEach((element) => observer.observe(element));
}

function animateCounter(element) {
  const finalValue = Number(element.dataset.count);
  const decimals = Number(element.dataset.decimals ?? 0);
  if (!Number.isFinite(finalValue) || !Number.isInteger(decimals) || decimals < 0) {
    return;
  }

  const duration = 1100;
  let startTime;
  element.textContent = (0).toFixed(decimals);

  const update = (now) => {
    startTime ??= now;
    const progress = Math.min((now - startTime) / duration, 1);
    const easedProgress = 1 - (1 - progress) ** 3;
    element.textContent = (finalValue * easedProgress).toFixed(decimals);

    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      element.textContent = finalValue.toFixed(decimals);
    }
  };

  requestAnimationFrame(update);
}
