#!/usr/bin/env node
// Verificador determinístico do pacote de design docs (docs/ e README.md).
// Node puro, sem dependência, somente leitura. Cada checagem imprime
// "PASS|FAIL <ID> <mensagem>"; sai com 0 se tudo passou e 1 se algo falhou.
//
// Uso: node scripts/check-design-docs.mjs [--only=adr,rfc,fdd,prd,tracker,readme,integridade] [--root=<pasta>]
//
// Os formatos lidos aqui são os combinados antes de os documentos existirem:
// quem escreve ajusta o documento ao formato, nunca o verificador ao documento.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------- argumentos

const GRUPOS = ['adr', 'rfc', 'fdd', 'prd', 'tracker', 'readme', 'integridade'];

function parseArgs(argv) {
  const opts = { only: GRUPOS, root: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..') };
  for (const arg of argv) {
    if (arg.startsWith('--only=')) {
      opts.only = arg.slice(7).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg.startsWith('--root=')) {
      opts.root = path.resolve(arg.slice(7));
    } else {
      console.error(`Argumento desconhecido: ${arg}`);
      process.exit(2);
    }
  }
  const invalidos = opts.only.filter((g) => !GRUPOS.includes(g));
  if (invalidos.length > 0 || opts.only.length === 0) {
    console.error(`--only inválido (${invalidos.join(', ') || 'vazio'}). Aceitos: ${GRUPOS.join(', ')}`);
    process.exit(2);
  }
  return opts;
}

const { only: ONLY, root: ROOT } = parseArgs(process.argv.slice(2));

// ------------------------------------------------------------------ utilitários

const resultados = [];
const rep = (id, ok, msg) => resultados.push({ id, ok, msg });

const abs = (rel) => path.join(ROOT, rel);
const lerArquivo = (rel) => (fs.existsSync(abs(rel)) && fs.statSync(abs(rel)).isFile() ? fs.readFileSync(abs(rel), 'utf8') : null);
const existe = (rel) => fs.existsSync(abs(rel));

// Compara sem acento e sem diferenciar caixa: o redator pode acentuar ou não um título.
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const resumo = (lista, max = 5) =>
  lista.length <= max ? lista.join('; ') : `${lista.slice(0, max).join('; ')} (+${lista.length - max})`;

function listarMd(relDir) {
  const out = [];
  const visitar = (rel) => {
    if (!fs.existsSync(abs(rel))) return;
    for (const e of fs.readdirSync(abs(rel), { withFileTypes: true })) {
      const filho = `${rel}/${e.name}`;
      if (e.isDirectory()) visitar(filho);
      else if (e.name.endsWith('.md')) out.push(filho);
    }
  };
  visitar(relDir);
  return out.sort();
}

function entregaveis() {
  const lista = listarMd('docs');
  if (existe('README.md')) lista.push('README.md');
  return lista;
}

// Documento parseado: linhas, marcação de bloco cercado e headings fora dele.
function parse(texto) {
  const linhas = texto.split(/\r?\n/);
  const cerca = new Array(linhas.length).fill(false);
  let aberto = false;
  linhas.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) {
      cerca[i] = true;
      aberto = !aberto;
    } else {
      cerca[i] = aberto;
    }
  });
  const headings = [];
  linhas.forEach((l, i) => {
    if (cerca[i]) return;
    const m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
    if (m) headings.push({ level: m[1].length, title: m[2], line: i });
  });
  return { texto, linhas, cerca, headings };
}

// Memoizado: cada arquivo é lido e parseado uma única vez por execução.
const cacheDocs = new Map();
const lerDoc = (rel) => {
  if (!cacheDocs.has(rel)) {
    const t = lerArquivo(rel);
    cacheDocs.set(rel, t === null ? null : parse(t));
  }
  return cacheDocs.get(rel);
};

// Primeira seção cujo heading contém a frase-chave (opcionalmente num nível).
function secao(doc, frase, level) {
  if (!doc) return null;
  const alvo = norm(frase);
  const idx = doc.headings.findIndex((h) => (level === undefined || h.level === level) && norm(h.title).includes(alvo));
  if (idx < 0) return null;
  const h = doc.headings[idx];
  const prox = doc.headings.slice(idx + 1).find((x) => x.level <= h.level);
  const fim = prox ? prox.line : doc.linhas.length;
  return { doc, h, ini: h.line + 1, fim, texto: doc.linhas.slice(h.line + 1, fim).join('\n') };
}

// Subseções (heading com id) dentro de uma seção; cada bloco vai até o próximo heading de nível <= ao seu.
function blocos(sec, idRe, level) {
  if (!sec) return [];
  const { doc } = sec;
  const out = [];
  for (const h of doc.headings) {
    if (h.line < sec.ini || h.line >= sec.fim) continue;
    if (level !== undefined && h.level !== level) continue;
    if (!idRe.test(h.title)) continue;
    const prox = doc.headings.find((x) => x.line > h.line && x.level <= h.level);
    const fim = Math.min(prox ? prox.line : doc.linhas.length, sec.fim);
    out.push({ titulo: h.title, id: h.title.split(/\s+/)[0], texto: doc.linhas.slice(h.line + 1, fim).join('\n') });
  }
  return out;
}

// Bullets "- **ID** ..." (com continuação até o próximo bullet com ID ou heading).
function bullets(sec, idRe) {
  if (!sec) return [];
  const out = [];
  let atual = null;
  for (let i = sec.ini; i < sec.fim; i++) {
    if (sec.doc.cerca[i]) {
      if (atual) atual.texto += `\n${sec.doc.linhas[i]}`;
      continue;
    }
    const m = /^\s*[-*]\s+(?:\[[ xX]\]\s+)?\*\*([^*]+)\*\*(.*)$/.exec(sec.doc.linhas[i]);
    if (m && idRe.test(m[1].trim())) {
      atual = { id: m[1].trim(), texto: m[2] };
      out.push(atual);
    } else if (atual) {
      atual.texto += `\n${sec.doc.linhas[i]}`;
    }
  }
  return out;
}

function sequencial(ids) {
  const nums = ids.map((i) => Number(/(\d+)$/.exec(i)[1]));
  return nums.every((n, i) => n === i + 1);
}

function celulas(linha) {
  const s = linha.trim().replace(/^\|/, '').replace(/\|$/, '');
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

// Linhas de dados de uma tabela markdown dentro de um trecho (ignora cabeçalho e separador).
function linhasTabela(texto) {
  const ls = texto.split(/\r?\n/).filter((l) => /^\s*\|/.test(l));
  return ls.filter((l) => !/^\s*\|[\s:|-]+\|\s*$/.test(l)).slice(1).map(celulas);
}

const semCrase = (s) => s.replace(/`/g, '').trim();

// ------------------------------------------------------------ índice da transcrição

let indiceCache = null;
function indiceTranscricao() {
  if (indiceCache) return indiceCache;
  const t = lerArquivo('TRANSCRICAO.md') ?? '';
  indiceCache = new Set();
  for (const m of t.matchAll(/^\[(\d{2}:\d{2})\] (\p{L}+):/gmu)) indiceCache.add(`[${m[1]}] ${m[2]}`);
  return indiceCache;
}

// Citações "[hh:mm] Nome" de um texto, separadas em reais e inexistentes.
function citacoes(texto) {
  const idx = indiceTranscricao();
  const reais = [];
  const falsas = [];
  for (const m of texto.matchAll(/\[(\d{2}:\d{2})\] (\p{L}+)/gu)) {
    const chave = `[${m[1]}] ${m[2]}`;
    (idx.has(chave) ? reais : falsas).push(chave);
  }
  return { reais, falsas };
}

// Linhas "Fonte: ..." de um trecho.
function fonte(texto) {
  const ls = texto.split(/\r?\n/).filter((l) => /Fonte:/.test(l));
  return citacoes(ls.join('\n'));
}

const CAMINHO_RE = /`((?:src|prisma|tests)\/[^`\s]*)`/g;
const caminhosDe = (texto) => [...texto.matchAll(CAMINHO_RE)].map((m) => m[1]);

// ------------------------------------------------------------------------ ADR

const ADR_ARQ = /^ADR-(\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

function carregarAdrs() {
  const dir = 'docs/adrs';
  const nomes = fs.existsSync(abs(dir)) ? fs.readdirSync(abs(dir)).filter((n) => n.endsWith('.md') && n !== 'README.md').sort() : [];
  const validos = nomes.filter((n) => ADR_ARQ.test(n));
  return { nomes, invalidos: nomes.filter((n) => !ADR_ARQ.test(n)), validos, docs: validos.map((n) => ({ nome: n, num: ADR_ARQ.exec(n)[1], doc: lerDoc(`${dir}/${n}`) })) };
}

function checkAdrs() {
  const { invalidos, validos, docs } = carregarAdrs();

  // 01: quantidade, nome e numeração sem lacuna
  {
    const problemas = [];
    if (invalidos.length) problemas.push(`nome fora do padrão ADR-NNN-titulo-em-kebab-case.md: ${resumo(invalidos)}`);
    if (validos.length < 5 || validos.length > 8) problemas.push(`${validos.length} ADRs válidos em docs/adrs (esperado 5 a 8)`);
    if (!sequencial(validos.map((n) => ADR_ARQ.exec(n)[1]))) problemas.push('numeração não é 001..N sem lacuna');
    rep('DOC-ADR-01', problemas.length === 0, problemas.length ? problemas.join('; ') : `${validos.length} ADRs, numeração 001..${String(validos.length).padStart(3, '0')}`);
  }

  // 02: seções obrigatórias, estrutura e tamanho
  {
    const problemas = [];
    for (const { nome, num, doc } of docs) {
      const p = [];
      const txt = doc.texto;
      const h1 = doc.headings.find((h) => h.level === 1);
      if (!h1 || !new RegExp(`^ADR-${num}:\\s*\\S`).test(h1.title)) p.push(`título deve ser "# ADR-${num}: Título"`);
      for (const f of ['Status', 'Contexto', 'Fatores de decisão', 'Alternativas Consideradas', 'Decisão', 'Consequências', 'Referências']) {
        if (!secao(doc, f, 2)) p.push(`falta "## ${f}"`);
      }
      const cons = secao(doc, 'Consequências', 2);
      for (const f of ['Positivas', 'Negativas', 'Trade-off']) {
        if (cons && !secao(doc, f, 3)) p.push(`falta "### ${f}"`);
      }
      const totalLinhas = doc.linhas.length;
      if (totalLinhas < 60 || totalLinhas > 150) p.push(`${totalLinhas} linhas (esperado 60 a 150)`);
      if (doc.cerca.some(Boolean)) p.push('contém bloco de código cercado');
      if (/WEBHOOK_[A-Z]/.test(txt)) p.push('contém código de erro WEBHOOK_ (pertence ao FDD)');
      if (p.length) problemas.push(`${nome}: ${p.join(', ')}`);
    }
    if (docs.length === 0) problemas.push('nenhum ADR para verificar');
    rep('DOC-ADR-02', problemas.length === 0, problemas.length ? resumo(problemas, 4) : `${docs.length} ADRs com a estrutura exigida`);
  }

  // 03: cada decisão principal tem um ADR próprio (atribuição distinta)
  {
    const chaves = [
      ['outbox', /outbox/],
      ['polling', /polling/],
      ['backoff', /backoff/],
      ['HMAC', /hmac/],
      ['X-Event-Id', /x-event-id/],
      ['padrões do projeto', /padroes/],
    ];
    const cobre = docs.map(({ doc }) => {
      const h1 = doc.headings.find((h) => h.level === 1);
      const dec = secao(doc, 'Decisão', 2);
      return norm(`${h1 ? h1.title : ''}\n${dec ? dec.texto : ''}`);
    });
    const usados = new Set();
    const atribui = (i) => {
      if (i === chaves.length) return true;
      for (let a = 0; a < cobre.length; a++) {
        if (usados.has(a) || !chaves[i][1].test(cobre[a])) continue;
        usados.add(a);
        if (atribui(i + 1)) return true;
        usados.delete(a);
      }
      return false;
    };
    const ok = atribui(0);
    const sem = chaves.filter(([, re]) => !cobre.some((c) => re.test(c))).map(([k]) => k);
    rep('DOC-ADR-03', ok, ok ? 'as 6 decisões principais têm ADR distinto (palavra-chave no título ou na Decisão)' : `sem ADR distinto para: ${sem.length ? sem.join(', ') : 'atribuição única impossível'}`);
  }

  // 04: ao menos um ADR cita caminho real; ADR-001 e ADR-006 são os esperados
  {
    const porAdr = docs.map(({ nome, doc }) => ({ nome, reais: caminhosDe(doc.texto).filter(existe) }));
    const citam = porAdr.filter((a) => a.reais.length > 0);
    const problemas = [];
    if (citam.length === 0) problemas.push('nenhum ADR cita caminho existente entre crases');
    for (const n of ['001', '006']) {
      const a = porAdr.find((x) => x.nome.startsWith(`ADR-${n}-`));
      if (!a || a.reais.length === 0) problemas.push(`ADR-${n} não cita caminho existente`);
    }
    rep('DOC-ADR-04', problemas.length === 0, problemas.length ? problemas.join('; ') : `${citam.length} ADRs citam código real`);
  }

  // 05: alternativas com fonte real, consequências preenchidas, interpretação do retry no ADR de retry
  {
    const problemas = [];
    for (const { nome, doc } of docs) {
      const alt = secao(doc, 'Alternativas Consideradas', 2);
      const itens = blocos(alt, /^Alternativa\s+\d+\s*:/i, 3);
      if (itens.length === 0) problemas.push(`${nome}: nenhuma "### Alternativa N: nome"`);
      for (const it of itens) {
        const f = fonte(it.texto);
        if (f.reais.length === 0) problemas.push(`${nome}: "${it.titulo}" sem Fonte com [hh:mm] Nome real`);
        if (f.falsas.length) problemas.push(`${nome}: Fonte inexistente na transcrição ${resumo(f.falsas, 2)}`);
      }
      const cons = secao(doc, 'Consequências', 2);
      for (const f of ['Positivas', 'Negativas', 'Trade-off']) {
        const s = cons && secao(doc, f, 3);
        if (s && s.texto.trim() === '') problemas.push(`${nome}: "### ${f}" vazio`);
      }
    }
    const retry = docs.find(({ nome }) => /retry|backoff/.test(nome));
    if (!retry) problemas.push('nenhum ADR de retry para conferir a interpretação 1 envio + 5 retentativas');
    else {
      for (const k of ['[09:17] Diego', '[09:48] Larissa']) {
        if (!retry.doc.texto.includes(k)) problemas.push(`${retry.nome} não cita ${k}`);
      }
    }
    if (docs.length === 0) problemas.push('nenhum ADR para verificar');
    rep('DOC-ADR-05', problemas.length === 0, problemas.length ? resumo(problemas, 4) : 'alternativas com fonte real e consequências preenchidas');
  }
}

// ------------------------------------------------------------------------ RFC

const IDS_RFC = ['DOC-RFC-01', 'DOC-RFC-02', 'DOC-RFC-03', 'DOC-RFC-04', 'DOC-RFC-05'];
const REVISORES = ['Larissa', 'Marcos', 'Bruno', 'Diego', 'Sofia'];

function checkRfc() {
  const doc = lerDoc('docs/RFC.md');
  if (!doc) return IDS_RFC.forEach((id) => rep(id, false, 'docs/RFC.md não encontrado'));

  // 01
  {
    const problemas = [];
    for (const f of ['Metadados', 'Resumo executivo', 'Contexto e problema', 'Proposta técnica', 'Alternativas consideradas', 'Questões em aberto', 'Impacto e riscos', 'Decisões relacionadas']) {
      if (!secao(doc, f, 2)) problemas.push(`falta "## ${f}"`);
    }
    const meta = secao(doc, 'Metadados', 2);
    if (meta) {
      if (!/\|\s*Campo\s*\|\s*Valor\s*\|/.test(meta.texto)) problemas.push('tabela de metadados sem cabeçalho "| Campo | Valor |"');
      const linhas = linhasTabela(meta.texto);
      for (const campo of ['Autor', 'Status', 'Data', 'Revisores']) {
        const l = linhas.find((c) => norm(semCrase(c[0] ?? '').replace(/\*/g, '')) === norm(campo));
        if (!l || !(l[1] ?? '').trim()) problemas.push(`metadados sem a linha "${campo}"`);
        else if (campo === 'Revisores') {
          const faltam = REVISORES.filter((n) => !l[1].includes(n));
          if (faltam.length) problemas.push(`Revisores sem ${faltam.join(', ')}`);
        }
      }
    }
    rep('DOC-RFC-01', problemas.length === 0, problemas.length ? resumo(problemas, 6) : 'seções e metadados completos');
  }

  // 02 e 03: itens numerados com fonte real
  const itens = (id, frase, idRe, min, extra) => {
    const sec = secao(doc, frase, 2);
    const bl = blocos(sec, idRe, 3);
    const problemas = [];
    if (bl.length < min) problemas.push(`${bl.length} itens (mínimo ${min})`);
    else if (!sequencial(bl.map((b) => b.id))) problemas.push('numeração com lacuna');
    for (const b of bl) {
      const f = fonte(b.texto);
      if (f.reais.length === 0) problemas.push(`${b.id} sem Fonte com [hh:mm] Nome real`);
      if (f.falsas.length) problemas.push(`${b.id} cita fala inexistente ${resumo(f.falsas, 2)}`);
      if (extra && !b.texto.includes(extra)) problemas.push(`${b.id} sem ${extra}`);
    }
    rep(id, problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${bl.length} itens`);
  };
  itens('DOC-RFC-02', 'Alternativas consideradas', /^RFC-ALT-\d{2}\b/, 2, '**Trade-off que levou ao descarte:**');
  itens('DOC-RFC-03', 'Questões em aberto', /^RFC-OQ-\d{2}\b/, 2);

  // 04
  {
    const sec = secao(doc, 'Decisões relacionadas', 2);
    const links = sec ? [...sec.texto.matchAll(/\]\((adrs\/ADR-\d{3}-[^)\s]+\.md)\)/g)].map((m) => m[1]) : [];
    const validos = [...new Set(links.filter((l) => existe(`docs/${l}`)))];
    const inexistentes = [...new Set(links.filter((l) => !existe(`docs/${l}`)))];
    const ok = validos.length >= 2 && inexistentes.length === 0;
    rep('DOC-RFC-04', ok, ok ? `${validos.length} links para ADRs existentes` : `${validos.length} links válidos (mínimo 2)${inexistentes.length ? `; inexistentes: ${resumo(inexistentes, 3)}` : ''}`);
  }

  // 05
  {
    const corpo = doc.linhas.filter((_, i) => !doc.cerca[i]).join('\n');
    const palavras = corpo.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
    const problemas = [];
    if (palavras < 700 || palavras > 2000) problemas.push(`${palavras} palavras (esperado 700 a 2000)`);
    if (/```json/i.test(doc.texto)) problemas.push('contém bloco json (pertence ao FDD)');
    if (/WEBHOOK_/.test(doc.texto)) problemas.push('contém código WEBHOOK_ (pertence ao FDD)');
    rep('DOC-RFC-05', problemas.length === 0, problemas.length ? problemas.join('; ') : `${palavras} palavras, sem json nem WEBHOOK_`);
  }
}

// ------------------------------------------------------------------------ FDD

const IDS_FDD = ['DOC-FDD-01', 'DOC-FDD-02', 'DOC-FDD-03', 'DOC-FDD-04', 'DOC-FDD-05', 'DOC-FDD-06'];

function classesHttp() {
  const t = lerArquivo('src/shared/errors/http-errors.ts') ?? '';
  return new Set([...t.matchAll(/export class (\w+)/g)].map((m) => m[1]));
}

function checkFdd() {
  const doc = lerDoc('docs/FDD.md');
  if (!doc) return IDS_FDD.forEach((id) => rep(id, false, 'docs/FDD.md não encontrado'));

  // 01
  {
    const problemas = [];
    if (!doc.headings.some((h) => /^FDD:\s*\S/.test(h.title))) problemas.push('falta o cabeçalho "### FDD: ..."');
    const secoes = [
      ['Contexto e motivação técnica', 3], ['Objetivos técnicos', 3], ['Escopo e exclusões', 3], ['Fluxos detalhados e diagramas', 3],
      ['Contratos públicos', 3], ['Erros, exceções e fallback', 3], ['Observabilidade', 3], ['Dependências e compatibilidade', 3],
      ['Integração com o sistema existente', 3], ['Critérios de aceite técnicos', 3], ['Riscos e mitigação', 3],
      ['Matriz de erros', 4], ['Estratégias de resiliência', 4],
    ];
    for (const [f, n] of secoes) if (!secao(doc, f, n)) problemas.push(`falta "${'#'.repeat(n)} ${f}"`);
    rep('DOC-FDD-01', problemas.length === 0, problemas.length ? resumo(problemas, 6) : 'cabeçalho e 11 seções presentes');
  }

  // 02
  {
    const sec = secao(doc, 'Contratos públicos', 3);
    const bl = blocos(sec, /^FDD-CONTRATO-\d{2}\s+(?:GET|POST|PATCH|PUT|DELETE)\s+\S/, 4);
    const problemas = [];
    if (bl.length === 0) problemas.push('nenhum "#### FDD-CONTRATO-NN MÉTODO /rota"');
    else if (!sequencial(bl.map((b) => b.id))) problemas.push('numeração com lacuna');
    let completos = 0;
    for (const b of bl) {
      if (!/^\s*[-*]\s+\*\*Autentica[çc][ãa]o:\*\*/m.test(b.texto)) problemas.push(`${b.id} sem "- **Autenticação:**"`);
      if (!/^\s*[-*]\s+\*\*Status:\*\*.*\b\d{3}\b/m.test(b.texto)) problemas.push(`${b.id} sem "- **Status:**" com código de 3 dígitos`);
      const req = /\*\*Request\*\*\s*\n+\s*```json/.test(b.texto);
      const res = /\*\*Response\*\*\s*\n+\s*```json/.test(b.texto);
      if (!res) problemas.push(`${b.id} sem JSON de response`);
      if (req && res) completos++;
    }
    if (completos < 4) problemas.push(`${completos} contratos com JSON de request e response (mínimo 4)`);
    rep('DOC-FDD-02', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${bl.length} contratos, ${completos} com request e response`);
  }

  // 03
  {
    const sec = secao(doc, 'Matriz de erros', 4);
    const problemas = [];
    const classes = classesHttp();
    const linhas = sec ? linhasTabela(sec.texto) : [];
    const codigos = [];
    for (const c of linhas) {
      const m = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.exec(semCrase(c[1] ?? ''));
      if (!m) {
        problemas.push(`linha ${c[0] ?? '?'} sem código UPPER_SNAKE na coluna Código`);
        continue;
      }
      const codigo = m[0];
      codigos.push(codigo);
      if (!codigo.startsWith('WEBHOOK_')) problemas.push(`${codigo} sem prefixo WEBHOOK_`);
      const http = c[3] ?? '';
      const classe = semCrase(c[4] ?? '');
      if (/interno do worker/i.test(http)) {
        if (!/interno do worker/i.test(classe)) problemas.push(`${codigo} interno sem "interno do worker" na coluna Classe`);
        if (!/retry|retentativa|dlq|dead/i.test(c[5] ?? '')) problemas.push(`${codigo} interno sem tratamento retry/DLQ`);
      } else {
        if (!/\b\d{3}\b/.test(http)) problemas.push(`${codigo} sem status HTTP`);
        if (!classes.has(classe)) problemas.push(`${codigo} cita classe "${classe}" que não existe em http-errors.ts`);
      }
    }
    if (codigos.length < 5) problemas.push(`${codigos.length} códigos (mínimo 5)`);
    for (const k of ['WEBHOOK_NOT_FOUND', 'WEBHOOK_INVALID_URL', 'WEBHOOK_SECRET_REQUIRED']) {
      if (!codigos.includes(k)) problemas.push(`falta ${k}`);
    }
    rep('DOC-FDD-03', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${codigos.length} códigos WEBHOOK_ com classe e tratamento`);
  }

  // 04
  {
    const sec = secao(doc, 'Integração com o sistema existente', 3);
    const bl = blocos(sec, /^FDD-INT-\d{2}\b/, 4);
    const problemas = [];
    const caminhos = new Set();
    for (const b of bl) {
      const c = caminhosDe(b.titulo);
      if (c.length === 0) problemas.push(`${b.id} sem caminho entre crases no título`);
      for (const p of c) {
        if (existe(p)) caminhos.add(p);
        else problemas.push(`${b.id} cita caminho inexistente ${p}`);
      }
      if (b.texto.trim() === '') problemas.push(`${b.id} sem descrição do que muda ou é reutilizado`);
    }
    if (caminhos.size < 4) problemas.push(`${caminhos.size} caminhos distintos existentes (mínimo 4)`);
    if (!caminhos.has('src/modules/orders/order.service.ts')) problemas.push('falta src/modules/orders/order.service.ts');
    rep('DOC-FDD-04', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${caminhos.size} caminhos existentes (meta 8)`);
  }

  // 05
  {
    const sec = secao(doc, 'Observabilidade', 3);
    const problemas = [];
    if (!sec) problemas.push('falta "### 7. Observabilidade"');
    else {
      for (const f of ['Métricas', 'Logs', 'Tracing', 'Dashboards e alertas']) {
        const s = secao(doc, f, 4);
        if (!s || s.h.line < sec.ini || s.h.line >= sec.fim) problemas.push(`falta "#### ${f}"`);
      }
      if (bullets(sec, /^FDD-OBS-\d{2}$/).length === 0) problemas.push('nenhum "- **FDD-OBS-NN**"');
    }
    rep('DOC-FDD-05', problemas.length === 0, problemas.length ? problemas.join('; ') : 'métricas, logs e tracing presentes');
  }

  // 06
  {
    const sec = secao(doc, 'Fluxos detalhados', 3);
    const problemas = [];
    if (!sec) problemas.push('falta "### 4. Fluxos detalhados e diagramas"');
    else {
      const t = norm(sec.texto);
      for (const [nome, re] of [['outbox', /outbox/], ['worker', /worker/], ['retry/backoff', /retry|backoff/], ['DLQ/dead letter', /dlq|dead letter/]]) {
        if (!re.test(t)) problemas.push(`não menciona ${nome}`);
      }
      if (!/```mermaid/.test(sec.texto)) problemas.push('sem bloco mermaid');
      if (blocos(sec, /^FDD-FLX-\d{2}\b/, 4).length === 0) problemas.push('nenhum "#### FDD-FLX-NN"');
      if (!secao(doc, 'Arquivos a criar', 4) || criarDoFdd(doc).size === 0) problemas.push('sem tabela "Arquivos a criar" com caminhos "(a criar)"');
    }
    rep('DOC-FDD-06', problemas.length === 0, problemas.length ? resumo(problemas, 6) : 'outbox, worker, retry, DLQ, mermaid e tabela de arquivos a criar');
  }
}

// Caminhos listados na tabela "Arquivos a criar" do FDD (única fonte que autoriza caminho inexistente).
function criarDoFdd(doc) {
  const out = new Set();
  const sec = secao(doc, 'Arquivos a criar', 4);
  if (!sec) return out;
  for (const l of sec.texto.split(/\r?\n/)) {
    if (!/^\s*\|/.test(l) || !l.includes('(a criar)')) continue;
    for (const p of caminhosDe(l)) out.add(p);
  }
  return out;
}

// ------------------------------------------------------------------------ PRD

const IDS_PRD = ['DOC-PRD-01', 'DOC-PRD-02', 'DOC-PRD-03', 'DOC-PRD-04', 'DOC-PRD-05'];

function checkPrd() {
  const doc = lerDoc('docs/PRD.md');
  if (!doc) return IDS_PRD.forEach((id) => rep(id, false, 'docs/PRD.md não encontrado'));

  // 01
  {
    const problemas = [];
    if (!doc.headings.some((h) => /^PRD:\s*\S/.test(h.title))) problemas.push('falta o cabeçalho "### PRD: ..."');
    for (const f of ['Resumo e contexto', 'Problema e motivação', 'Público-alvo e cenários de uso', 'Objetivos e métricas', 'Escopo', 'Requisitos funcionais', 'Requisitos não funcionais', 'Decisões e trade-offs', 'Dependências', 'Riscos e mitigação', 'Critérios de aceitação', 'testes e validação']) {
      if (!secao(doc, f, 3)) problemas.push(`falta "### ${f}"`);
    }
    rep('DOC-PRD-01', problemas.length === 0, problemas.length ? resumo(problemas, 6) : 'cabeçalho e 12 seções presentes');
  }

  // 02
  {
    const sec = secao(doc, 'Requisitos funcionais', 3);
    const bl = blocos(sec, /^PRD-FR-\d{2}\b/, 4);
    const problemas = [];
    if (bl.length < 8) problemas.push(`${bl.length} requisitos (mínimo 8)`);
    else if (!sequencial(bl.map((b) => b.id))) problemas.push('numeração com lacuna');
    for (const b of bl) {
      const f = fonte(b.texto);
      if (f.reais.length === 0) problemas.push(`${b.id} sem Fonte com [hh:mm] Nome real`);
      if (f.falsas.length) problemas.push(`${b.id} cita fala inexistente ${resumo(f.falsas, 2)}`);
    }
    rep('DOC-PRD-02', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${bl.length} requisitos com fonte real`);
  }

  // 03
  {
    const sec = secao(doc, 'Objetivos e métricas', 3);
    const linhas = sec ? linhasTabela(sec.texto).filter((c) => /^PRD-OBJ-\d{2}$/.test(semCrase(c[0] ?? '').replace(/\*/g, ''))) : [];
    const meta = /\d[\d.,]*\s*(?:%|(?:ms|s|min|h|kb|mb|segundos?|minutos?|horas?|dias?|tentativas?|retentativas?|vezes)(?![\p{L}\p{N}]))/iu;
    const boas = linhas.filter((c) => meta.test(c[3] ?? '') && citacoes(c[4] ?? '').reais.length > 0);
    const ok = boas.length >= 1;
    rep('DOC-PRD-03', ok, ok ? `${boas.length} objetivos com meta numérica e fonte real` : `${linhas.length} objetivos PRD-OBJ-NN; nenhum com número e unidade na Meta e fonte real`);
  }

  // 04
  {
    const sec = secao(doc, 'Fora de escopo', 4);
    const bl = bullets(sec, /^PRD-OOS-\d{2}$/);
    const problemas = [];
    if (bl.length < 2) problemas.push(`${bl.length} itens (mínimo 2)`);
    for (const b of bl) {
      const c = citacoes(b.texto);
      if (c.reais.length === 0) problemas.push(`${b.id} sem [hh:mm] Nome real`);
      if (c.falsas.length) problemas.push(`${b.id} cita fala inexistente ${resumo(c.falsas, 2)}`);
    }
    if (!bl.some((b) => /e-?mail/i.test(b.texto) && b.texto.includes('[09:37] Larissa'))) problemas.push('falta e-mail de alerta com [09:37] Larissa');
    if (!bl.some((b) => /dashboard/i.test(b.texto) && b.texto.includes('[09:40] Larissa'))) problemas.push('falta dashboard com [09:40] Larissa');
    rep('DOC-PRD-04', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${bl.length} itens fora de escopo com fonte real`);
  }

  // 05
  {
    const sec = secao(doc, 'Riscos e mitigação', 3);
    const bl = blocos(sec, /^PRD-RISK-\d{2}\b/, 4);
    const problemas = [];
    if (bl.length < 2) problemas.push(`${bl.length} riscos (mínimo 2)`);
    for (const b of bl) {
      for (const c of ['Probabilidade', 'Impacto', 'Mitigação']) {
        if (!new RegExp(`\\*\\*${c}:\\*\\*`, 'i').test(b.texto)) problemas.push(`${b.id} sem "**${c}:**"`);
      }
    }
    rep('DOC-PRD-05', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${bl.length} riscos completos`);
  }
}

// -------------------------------------------------------------------- TRACKER

const IDS_TRK = ['DOC-TRK-01', 'DOC-TRK-02', 'DOC-TRK-03', 'DOC-TRK-04'];
const CABECALHO_TRK = '| ID | Documento | Tipo | Conteúdo (resumo) | Fonte | Localização |';

function linhasTracker(texto) {
  const ls = texto.split(/\r?\n/);
  const i = ls.findIndex((l) => l.trim() === CABECALHO_TRK);
  if (i < 0) return null;
  const out = [];
  for (let k = i + 1; k < ls.length; k++) {
    if (!/^\s*\|/.test(ls[k])) {
      if (out.length > 0 || ls[k].trim() !== '') break;
      continue;
    }
    if (/^\s*\|[\s:|-]+\|\s*$/.test(ls[k])) continue;
    out.push({ cel: celulas(ls[k]), n: k + 1 });
  }
  return out;
}

function checkTracker() {
  const texto = lerArquivo('docs/TRACKER.md');
  if (texto === null) return IDS_TRK.forEach((id) => rep(id, false, 'docs/TRACKER.md não encontrado'));
  const linhas = linhasTracker(texto);

  // 01
  {
    const problemas = [];
    if (!linhas) problemas.push(`falta o cabeçalho exato "${CABECALHO_TRK}"`);
    else {
      const ids = new Set();
      for (const { cel, n } of linhas) {
        if (cel.length !== 6) {
          problemas.push(`linha ${n} com ${cel.length} colunas (esperado 6)`);
          continue;
        }
        const id = semCrase(cel[0]);
        if (ids.has(id)) problemas.push(`linha ${n}: ID repetido ${id}`);
        ids.add(id);
        if (!['TRANSCRICAO', 'CODIGO'].includes(cel[4])) problemas.push(`linha ${n}: Fonte "${cel[4]}" fora de TRANSCRICAO|CODIGO`);
        const d = semCrase(cel[1]);
        if (!(existe(d) || existe(`docs/${d}`))) problemas.push(`linha ${n}: Documento inexistente ${d}`);
      }
      if (linhas.length === 0) problemas.push('tabela sem linhas');
    }
    rep('DOC-TRK-01', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${linhas.length} linhas no formato`);
  }

  const validas = (linhas ?? []).filter((l) => l.cel.length === 6);

  // 02
  {
    const problemas = [];
    const tr = validas.filter((l) => l.cel[4] === 'TRANSCRICAO');
    const pct = validas.length ? (tr.length / validas.length) * 100 : 0;
    if (validas.length === 0) problemas.push('sem linhas para avaliar');
    else if (pct < 70) problemas.push(`${pct.toFixed(0)}% de linhas TRANSCRICAO (mínimo 70%)`);
    for (const { cel, n } of tr) {
      const c = citacoes(cel[5]);
      if (c.reais.length + c.falsas.length === 0) problemas.push(`linha ${n} sem [hh:mm] Nome`);
      if (c.falsas.length) problemas.push(`linha ${n}: fala inexistente ${resumo(c.falsas, 2)}`);
    }
    rep('DOC-TRK-02', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${tr.length} linhas TRANSCRICAO (${pct.toFixed(0)}%) com falas reais`);
  }

  // 03
  {
    const cod = validas.filter((l) => l.cel[4] === 'CODIGO');
    const problemas = [];
    if (cod.length < 5) problemas.push(`${cod.length} linhas CODIGO (mínimo 5)`);
    for (const { cel, n } of cod) {
      const p = semCrase(cel[5]);
      if (!existe(p)) problemas.push(`linha ${n}: caminho inexistente ${p}`);
    }
    rep('DOC-TRK-03', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `${cod.length} linhas CODIGO com caminho real`);
  }

  // 04
  {
    const problemas = [];
    const visiveis = new Set();
    for (const f of ['docs/PRD.md', 'docs/RFC.md', 'docs/FDD.md']) {
      const d = lerDoc(f);
      if (!d) continue;
      const corpo = d.linhas.filter((_, i) => !d.cerca[i]).join('\n');
      for (const m of corpo.matchAll(/\b(?:PRD|RFC|FDD)-[A-Z]+-\d{2}\b/g)) visiveis.add(m[0]);
    }
    const nasLinhas = new Set(validas.map((l) => semCrase(l.cel[0]).replace(/\*/g, '')));
    const sem = [...visiveis].filter((id) => !nasLinhas.has(id));
    const cobertura = visiveis.size ? ((visiveis.size - sem.length) / visiveis.size) * 100 : 0;
    if (visiveis.size === 0) problemas.push('nenhum ID visível em PRD, RFC ou FDD');
    else if (cobertura < 80) problemas.push(`cobertura ${cobertura.toFixed(0)}% (mínimo 80%); sem linha: ${resumo(sem, 8)}`);
    const { validos } = carregarAdrs();
    if (validos.length === 0) problemas.push('nenhum ADR para cruzar');
    for (const nome of validos) {
      const num = ADR_ARQ.exec(nome)[1];
      const tem = validas.some((l) => semCrase(l.cel[0]).startsWith(`ADR-${num}`) && semCrase(l.cel[1]).endsWith(nome));
      if (!tem) problemas.push(`ADR-${num} sem linha no TRACKER`);
    }
    rep('DOC-TRK-04', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `cobertura ${cobertura.toFixed(0)}% de ${visiveis.size} IDs${sem.length ? `; sem linha: ${resumo(sem, 8)}` : ''}`);
  }
}

// ---------------------------------------------------------------------- README

const IDS_RDM = ['DOC-RDM-01', 'DOC-RDM-02'];

function checkReadme() {
  const doc = lerDoc('README.md');
  if (!doc) return IDS_RDM.forEach((id) => rep(id, false, 'README.md não encontrado'));

  {
    const problemas = [];
    for (const f of ['Sobre o desafio', 'Ferramentas de IA utilizadas', 'Workflow adotado', 'Prompts customizados', 'Iterações e ajustes', 'Como navegar a entrega']) {
      if (!secao(doc, f, 2)) problemas.push(`falta "## ${f}"`);
    }
    rep('DOC-RDM-01', problemas.length === 0, problemas.length ? resumo(problemas, 6) : '6 seções presentes');
  }

  {
    const problemas = [];
    const ferr = secao(doc, 'Ferramentas de IA utilizadas', 2);
    if (!ferr || ferr.texto.trim() === '') problemas.push('seção de ferramentas vazia');
    const prompts = secao(doc, 'Prompts customizados', 2);
    const cercas = Math.floor(prompts ? doc.linhas.slice(prompts.ini, prompts.fim).filter((l) => /^\s*```/.test(l)).length / 2 : 0);
    if (cercas < 2) problemas.push(`${cercas} blocos de código em Prompts customizados (mínimo 2)`);
    const iter = blocos(secao(doc, 'Iterações e ajustes', 2), /^Itera[çc][ãa]o\s+\d+\s*:/i, 3);
    if (iter.length < 2) problemas.push(`${iter.length} iterações "### Iteração N: título" (mínimo 2)`);
    if (/[A-Za-z]:[\\/](?:Users|git|dev)|\/Users\/|\/home\/|\\Users\\/.test(doc.texto)) problemas.push('contém caminho absoluto local');
    if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(doc.texto)) problemas.push('contém e-mail (dado pessoal)');
    rep('DOC-RDM-02', problemas.length === 0, problemas.length ? resumo(problemas, 5) : 'ferramenta, prompts e iterações presentes');
  }
}

// ----------------------------------------------------------------- integridade

const TERMOS_DESCARTADOS = [
  /e-?mail/i, /dashboard/i, /painel/i, /rate limit/i, /arquivamento/i, /múltiplos workers/i, /multi-worker/i,
  /exactly-once/i, /3 tentativas/i, /três tentativas/i, /retry indefinido/i,
];

function checkIntegridade() {
  const arquivos = entregaveis();

  // 01
  {
    const fdd = lerDoc('docs/FDD.md');
    const autorizados = fdd ? criarDoFdd(fdd) : new Set();
    const problemas = [];
    for (const f of arquivos) {
      const linhas = lerDoc(f)?.linhas ?? [];
      linhas.forEach((l, i) => {
        for (const p of caminhosDe(l)) {
          if (existe(p)) continue;
          if (!l.includes('(a criar)')) problemas.push(`${f}:${i + 1} ${p} inexistente sem "(a criar)"`);
          else if (!autorizados.has(p)) problemas.push(`${f}:${i + 1} ${p} "(a criar)" fora da tabela "Arquivos a criar" do FDD`);
        }
      });
    }
    rep('DOC-INT-01', problemas.length === 0, problemas.length ? resumo(problemas, 5) : `caminhos conferidos em ${arquivos.length} arquivos`);
  }

  // 02: termos descartados só valem dentro das seções de requisito e de aceite
  {
    const alvos = [['docs/PRD.md', 'Requisitos funcionais', 3], ['docs/PRD.md', 'Critérios de aceitação', 3], ['docs/FDD.md', 'Critérios de aceite técnicos', 3]];
    const problemas = [];
    for (const [f, frase, nivel] of alvos) {
      const sec = secao(lerDoc(f), frase, nivel);
      if (!sec) continue;
      sec.texto.split(/\r?\n/).forEach((l, i) => {
        for (const re of TERMOS_DESCARTADOS) if (re.test(l)) problemas.push(`${f}:${sec.ini + i + 1} termo descartado /${re.source}/ em "${frase}"`);
      });
    }
    rep('DOC-INT-02', problemas.length === 0, problemas.length ? resumo(problemas, 5) : 'nenhum termo descartado nas seções de requisito e aceite');
  }

  // 03
  {
    const { validos } = carregarAdrs();
    const fontes = ['docs/PRD.md', 'docs/FDD.md', ...validos.map((n) => `docs/adrs/${n}`)];
    const t = fontes.map((f) => lerDoc(f)?.texto ?? '').join('\n');
    const valores = [
      ['polling 2 s', /\b2\s?(?:s|segundos?)\b/i], ['timeout 10 s', /\b10\s?(?:s|segundos?)\b/i], ['64 KB', /\b64\s?KB\b/i], ['24 h', /\b24\s?(?:h|horas)\b/i],
      ['backoff 1m/5m/30m/2h/12h', /1\s?m[\s/,→>-]+5\s?m[\s/,→>-]+30\s?m[\s/,→>-]+2\s?h[\s/,→>-]+12\s?h/i], ['HMAC-SHA256', /HMAC-SHA256/i],
      ['X-Event-Id', /X-Event-Id/], ['X-Signature', /X-Signature/], ['X-Timestamp', /X-Timestamp/], ['X-Webhook-Id', /X-Webhook-Id/],
    ];
    const faltam = valores.filter(([, re]) => !re.test(t)).map(([k]) => k);
    rep('DOC-INT-03', faltam.length === 0, faltam.length ? `valores ausentes em PRD, FDD e ADRs: ${faltam.join(', ')}` : 'valores técnicos presentes');
  }

  // 04: o travessão só é aceito dentro de bloco cercado (prompts reais citados)
  {
    const problemas = [];
    for (const f of arquivos) {
      const d = lerDoc(f);
      d.linhas.forEach((l, i) => {
        if (!d.cerca[i] && l.includes('—')) problemas.push(`${f}:${i + 1}`);
      });
    }
    rep('DOC-INT-04', problemas.length === 0, problemas.length ? `travessão em ${resumo(problemas, 6)}` : 'sem travessão fora de bloco cercado');
  }

  // 05: o README fica de fora porque narra de propósito um exemplo inexistente
  {
    const problemas = [];
    for (const f of arquivos.filter((a) => a.startsWith('docs/'))) {
      const c = citacoes(lerDoc(f)?.texto ?? '');
      for (const k of new Set(c.falsas)) problemas.push(`${f} ${k}`);
    }
    rep('DOC-INT-05', problemas.length === 0, problemas.length ? `falas inexistentes: ${resumo(problemas, 5)}` : 'todos os [hh:mm] Nome de docs/ existem na transcrição');
  }

  // 06: depende do git, que este script não lê; a verificação "integridade" do contrato cobre
  resultados.push({ id: 'DOC-INT-06', ok: null, msg: 'não avaliado aqui: conferido pela verificação de integridade do contrato (git diff contra main)' });
}

// ------------------------------------------------------------------------ main

function main() {
  if (!existe('TRANSCRICAO.md')) {
    console.error(`TRANSCRICAO.md não encontrado em ${ROOT}`);
    process.exit(2);
  }
  const mapa = { adr: checkAdrs, rfc: checkRfc, fdd: checkFdd, prd: checkPrd, tracker: checkTracker, readme: checkReadme, integridade: checkIntegridade };
  for (const g of GRUPOS) if (ONLY.includes(g)) mapa[g]();

  for (const r of resultados) console.log(`${r.ok === null ? 'SKIP' : r.ok ? 'PASS' : 'FAIL'} ${r.id} ${r.msg}`);
  const avaliados = resultados.filter((r) => r.ok !== null);
  const falhas = avaliados.filter((r) => !r.ok).length;
  console.log(`Total: ${avaliados.length} checagens, ${avaliados.length - falhas} PASS, ${falhas} FAIL`);
  process.exit(falhas > 0 ? 1 : 0);
}

main();
