/* Movimentos ligados à rolagem: o menu vira vidro e se recolhe, a curva patrimonial se desenha, os pilares deslizam na horizontal e o convite final assenta. */
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v) => Math.min(1, Math.max(0, v));
const outQuad = (u) => 1 - (1 - clamp(u)) ** 2;
const jobs = [];

// Vídeo do hero: o primeiro quadro aparece na hora; o vídeo só carrega depois que a página abriu, e nunca com animações reduzidas
// ou economia de dados. No celular em pé vai a versão vertical de 720p. A floresta e o lago se alternam: perto do fim de cada
// ciclo o próximo carrega e entra num fundido de 2 s; quem sai logo do hero nunca baixa o segundo. ?hero=lago começa pelo lago.
const video = document.querySelector("[data-hero-video]");
const pausa = document.querySelector("[data-hero-pausa]");
if (video && pausa) {
  const celular = matchMedia("(max-width: 40rem) and (orientation: portrait)").matches;
  const nomes = new URLSearchParams(location.search).get("hero") === "lago" ? ["lago", "floresta"] : ["floresta", "lago"];
  const arquivo = (nome) => `/videos/hero-${nome}-${celular ? "720v" : "1080"}.mp4`;
  const capa = (nome) => `/videos/hero-${nome}${celular ? "-v" : ""}.webp`;
  video.poster = capa(nomes[0]);
  const rede = navigator.connection;
  const poupa = rede && (rede.saveData || /2g/.test(rede.effectiveType || ""));
  if (!reduce && !poupa) {
    const outro = video.cloneNode();
    outro.poster = capa(nomes[1]);
    outro.dataset.off = "";
    video.after(outro);
    const fitas = [video, outro];
    let vez = 0, parado = false, trocando = false;
    const ativa = () => fitas[vez];
    const toca = (v) => v.play().catch(() => {});
    fitas.forEach((v, n) => {
      v.muted = true;
      v.loop = false;
      v.addEventListener("timeupdate", () => {
        if (v !== ativa() || !v.duration) return;
        const prox = fitas[1 - n];
        if (!prox.src && v.currentTime > v.duration - 10) { prox.src = arquivo(nomes[1 - n]); prox.preload = "auto"; }
        if (!trocando && prox.readyState >= 3 && v.currentTime > v.duration - 2) {
          trocando = true;
          prox.currentTime = 0;
          toca(prox);
          delete prox.dataset.off;
          v.dataset.off = "";
          vez = 1 - n;
          setTimeout(() => { v.pause(); v.currentTime = 0; trocando = false; }, 2100);
        }
      });
      // se o próximo ainda não carregou quando o ciclo acaba, o atual simplesmente recomeça
      v.addEventListener("ended", () => { if (v === ativa()) { v.currentTime = 0; toca(v); } });
    });
    const liga = () => {
      video.src = arquivo(nomes[0]);
      video.play().then(() => { pausa.hidden = false; }).catch(() => {});
    };
    if (document.readyState === "complete") liga(); else addEventListener("load", liga, { once: true });
    pausa.addEventListener("click", () => {
      parado = !parado;
      if (parado) fitas.forEach((v) => v.pause()); else toca(ativa());
      pausa.textContent = parado ? "Continuar vídeo" : "Pausar vídeo";
    });
    // fora da tela o vídeo para, para não gastar bateria
    new IntersectionObserver(([e]) => {
      if (parado || !video.src) return;
      if (e.isIntersecting) toca(ativa()); else fitas.forEach((v) => v.pause());
    }).observe(video);
  }
}

// Menu (medido em decade.com): cartão centralizado no topo, transparente sobre a foto e de vidro fosco quando o texto do hero chega
// a ele. Lendo para baixo, fecha numa pílula só com o T e o botão; qualquer rolagem para cima, ou o foco do teclado, abre de novo.
// O CSS anima um único número (--nav-k); aqui só medimos quanto cada lado anda e quanto dos links fica escondido.
const nav = document.querySelector("[data-nav]");
const hero = document.querySelector(".hero");
const heroText = document.querySelector(".hero__body");
if (nav && heroText) {
  const logo = nav.querySelector(".nav__logo"), links = nav.querySelector(".nav__links"), cta = nav.querySelector(":scope > .btn");
  const mede = () => {
    const gap = parseFloat(getComputedStyle(nav).columnGap) || 0;
    const pad = parseFloat(getComputedStyle(nav).paddingLeft) + parseFloat(getComputedStyle(nav).paddingRight);
    const fechada = pad + logo.offsetWidth + gap + cta.offsetWidth;
    nav.style.setProperty("--nav-d", `${Math.max(0, (nav.offsetWidth - fechada) / 2)}px`);
    if (links.offsetWidth) nav.style.setProperty("--nav-lo", `${links.offsetLeft + links.offsetWidth - (cta.offsetLeft - gap)}px`);
  };
  mede();
  addEventListener("resize", mede);
  document.fonts?.ready.then(mede);
  // Como na Decade, fecha logo no começo da descida, mas só reabre depois de uns 200 px de subida (pequenos recuos não abrem).
  // Depois de fechar em pílula, ela some (1,2 s, tempo de a pílula terminar de fechar); volta ao subir ou após 10 s sem rolar.
  let lastY = scrollY, fundo = scrollY, sai = 0, volta = 0;
  const mostra = () => { clearTimeout(sai); sai = 0; nav.classList.remove("is-away"); };
  jobs.push(() => {
    const y = scrollY;
    nav.classList.toggle("is-glass", heroText.getBoundingClientRect().top < nav.offsetHeight + 8);
    clearTimeout(volta);
    volta = setTimeout(mostra, 10000);
    if (y < 40) { nav.classList.remove("is-pill"); mostra(); }
    else if (y > lastY + 4) {
      fundo = y;
      if (!nav.contains(document.activeElement)) {
        nav.classList.add("is-pill");
        if (!sai && !nav.classList.contains("is-away")) sai = setTimeout(() => { sai = 0; nav.classList.add("is-away"); }, 1200);
      }
    } else if (y < lastY - 4) { mostra(); if (fundo - y >= 200) nav.classList.remove("is-pill"); }
    if (Math.abs(y - lastY) > 4 || y < 40) lastY = y;
  });
  nav.addEventListener("focusin", () => { nav.classList.remove("is-pill"); mostra(); });
}

// Hero: entra em tela cheia, de cantos retos; os cantos de baixo se arredondam enquanto a pessoa rola e a página aparece por baixo.
if (hero && !reduce) {
  jobs.push(() => {
    const k = outQuad(scrollY / (hero.offsetHeight * 0.4));
    hero.style.setProperty("--hero-r", `calc(var(--radius-band) * ${k.toFixed(3)})`);
  });
}

// Curva patrimonial: a linha se desenha da esquerda para a direita enquanto o gráfico sobe pela tela, sem prender a rolagem.
// Um ponto dourado corre na ponta da linha; marcos e fases acendem quando a ponta passa por eles (no celular, o nome do último marco aparece no canto do gráfico).
const curva = document.querySelector("[data-curva]");
if (curva && !reduce) {
  const area = curva.querySelector("[data-curva-area]");
  const ponto = curva.querySelector("[data-curva-ponto]");
  const acende = [...curva.querySelectorAll("[data-x]")];
  const marcos = [...curva.querySelectorAll(".curva__marco")];
  const legenda = curva.querySelector("[data-curva-legenda]");
  // altura da linha para cada x do viewBox (0 a 1000), lida uma vez dos próprios traços (o cheio e o tracejado)
  const yAt = new Float32Array(1001);
  for (const path of curva.querySelectorAll("[data-curva-path]")) {
    const len = path.getTotalLength();
    for (let i = 0; i <= 1500; i++) {
      const pt = path.getPointAtLength((len * i) / 1500);
      yAt[Math.min(1000, Math.max(0, Math.round(pt.x)))] = pt.y;
    }
  }
  for (let x = 1; x <= 1000; x++) if (!yAt[x]) yAt[x] = yAt[x - 1];
  curva.classList.add("is-drawing");
  jobs.push(() => {
    const r = area.getBoundingClientRect();
    const p = clamp((innerHeight * 0.9 - r.top) / (innerHeight * 0.65));
    const x = Math.round(p * 1000);
    curva.style.setProperty("--curva-p", p.toFixed(4));
    ponto.style.transform = `translate(${(r.width * x) / 1000}px, ${(r.height * yAt[x]) / 400}px)`;
    ponto.style.opacity = p > 0 ? 1 : 0;
    acende.forEach((m) => m.classList.toggle("is-on", x >= +m.dataset.x));
    const atual = marcos.findLast((m) => x >= +m.dataset.x);
    const nome = atual ? atual.textContent : "";
    if (legenda.textContent !== nome) legenda.textContent = nome;
  });
}

// Pilares: a seção fica presa e a fileira de cartões anda para a esquerda, 1 px por px rolado.
const hslide = document.querySelector("[data-hslide]");
if (hslide && !reduce) {
  hslide.classList.add("is-pinned");
  const track = hslide.querySelector(".hslide__track");
  const ticks = hslide.querySelectorAll("[data-ticks] > span");
  let dist = 0;
  const measure = () => {
    track.style.transform = "";
    dist = Math.max(0, track.scrollWidth - track.clientWidth);
    hslide.style.height = `calc(100svh + ${dist}px)`;
  };
  measure();
  addEventListener("resize", measure);
  jobs.push(() => {
    const r = hslide.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px, 0, 0)`;
    const on = Math.round(p * (ticks.length - 1));
    ticks.forEach((t, i) => t.classList.toggle("is-on", i === on));
  });
}

// Plano: as três páginas começam inclinadas sobre a mesa e se endireitam em leque enquanto a figura sobe pela tela.
const plano = document.querySelector("[data-plano] .plano__mesa");
if (plano && !reduce) {
  jobs.push(() => {
    const r = plano.getBoundingClientRect();
    plano.style.setProperty("--p", outQuad((innerHeight - r.top) / (innerHeight * 0.75)).toFixed(4));
  });
}

// Convite: medido em telos.levver.ai. O cartão começa cobrindo a seção inteira e chega ao tamanho
// final quando o topo da seção está a 20% da tela; o texto sai do desfoque entre 80% e 50%,
// o botão e o e-mail um pouco depois (data-convite-piece = "início duração", em frações da tela).
const convite = document.querySelector("[data-convite]");
if (convite && !reduce) {
  const card = convite.querySelector(".convite__card");
  const title = convite.querySelector("[data-convite-words]");
  title.setAttribute("aria-label", title.textContent);
  title.innerHTML = title.textContent.trim().split(/\s+/)
    .map((w) => `<span class="convite__w" aria-hidden="true">${w}</span>`).join(" ");
  const pieces = [
    ...[...title.children].map((el) => [el, 0.8, 0.3]),
    ...[...convite.querySelectorAll("[data-convite-piece]")].map((el) => {
      const [start, span = 0.3] = el.dataset.convitePiece.split(" ").map(Number);
      return [el, start, span];
    }),
  ];
  jobs.push(() => {
    const vh = innerHeight;
    const top = convite.getBoundingClientRect().top;
    const k = clamp((top - 0.2 * vh) / (0.8 * vh));
    card.style.setProperty("--sx", (1 + (convite.offsetWidth / card.offsetWidth - 1) * k).toFixed(4));
    card.style.setProperty("--sy", (1 + (convite.offsetHeight / card.offsetHeight - 1) * k).toFixed(4));
    for (const [el, start, span] of pieces) {
      const p = outQuad((start * vh - top) / (span * vh));
      el.style.opacity = p.toFixed(3);
      el.style.filter = p >= 1 ? "" : `blur(${(12 * (1 - p)).toFixed(2)}px)`;
    }
  });
}

if (jobs.length) {
  let queued = false;
  const run = () => { queued = false; jobs.forEach((job) => job()); };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  run();
}
