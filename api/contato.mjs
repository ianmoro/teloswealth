// Vercel: /api/contato. Recebe o formulário "Solicitar contato", cria um negócio no Telos CRM (Notion) e manda
// um e-mail para a Telos pelo Google Workspace. Basta um dos dois dar certo para o pedido não se perder.
// Variáveis de ambiente (Vercel): SMTP_USER (conta que envia), SMTP_PASS (senha de app dessa conta),
// CONTATO_PARA (opcional, padrão contato@teloswealth.com.br), NOTION_TOKEN (o mesmo do painel, com permissão de inserir conteúdo).
import nodemailer from 'nodemailer';
import { NOTION_API, NOTION_VERSION, SOURCES } from '../cco-server/core.mjs';

// Faixa do formulário e o Valor do negócio no Notion: o meio da faixa; a última não tem teto e entra pelo piso.
const VALORES = { 'Até 1 milhão': 500_000, '1 a 5 milhões': 3_000_000, '5 a 10 milhões': 7_500_000, '10 a 20 milhões': 15_000_000, 'Acima de 20 milhões': 20_000_000 };
export const FAIXAS = Object.keys(VALORES);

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

export function montarEmail(d, para, de, negocio) {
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
      negocio ? `Negócio no Notion: ${negocio}` : 'Atenção: este pedido não entrou no Notion. Cadastre o negócio à mão.',
      '',
      'A pessoa autorizou o contato da Telos Wealth sobre este pedido. Para responder, use "Responder" neste e-mail.',
    ].join('\n'),
  };
}

const BANKER = '3acd872b-594c-811f-bcc0-0002743a3b96'; // Lucas Taxweiler no Notion: recebe os pedidos e redireciona

// Cria o negócio e devolve o link dele. O contato vai no corpo da página, porque a base não tem esses campos.
export async function criarNegocio(d, token, fetchImpl = fetch) {
  if (!token) throw new Error('NOTION_TOKEN não configurado');
  const paragrafo = (content) => ({ type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content } }] } });
  const r = await fetchImpl(`${NOTION_API}/pages`, {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': NOTION_VERSION, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      parent: { type: 'data_source_id', data_source_id: SOURCES.negocios },
      properties: {
        'Negócio': { title: [{ text: { content: `Site - ${d.nome} (${d.faixa})` } }] },
        Banker: { people: [{ id: BANKER }] },
        Etapa: { status: { name: 'Identificado' } },
        Tipo: { select: { name: 'Conta nova' } },
        Origem: { select: { name: 'Site' } },
        Valor: { number: VALORES[d.faixa] },
      },
      children: [
        `Nome: ${d.nome}`,
        `E-mail: ${d.email}`,
        `Telefone: ${d.telefone}`,
        `Patrimônio financeiro aproximado: ${d.faixa} (faixa informada no site; o campo Valor é uma estimativa)`,
        `Contexto: ${d.mensagem || '(sem mensagem)'}`,
      ].map(paragrafo),
    }),
  });
  if (!r.ok) {
    // a explicação só no 404, que cita o ID não encontrado; nos outros erros ela pode repetir dados do pedido no log
    const erro = await r.json().catch(() => ({}));
    throw new Error(`Notion ${r.status} ${erro.code ?? ''} ${r.status === 404 ? erro.message ?? '' : ''}`.trim());
  }
  return (await r.json()).url;
}

let gmail;
const transporteGmail = () =>
  (gmail ??= nodemailer.createTransport({ service: 'gmail', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }));

// shortcut: sem limite de pedidos por IP; se aparecer spam que passe pelo campo isca, pôr um limite (ex.: Vercel Firewall).
export async function processar(req, res, transporte, fetchImpl) {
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
  const negocio = await criarNegocio(dados, process.env.NOTION_TOKEN, fetchImpl).catch((e) => {
    console.error('contato: negócio não criado', e && e.message);
  });
  try {
    await (transporte || transporteGmail()).sendMail(montarEmail(dados, process.env.CONTATO_PARA || 'contato@teloswealth.com.br', de || 'site@teloswealth.com.br', negocio));
    return responder(200, { ok: true });
  } catch (e) {
    console.error('contato: falha no envio', e && e.message);
    if (negocio) return responder(200, { ok: true }); // o pedido já está no Notion
    return responder(502, { ok: false, erro: 'Não foi possível enviar agora.' });
  }
}

export default function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return processar(req, res);
}
