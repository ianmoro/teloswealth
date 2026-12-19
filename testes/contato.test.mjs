// npm test · confere a validação e o envio do formulário de contato, sem mandar e-mail de verdade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validar, processar } from '../api/contato.mjs';

const ok = { nome: 'Maria Teste', email: 'maria@exemplo.com', telefone: '(11) 98765-4321', faixa: '1 a 5 milhões', mensagem: 'Oi', consentimento: true };

const fakeRes = () => {
  const r = { code: 0, body: null, headers: {} };
  r.status = (c) => ((r.code = c), r);
  r.json = (b) => ((r.body = b), r);
  r.setHeader = (k, v) => ((r.headers[k] = v), r);
  r.end = () => r;
  return r;
};
const req = (body, tipo = 'application/json') => ({ method: 'POST', headers: { 'content-type': tipo }, body });

test('aceita um pedido completo', () => assert.ok(validar(ok).dados));
test('faixa nova vale e as antigas abaixo de 1 milhão não', () => { assert.ok(validar({ ...ok, faixa: 'Até 1 milhão' }).dados); assert.ok(validar({ ...ok, faixa: 'Até 500 mil' }).erros.faixa); });
test('recusa campos faltando', () => {
  const { erros } = validar({ ...ok, email: 'x', telefone: '123', faixa: 'Abaixo de 500 mil', consentimento: false, nome: '' });
  assert.deepEqual(Object.keys(erros).sort(), ['consentimento', 'email', 'faixa', 'nome', 'telefone']);
});
test('tira quebras de linha do nome (cabeçalho do e-mail)', () => assert.equal(validar({ ...ok, nome: 'Ana\r\nBcc: x@y.com' }).dados.nome, 'Ana Bcc: x@y.com'));

test('envia o e-mail com resposta para quem preencheu', async () => {
  const enviados = [];
  const res = fakeRes();
  await processar(req(ok), res, { sendMail: async (m) => enviados.push(m) });
  assert.equal(res.code, 200);
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].to, 'contato@teloswealth.com.br');
  assert.equal(enviados[0].replyTo.address, 'maria@exemplo.com');
  assert.match(enviados[0].text, /1 a 5 milhões/);
});
test('campo isca preenchido: finge sucesso e não envia', async () => {
  const enviados = [];
  const res = fakeRes();
  await processar(req({ ...ok, site: 'spam' }), res, { sendMail: async (m) => enviados.push(m) });
  assert.equal(res.code, 200);
  assert.equal(enviados.length, 0);
});
test('sem JavaScript: volta para o site com o resultado', async () => {
  const res = fakeRes();
  await processar(req({ ...ok, consentimento: 'sim' }, 'application/x-www-form-urlencoded'), res, { sendMail: async () => {} });
  assert.equal(res.code, 303);
  assert.equal(res.headers.Location, '/?contato=ok#contato');
});
test('sem senha configurada responde 503', async () => {
  const res = fakeRes();
  await processar(req(ok), res);
  assert.equal(res.code, 503);
});
