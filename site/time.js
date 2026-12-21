/* Carrossel do time: as setas andam uma tela por vez e se apagam nas pontas. ?time=lista volta à lista anterior, para comparar. */
const lista = document.querySelector("[data-team]");
const setas = document.querySelector("[data-team-setas]");
if (lista && setas) {
  if (new URLSearchParams(location.search).get("time") === "lista") {
    lista.classList.remove("team--carrossel");
    setas.hidden = true;
  } else {
    const [ant, prox] = setas.querySelectorAll("button");
    const atualiza = () => {
      ant.disabled = lista.scrollLeft < 4;
      prox.disabled = lista.scrollLeft + lista.clientWidth > lista.scrollWidth - 4;
    };
    setas.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      // anda uma tela inteira: quatro cards no computador, um no celular
      const card = lista.querySelector(".person");
      const passo = card.offsetWidth + parseFloat(getComputedStyle(lista).columnGap || 0);
      const porTela = Math.max(1, Math.round((lista.clientWidth + passo - card.offsetWidth) / passo));
      lista.scrollBy({ left: passo * porTela * +b.dataset.dir });
    });
    lista.addEventListener("scroll", atualiza, { passive: true });
    addEventListener("resize", atualiza);
    atualiza();
  }
}
