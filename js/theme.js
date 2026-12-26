// theme.js — temas (lidos de js/temas.json), painel de escolha e transição suave entre páginas.

const TEMA_KEY = 'to_entediado_theme';
const TEMA_CACHE = 'to_entediado_theme_cache';
let TEMAS = [];        // temas já resolvidos (com herança) e validados
let PADRAO = null;
let temaAtual = null;

// ---------- leitura e herança ----------
function resolverTema(brutos, id, visitados = []) {
  const t = brutos.find(x => x.id === id);
  if (!t || visitados.includes(id)) return null;
  const base = t.herda ? resolverTema(brutos, t.herda, [...visitados, id]) : null;
  return { ...(base || {}), ...t, cores: { ...(base?.cores), ...t.cores }, imagens: { ...(base?.imagens), ...t.imagens } };
}

function validarCores(t) {
  for (const [k, v] of Object.entries(t.cores)) {
    if (!CSS.supports('color', v)) { console.warn(`[tema ${t.id}] cor inválida em "${k}": ${v}`); delete t.cores[k]; }
  }
  return t;
}

async function carregarTemas() {
  try {
    // Evita receber uma versão antiga do JSON
    const url = new URL('js/temas.json', document.baseURI);
    url.searchParams.set('_v', Date.now());

    const resposta = await fetch(url, {
      cache: 'no-store'
    });

    if (!resposta.ok) {
      throw new Error(`HTTP ${resposta.status}`);
    }

    const dados = await resposta.json();

    if (!Array.isArray(dados.temas)) {
      throw new Error('Estrutura inválida: "temas" não é uma lista.');
    }

    const brutos = dados.temas;

    PADRAO = dados.padrao;

    TEMAS = brutos
      .map(t => {
        try {
          return resolverTema(brutos, t.id);
        } catch (e) {
          console.warn(`[tema ${t.id}] erro ao resolver:`, e);
          return null;
        }
      })
      .filter(Boolean)
      .map(validarCores);

    console.log(
      `[temas] ${TEMAS.length} temas carregados:`,
      TEMAS.map(t => t.id)
    );

  } catch (e) {
    console.warn(
      '[temas] Não consegui carregar js/temas.json:',
      e
    );
  }
}

function idEscolhido() {
  let id = new URLSearchParams(location.search).get('tema') || localStorage.getItem(TEMA_KEY);
  if (id === 'light') id = 'claro'; else if (id === 'dark') id = 'escuro';
  return id;
}

// ---------- aplicar ----------
const urlAbs = (p) => new URL(p, document.baseURI).href;

function aplicarImagens(t) {
  const img = t.imagens || {};

  let fundo = document.getElementById('temaFundo');
  if (img.fundo?.arquivo) {
    if (!fundo) { fundo = document.createElement('div'); fundo.id = 'temaFundo'; document.body.prepend(fundo); }
    const p = img.fundo.pelicula ?? 0.5;
    const cor = t.tipo === 'claro' ? '255,255,255' : '0,0,0';
    fundo.style.backgroundImage = `linear-gradient(rgba(${cor},${p}),rgba(${cor},${p})), url("${urlAbs(img.fundo.arquivo)}")`;
  } else if (fundo) fundo.remove();


  document.querySelectorAll('.site-title').forEach(el => {
    const textoOriginal = el.dataset.textoOriginal || el.textContent.trim() || 'Tô Entediado';
    el.dataset.textoOriginal = textoOriginal;
    const tit = img.titulo;
    if (tit?.arquivo) {
      const local = el.dataset.local || 'home';
      const largura = Number(tit['largura-' + local]);
      const altura = Number(tit['altura-' + local]);
      const i = document.createElement('img');
      i.alt = textoOriginal;
      // sempre proporcional e nunca mais largo que o espaço disponível (senão vaza e descentraliza)
      i.style.cssText = 'display:block;margin:0 auto;height:auto;max-width:100%;';
      if (largura > 0) i.style.width = largura + 'px';
      else if (altura > 0) i.addEventListener('load', () => {
        i.style.width = Math.round(altura * i.naturalWidth / i.naturalHeight) + 'px';
      });
      i.src = urlAbs(tit.arquivo);
      el.style.display = 'inline-block';
      el.style.maxWidth = '100%';
      el.replaceChildren(i);
    } else {
      el.replaceChildren(document.createTextNode(textoOriginal));
      el.style.removeProperty('display');
      el.style.removeProperty('max-width');
    }
  });

  const m = img.moldura, f = document.querySelector('.page-frame');
  if (f) {
    if (m?.arquivo) {
      const larg = m.largura || 28;
      f.style.borderWidth = larg + 'px';
      f.style.borderImage = `url("${urlAbs(m.arquivo)}") ${m.corte || 30} / ${larg}px ${m.repeticao || 'stretch'}`;
    } else { f.style.borderWidth = ''; f.style.borderImage = ''; }
  }
}

function aplicarTema(t, salvar) {
  const root = document.documentElement;
  [...root.style].filter(p => p.startsWith('--')).forEach(p => root.style.removeProperty(p));
  const vars = {};
  for (const [k, v] of Object.entries(t.cores)) vars['--color-' + k] = v;
  for (const [p, v] of Object.entries(vars)) root.style.setProperty(p, v);
  root.style.colorScheme = t.tipo === 'claro' ? 'light' : 'dark';
  root.dataset.tema = t.id;
  temaAtual = t;
  aplicarImagens(t);
  const previa = new URLSearchParams(location.search).has('tema');
  if (salvar) localStorage.setItem(TEMA_KEY, t.id);
  if (salvar || !previa) {
    const fundoCache = t.imagens?.fundo?.arquivo
      ? {
          arquivo: t.imagens.fundo.arquivo,
          pelicula: t.imagens.fundo.pelicula ?? 0.5
        }
      : null;
    const tituloCache = t.imagens?.titulo?.arquivo
      ? { ...t.imagens.titulo }
      : null;

    localStorage.setItem(TEMA_CACHE, JSON.stringify({
      id: t.id,
      vars,
      tipo: t.tipo,
      fundo: fundoCache,
        titulo: tituloCache
    }));
  }
  atualizarBotaoTema();
  marcarTemaAtivo();
}

function atualizarBotaoTema() {
  const btn = document.getElementById('themeToggle');
  if (!btn || !temaAtual) return;
  btn.textContent = temaAtual.icone || '🎨';
  btn.setAttribute('aria-label', 'Escolher tema (atual: ' + (temaAtual.nome || temaAtual.id) + ')');
}

// ---------- painel de escolha ----------
function montarPainelTemas() {
  const ov = document.createElement('div');
  ov.id = 'temaOverlay';
  ov.className = 'hidden fixed inset-0 bg-black/70 backdrop-blur-sm z-[70] flex items-center justify-center p-4';
  ov.innerHTML = `<div class="rounded-xl max-w-lg w-full p-6 relative max-h-[85vh] overflow-y-auto" style="background: var(--color-surface);">
      <button id="temaClose" class="absolute top-3 right-3 theme-toggle w-8 h-8" type="button">✕</button>
      <h3 class="font-display text-2xl tracking-wide mb-3">Escolher tema</h3>
      <div id="temaLista" class="grid grid-cols-2 gap-3"></div>
    </div>`;
  document.body.appendChild(ov);
  const fechar = () => ov.classList.add('hidden');
  document.getElementById('temaClose').addEventListener('click', fechar);
  ov.addEventListener('click', (e) => { if (e.target === ov) fechar(); });
}

function renderizarListaTemas() {
  const lista = document.getElementById('temaLista');
  if (!lista) return;
  lista.replaceChildren();
  if (!TEMAS.length) { lista.textContent = 'Nenhum tema disponível no momento.'; return; }
  TEMAS.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tema-card';
    b.dataset.id = t.id;
    const c = t.cores;
    const prev = document.createElement('span');
    prev.className = 'tema-previa';
    prev.style.background = c.bg;
    prev.style.color = c.text;
    if (t.imagens?.fundo?.arquivo) {
      prev.style.backgroundImage = `url("${urlAbs(t.imagens.fundo.arquivo)}")`;
      prev.style.backgroundSize = 'cover';
    }
    prev.innerHTML = '<b>Aa</b><i></i><i></i>';
    prev.children[1].style.background = c.surface;
    prev.children[2].style.background = c.accent;
    const nome = document.createElement('span');
    nome.className = 'tema-nome';
    nome.textContent = (t.icone || '🎨') + ' ' + (t.nome || t.id);
    b.append(prev, nome);
    b.addEventListener('click', () => aplicarTema(t, true));
    lista.appendChild(b);
  });
  marcarTemaAtivo();
}

function marcarTemaAtivo() {
  document.querySelectorAll('#temaLista .tema-card').forEach(b =>
    b.setAttribute('aria-current', String(!!temaAtual && b.dataset.id === temaAtual.id)));
}

// navega pra outra página com uma pequena transição de fade
function navigateWithFade(url) {
  document.body.classList.add('fading-out');
  setTimeout(() => { window.location.href = url; }, 280);
}

document.addEventListener('DOMContentLoaded', async () => {
  montarPainelTemas();
  const themeBtn = document.getElementById('themeToggle');
  if (themeBtn) themeBtn.addEventListener('click', () => document.getElementById('temaOverlay').classList.remove('hidden'));

  const infoBtn = document.getElementById('infoToggle');
  const infoOverlay = document.getElementById('infoOverlay');
  if (infoBtn && infoOverlay) {
    infoBtn.addEventListener('click', () => {
      document.getElementById('infoText').textContent = (typeof INFO_TEXT !== 'undefined' && INFO_TEXT) ? INFO_TEXT : 'Ainda sem descrição pra essa página.';
      infoOverlay.classList.remove('hidden');
    });
    document.getElementById('infoClose').addEventListener('click', () => infoOverlay.classList.add('hidden'));
    infoOverlay.addEventListener('click', (e) => {
      if (e.target.id === 'infoOverlay') infoOverlay.classList.add('hidden');
    });
  }

  // fade-in ao carregar
  requestAnimationFrame(() => {
    document.body.classList.add('loaded');
  });

  // intercepta links internos marcados com data-fade-link pra aplicar a transição
  document.querySelectorAll('[data-fade-link]').forEach(el => {
    el.addEventListener('click', (e) => {
      const href = el.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      e.preventDefault();
      navigateWithFade(href);
    });
  });

  await carregarTemas();
  renderizarListaTemas();
  const id = idEscolhido();
  const t = TEMAS.find(x => x.id === id) || TEMAS.find(x => x.id === PADRAO) || TEMAS[0];
  if (t) aplicarTema(t, false);
});
