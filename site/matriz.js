/* Liga cada ponto da matriz ao item da legenda com o mesmo número. */
document.querySelectorAll("[data-matriz]").forEach((m) => {
  const on = (n) => {
    m.classList.toggle("has-on", Boolean(n));
    m.querySelectorAll("[data-n]").forEach((el) => el.classList.toggle("is-on", el.dataset.n === n));
  };
  const pick = (e) => on(e.target.closest("[data-n]")?.dataset.n || null);
  m.addEventListener("pointerover", pick);
  m.addEventListener("focusin", pick);
  m.addEventListener("pointerleave", () => on(null));
  m.addEventListener("focusout", () => on(null));
});
