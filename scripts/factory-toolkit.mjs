#!/usr/bin/env node
// factory-toolkit: copia auditável de uma tag Git para factory-toolkit/ na raiz de um repositório de destino.
//   node scripts/factory-toolkit.mjs copy   --source <repo> --dest <raiz>/factory-toolkit --manifest <arquivo> [--tag v2.9.2]
//   node scripts/factory-toolkit.mjs verify --source <repo> --dest <raiz>/factory-toolkit --manifest <arquivo> [--tag v2.9.2]
// Lista fechada: o manifesto da auditoria (--manifest) classifica cada caminho do snapshot da tag.
// A fonte só é lida com git rev-parse, ls-tree e cat-file; nada dela é executado.
// Sem --no-verify: hooks do destino rodam e, se recusarem, a operação falha.

import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, posix, resolve } from "node:path";

const NOME = "factory-toolkit";
const TAG_PADRAO = "v2.9.2";
const OPCOES = ["source", "dest", "tag", "manifest"];
const USO = `uso: factory-toolkit.mjs (copy|verify) --source <repo> --dest <raiz>/${NOME} --manifest <arquivo> [--tag vX.Y.Z]`;
const CHAVES_MANIFESTO = ["commit", "contagem_snapshot", "exclusoes", "inclusoes", "versao"];
const CHAVES_REGRA = ["motivo", "padrao"];
// Commit do destino com identidade da ferramenta: não usa a do usuário nem assina.
const IDENTIDADE = ["-c", "user.name=factory-toolkit", "-c", "user.email=factory-toolkit@invalid", "-c", "commit.gpgsign=false"];

const lst = (caminho) => lstatSync(caminho, { throwIfNoEntry: false });

function fechado(objeto, chaves, nome) {
  if (!objeto || typeof objeto !== "object" || Array.isArray(objeto)) throw new Error(`${nome} precisa ser objeto`);
  if (Object.keys(objeto).sort().join(",") !== [...chaves].sort().join(","))
    throw new Error(`${nome}: campos precisam ser exatamente ${chaves.join(", ")}`);
}

function git(cwd, args, encoding = "utf8") {
  return execFileSync("git", args, { cwd, encoding, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1024 ** 3 });
}

// Padrão: "**" casa tudo; "pasta/" casa o que está dentro; sem "/" final casa só o caminho exato.
const casa = (padrao, caminho) => padrao === "**" || (padrao.endsWith("/") ? caminho.startsWith(padrao) : caminho === padrao);

function regra(r, nome) {
  fechado(r, CHAVES_REGRA, `manifesto: ${nome}`);
  if (typeof r.padrao !== "string" || !r.padrao || r.padrao.startsWith("/")) throw new Error(`manifesto: ${nome} com padrão inválido`);
  if (typeof r.motivo !== "string" || !r.motivo.trim()) throw new Error(`manifesto: ${nome} sem motivo: ${r.padrao}`);
  return { padrao: r.padrao, motivo: r.motivo.trim() };
}

function lerManifesto(arquivo) {
  let m;
  try {
    m = JSON.parse(readFileSync(arquivo, "utf8"));
  } catch {
    throw new Error(`manifesto ilegível: ${arquivo}`);
  }
  fechado(m, CHAVES_MANIFESTO, "manifesto");
  if (m.versao !== 1) throw new Error("manifesto: versao precisa ser 1");
  if (typeof m.commit !== "string" || !/^[0-9a-f]{40}$/.test(m.commit))
    throw new Error("manifesto: commit precisa ser SHA de 40 caracteres minúsculos");
  if (!Number.isInteger(m.contagem_snapshot) || m.contagem_snapshot < 1)
    throw new Error("manifesto: contagem_snapshot precisa ser inteiro positivo");
  if (!Array.isArray(m.inclusoes) || !Array.isArray(m.exclusoes)) throw new Error("manifesto: inclusoes e exclusoes precisam ser listas");
  return {
    commit: m.commit,
    contagem: m.contagem_snapshot,
    inclusoes: m.inclusoes.map((r) => regra(r, "inclusão")),
    exclusoes: m.exclusoes.map((r) => regra(r, "exclusão")),
  };
}

function caminhoSeguro(c) {
  if (c.startsWith("/") || c.split("/").some((p) => p === "" || p === "." || p === ".." || p === ".git"))
    throw new Error(`caminho inseguro na fonte: ${JSON.stringify(c)}`);
}

// Resolve a tag para o commit e classifica a árvore desse commit (não o worktree).
// Exclusão explícita prevalece; o restante cai na inclusão. Qualquer falha aborta antes de escrever.
function plano(fonte, tag, manifesto) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error(`tag inválida: ${tag} (esperado vX.Y.Z)`);
  const m = lerManifesto(manifesto);
  try {
    git(fonte, ["rev-parse", "--git-dir"]);
  } catch {
    throw new Error(`fonte não é um repositório Git: ${fonte}`);
  }
  let sha;
  try {
    sha = git(fonte, ["rev-parse", "--verify", "--quiet", `refs/tags/${tag}^{commit}`]).trim();
  } catch {
    throw new Error(`tag ausente na fonte: ${tag}`);
  }
  if (sha !== m.commit) throw new Error(`manifesto fixa ${m.commit}, mas ${tag} aponta para ${sha}`);

  const entradas = git(fonte, ["ls-tree", "-r", "-z", "--full-tree", sha])
    .split("\0")
    .filter(Boolean)
    .map((linha) => {
      const tab = linha.indexOf("\t");
      const [modo, tipo, oid] = linha.slice(0, tab).split(" ");
      const caminho = linha.slice(tab + 1);
      caminhoSeguro(caminho);
      return { modo, tipo, oid, caminho, copiar: false, motivo: "" };
    });

  if (entradas.length !== m.contagem)
    throw new Error(`snapshot tem ${entradas.length} entradas; manifesto declara ${m.contagem}`);
  for (const r of [...m.inclusoes, ...m.exclusoes])
    if (!entradas.some((e) => casa(r.padrao, e.caminho))) throw new Error(`padrão sem correspondência no snapshot: ${r.padrao}`);

  for (const e of entradas) {
    const exclusao = m.exclusoes.find((r) => casa(r.padrao, e.caminho));
    const inclusao = m.inclusoes.find((r) => casa(r.padrao, e.caminho));
    if (!exclusao && !inclusao) throw new Error(`caminho sem classificação: ${e.caminho}`);
    if (exclusao) {
      e.motivo = exclusao.motivo;
      continue;
    }
    if (e.modo !== "100644" && e.modo !== "100755")
      throw new Error(`link ou modo sem exclusão explícita: ${e.caminho} (${e.modo})`);
    e.copiar = true;
    e.motivo = inclusao.motivo;
  }
  return { sha, entradas };
}

// Destino: exatamente <raiz do Git>/factory-toolkit, sem link simbólico no caminho.
function destino(dest) {
  const alvo = resolve(dest);
  const pai = dirname(alvo);
  if (basename(alvo) !== NOME) throw new Error(`destino precisa ser a pasta ${NOME}/ na raiz do repositório: ${alvo}`);
  if (lst(pai)?.isSymbolicLink() || lst(alvo)?.isSymbolicLink())
    throw new Error(`destino com link simbólico no caminho: ${alvo}`);
  let raiz;
  try {
    raiz = realpathSync(git(pai, ["rev-parse", "--show-toplevel"]).trim());
  } catch {
    throw new Error(`destino precisa estar dentro de um repositório Git: ${alvo}`);
  }
  if (raiz !== realpathSync(pai)) throw new Error(`destino precisa estar na raiz do repositório Git: ${alvo}`);
  return { alvo, raiz };
}

function copia({ source, dest, tag, manifest }) {
  const { sha, entradas } = plano(source, tag, manifest);
  const { alvo, raiz } = destino(dest);
  if (lst(alvo)) throw new Error(`destino já existe (nada foi escrito): ${alvo}`);
  if (git(raiz, ["diff", "--cached", "--name-only"]).trim())
    throw new Error("destino com alterações no índice: faça commit ou limpe antes de copiar");
  const copiados = entradas.filter((e) => e.copiar);
  if (!copiados.length) throw new Error("roteiro sem nenhum arquivo incluído: nada a copiar");

  mkdirSync(alvo);
  try {
    for (const e of copiados) {
      const arquivo = join(alvo, e.caminho);
      mkdirSync(dirname(arquivo), { recursive: true });
      writeFileSync(arquivo, git(source, ["cat-file", "blob", e.oid], "buffer"), {
        flag: "wx",
        mode: e.modo === "100755" ? 0o755 : 0o644,
      });
    }
    // -f: arquivo ignorado pelo .gitignore do destino não pode sumir da cópia em silêncio.
    git(raiz, ["--literal-pathspecs", "add", "-f", "--", NOME]);
    git(raiz, [...IDENTIDADE, "commit", "-q", "-m", `factory-toolkit: cópia de ${tag} (${sha})`]);
  } catch (erro) {
    rmSync(alvo, { recursive: true, force: true });
    try {
      git(raiz, ["--literal-pathspecs", "reset", "-q", "--", NOME]);
    } catch {
      // Sem commit, o índice volta ao estado anterior; a falha original é a que importa.
    }
    throw erro;
  }

  const novo = git(raiz, ["rev-parse", "HEAD"]).trim();
  const linhas = [`factory-toolkit copy: ${tag} (${sha})`];
  for (const e of entradas) linhas.push(e.copiar ? `incluido ${e.caminho}` : `excluido ${e.caminho}: ${e.motivo}`);
  linhas.push(`roteiro fechado: ${copiados.length} incluídos, ${entradas.length - copiados.length} excluídos; commit no destino: ${novo}`);
  return linhas.join("\n");
}

function listar(raiz, rel) {
  return readdirSync(join(raiz, rel), { withFileTypes: true }).flatMap((d) => {
    const caminho = rel ? `${rel}/${d.name}` : d.name;
    return d.isDirectory() ? listar(raiz, caminho) : [caminho];
  });
}

function verifica({ source, dest, tag, manifest }) {
  const { sha, entradas } = plano(source, tag, manifest);
  const { alvo } = destino(dest);
  if (!lst(alvo)?.isDirectory()) throw new Error(`destino ausente: ${alvo}`);
  const esperados = new Map(entradas.filter((e) => e.copiar).map((e) => [e.caminho, e]));
  const reais = new Set(listar(alvo, ""));
  const problemas = [];
  for (const c of reais) if (!esperados.has(c)) problemas.push(`extra: ${c}`);
  for (const c of esperados.keys()) if (!reais.has(c)) problemas.push(`ausente: ${c}`);
  for (const [c, e] of esperados) {
    if (!reais.has(c)) continue;
    const arquivo = join(alvo, c);
    const conteudo = git(source, ["cat-file", "blob", e.oid], "buffer");
    if (!lst(arquivo).isFile() || !readFileSync(arquivo).equals(conteudo)) problemas.push(`alterado: ${c}`);
  }
  if (problemas.length) throw new Error(`verify falhou (${problemas.length}):\n${problemas.join("\n")}`);
  return `verify ok: ${tag} (${sha}) — ${esperados.size} arquivos idênticos`;
}

function opcoes(args) {
  const opts = { tag: TAG_PADRAO };
  for (let i = 0; i < args.length; i += 2) {
    const chave = args[i];
    const valor = args[i + 1];
    if (!chave?.startsWith("--") || !OPCOES.includes(chave.slice(2)) || valor === undefined || valor.startsWith("--"))
      throw new Error(USO);
    opts[chave.slice(2)] = valor;
  }
  if (!opts.source || !opts.dest || !opts.manifest) throw new Error(USO);
  return opts;
}

try {
  const [comando, ...resto] = process.argv.slice(2);
  if (comando !== "copy" && comando !== "verify") throw new Error(USO);
  const opts = opcoes(resto);
  console.log(comando === "copy" ? copia(opts) : verifica(opts));
} catch (erro) {
  console.error(`factory-toolkit: ${erro.message}`);
  process.exitCode = 1;
}
