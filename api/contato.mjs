// Vercel: /api/contato. Recebe o formulário "Solicitar contato" e manda um e-mail para a Telos pelo Google Workspace.
// Variáveis de ambiente (Vercel): SMTP_USER (conta que envia), SMTP_PASS (senha de app dessa conta),
// CONTATO_PARA (opcional, padrão contato@teloswealth.com.br).
import nodemailer from 'nodemailer';

export const FAIXAS = ['Até 500 mil', '500 mil a 1 milhão', '1 a 5 milhões', '5 a 10 milhões', '10 a 20 milhões', 'Acima de 20 milhões'];

const linha = (v, max) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);

// Devolve { dados } quando está tudo certo ou { erros: { campo: mensagem } }.
export function validar(corpo) {
  const c = corpo && typeof corpo === 'object' ? corpo : {};
  const dados = {
    nome: linha(c.nome, 120),
    email: linha(c.email, 200),
    telefone: linha(c.telefone, 40),
    faixa: linha(c.faixa, 40),
    mensagem: String(c.mensagem ?? '').trim().slice(0, 2000),
    consentimento: [true, 'true', 'sim', 'on'].includes(c.consentimento),
  };
  const erros = {};
  if (dados.nome.length < 2) erros.nome = 'Informe o seu nome.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(dados.email)) erros.email = 'Informe um e-mail válido.';
  const digitos = dados.telefone.replace(/\D/g, '');
  if (digitos.length < 10 || digitos.length > 13) erros.telefone = 'Informe o telefone com DDD.';
  if (!FAIXAS.includes(dados.faixa)) erros.faixa = 'Escolha uma faixa de patrimônio.';
  if (!dados.consentimento) erros.consentimento = 'Precisamos da sua autorização para entrar em contato.';
  return Object.keys(erros).length ? { erros } : { dados };
}

export function montarEmail(d, para, de) {
  return {
    from: { name: 'Site Telos Wealth', address: de },
    to: para,
    replyTo: { name: d.nome, address: d.email },
    subject: `Pedido de contato pelo site: ${d.nome}`,
    text: [
      'Novo pedido de contato pelo site.',
      '',
      `Nome: ${d.nome}`,
      `E-mail: ${d.email}`,
      `Telefone: ${d.telefone}`,
      `Patrimônio financeiro aproximado: ${d.faixa}`,
      '',
      'Mensagem:',
      d.mensagem || '(sem mensagem)',
      '',
      'A pessoa autorizou o contato da Telos Wealth sobre este pedido. Para responder, use "Responder" neste e-mail.',
    ].join('\n'),
  };
}

let gmail;
const transporteGmail = () =>
  (gmail ??= nodemailer.createTransport({ service: 'gmail', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }));

// shortcut: sem limite de pedidos por IP; se aparecer spam que passe pelo campo isca, pôr um limite (ex.: Vercel Firewall).
export async function processar(req, res, transporte) {
  const json = !String(req.headers['content-type'] || '').includes('application/x-www-form-urlencoded');
  const responder = (status, corpo) => {
    if (json) return res.status(status).json(corpo);
    // Sem JavaScript o formulário posta direto; volta para o site com o resultado na URL.
    res.status(303).setHeader('Location', `/?contato=${status === 200 ? 'ok' : 'erro'}#contato`).end();
  };
  if (req.method !== 'POST') return res.status(405).setHeader('Allow', 'POST').end();
  const corpo = req.body || {};
  if (corpo.site) return responder(200, { ok: true }); // campo isca: só robôs preenchem
  const { dados, erros } = validar(corpo);
  if (erros) return responder(400, { ok: false, erros });
  const de = process.env.SMTP_USER;
  if (!transporte && (!de || !process.env.SMTP_PASS)) return responder(503, { ok: false, erro: 'Envio ainda não configurado.' });
  try {
    await (transporte || transporteGmail()).sendMail(montarEmail(dados, process.env.CONTATO_PARA || 'contato@teloswealth.com.br', de || 'site@teloswealth.com.br'));
    return responder(200, { ok: true });
  } catch (e) {
    console.error('contato: falha no envio', e && e.message);
    return responder(502, { ok: false, erro: 'Não foi possível enviar agora.' });
  }
}

export default function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return processar(req, res);
}
