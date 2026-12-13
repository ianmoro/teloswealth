/* Formulário "Solicitar contato": envia para /api/contato e mostra o resultado na própria página.
   A validação mora no servidor (api/contato.mjs); aqui só mostramos os erros que ele devolve. */
const form = document.querySelector("[data-pedido]");
if (form) {
  const status = form.querySelector("[data-pedido-status]");
  const botao = form.querySelector('button[type="submit"]');
  const avisar = (texto, tipo = "") => { status.textContent = texto; status.dataset.tipo = tipo; };
  const alvo = (campo) => (campo === "faixa" ? form.querySelector(".campo--faixas") : form.elements[campo]);

  const limpar = () => form.querySelectorAll("[aria-invalid]").forEach((el) => {
    el.removeAttribute("aria-invalid");
    const erro = document.getElementById(`pedido-${el.name || "faixa"}-erro`);
    if (erro) erro.textContent = "";
  });

  const mostrarErros = (erros) => {
    let primeiro;
    for (const [campo, texto] of Object.entries(erros)) {
      const el = alvo(campo);
      if (!el) continue;
      el.setAttribute("aria-invalid", "true");
      const erro = document.getElementById(`pedido-${campo}-erro`);
      if (erro) erro.textContent = texto;
      if (erro && el.matches("input, textarea") && !el.getAttribute("aria-describedby")) el.setAttribute("aria-describedby", erro.id);
      primeiro ??= campo === "faixa" ? form.querySelector('input[name="faixa"]') : el;
    }
    primeiro?.focus();
  };

  form.addEventListener("input", (e) => {
    const el = e.target.name === "faixa" ? alvo("faixa") : e.target;
    if (!el.hasAttribute("aria-invalid")) return;
    el.removeAttribute("aria-invalid");
    const erro = document.getElementById(`pedido-${e.target.name}-erro`);
    if (erro) erro.textContent = "";
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    limpar();
    const dados = Object.fromEntries(new FormData(form));
    dados.consentimento = form.elements.consentimento.checked;
    botao.disabled = true;
    avisar("Enviando...");
    try {
      const resposta = await fetch(form.action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados) });
      const corpo = await resposta.json().catch(() => ({}));
      if (resposta.ok) {
        form.reset();
        avisar("Recebemos o seu pedido. Retornaremos o contato em breve.", "ok");
      } else if (corpo.erros) {
        avisar("Confira os campos destacados.", "erro");
        mostrarErros(corpo.erros);
      } else {
        avisar("Não foi possível enviar agora. Tente de novo ou escreva para contato@teloswealth.com.br.", "erro");
      }
    } catch {
      avisar("Sem conexão no momento. Tente de novo ou escreva para contato@teloswealth.com.br.", "erro");
    } finally {
      botao.disabled = false;
    }
  });

  // Sem JavaScript o servidor devolve para /?contato=ok; com JavaScript isso só acontece ao recarregar essa URL.
  const volta = new URLSearchParams(location.search).get("contato");
  if (volta === "ok") avisar("Recebemos o seu pedido. Retornaremos o contato em breve.", "ok");
  if (volta === "erro") avisar("Não foi possível enviar. Confira os campos ou escreva para contato@teloswealth.com.br.", "erro");
}
