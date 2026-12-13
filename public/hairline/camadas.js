/**
 * Camadas: six rounded plates stacked into one block, the six fronts of one
 * family plan, family structure on top and tax and succession at the base. The plate under the
 * pointer slides out toward the viewer; the plates above it lift away, staggered
 * outwards from it. Each plate carries its place in the list, counted from the top, as dots on its top,
 * seen only when it is pulled. The slider is the lift above the pulled plate.
 */
const {
  Cam, fit, proj, facing, rings, prism, solid, put, mk, flatDot, place,
  tween, tset, tval, tdone, register, pointer, disposer,
} = HL;

const N = 6, W = 84, D = 84, T = 5, R = 8, B = 1.6, SLIDE = 26, STEP = 45;
// bottom to top; the page reads them from the top down
const NAMES = ["tributário", "seguros", "ativos", "objetivos", "financeiro", "estrutura"];
// the rest pose: a slight drift in x and gaps that open as the stack rises
const DRIFT = [0, 1.6, 0.6, 2.6, 1.4, 3.6];
const SPACE = [1.1, 1.5, 1.9, 2.4, 3.0];
const Z0 = DRIFT.map((_, i) => SPACE.slice(0, i).reduce((s, g) => s + g + T, 0));

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let gap = value;

  // fitted to the most extreme pose: the base pulled out, everything above it lifted by the largest gap
  const C = Cam(45, 0.5, 1.72);
  const topZ = Z0[N - 1] + T + 22;
  fit(C, [[0, 0, 0], [W + SLIDE, D, 0], [W + SLIDE, 0, 0], [0, D, 0], [4, 0, topZ], [W + 4, D, topZ]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  // the ground plan, a dashed guide painted before any plate
  const [foot] = rings(-3, -3, W + 7, D + 3, R + 2, B);
  mk("path", { d: "M" + foot.map((q) => P(q.u, q.v, 0).join(",")).join("L") + "Z", class: "nf dash" }, g);

  const plates = [];
  for (let i = 0; i < N; i++) {
    const grp = mk("g", {}, g), s = solid(grp);
    const dots = [];
    for (let k = 0; k < N - i; k++) dots.push(flatDot(grp, C, 1.15, "dot off"));
    plates.push({ s, dots, x: tween(DRIFT[i]), z: tween(Z0[i]), last: "" });
  }

  function draw(i, x, z) {
    const pl = plates[i], key = x.toFixed(2) + "," + z.toFixed(2);
    if (key === pl.last) return;
    pl.last = key;
    const [ring, inner] = rings(x, 0, x + W, D, R, B);
    put(pl.s, prism(P, front, ring, inner, z, z + T));
    pl.dots.forEach((el, k) => place(el, P(x + 10 + k * 5.2, D - 9, z + T)));
  }

  const loop = register(stage, (_dt, now) => {
    let moving = false;
    plates.forEach((pl, i) => {
      draw(i, tval(pl.x, now), tval(pl.z, now));
      if (!tdone(pl.x, now) || !tdone(pl.z, now)) moving = true;
    });
    return moving;
  });
  bag.add(loop.unregister);

  // hit test on the REST pose: the plate whose resting top centre is nearest the pointer's height
  const tc = plates.map((_, i) => P(DRIFT[i] + W / 2, D / 2, Z0[i] + T));
  const xs = [[0, 0], [W + 4, 0], [0, D], [W + 4, D]].map(([u, v]) => P(u, v, 0)[0]);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  function hit([x, y]) {
    if (x < xMin || x > xMax || y < tc[N - 1][1] - 34 || y > tc[0][1] + 40) return -1;
    let best = 0;
    tc.forEach((c, i) => { if (Math.abs(c[1] - y) < Math.abs(tc[best][1] - y)) best = i; });
    return best;
  }

  let act = -2;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : Math.max(act, 0);
    act = a;
    plates.forEach((pl, i) => {
      const delay = Math.abs(i - from) * STEP;
      tset(pl.x, i === a ? DRIFT[i] + SLIDE : DRIFT[i], now, delay);
      tset(pl.z, a >= 0 && i > a ? Z0[i] + gap : Z0[i], now, delay);
      // at rest the top plate holds the one bright edge; a pulled plate takes it
      pl.s.sil.classList.toggle("hi", a < 0 ? i === N - 1 : i === a);
      pl.dots.forEach((d) => { d.classList.toggle("off", i !== a); d.classList.toggle("m", false); });
    });
    read.textContent = a < 0 ? "rest" : NAMES[a];
    loop.wake();
  }
  // base: the plate the page's scroll has chosen; the pointer leaves back to it
  let base = -1;
  setActive(base);

  bag.add(pointer(stage, { move: (p) => { const h = hit(p); setActive(h >= 0 ? h : base); }, leave: () => setActive(base) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { gap = v; if (act >= 0) { const a = act; act = -2; setActive(a); } },
    names: NAMES,
    show: (i) => { base = i; setActive(i); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "camadas",
  means: "Seis placas formam um só bloco: a que o ponteiro toca desliza para fora e as de cima se afastam.",
  rules: [1, 2, 5, 9],
  range: [8, 14, 22],
  tour: [[200, 214], [200, 168], [200, 128], null],
  mount,
});
