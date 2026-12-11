// Obras desde /datos/obras.json (lo edita el gerente en Pages CMS).
// Lo que viene del JSON se trata como dato: solo textContent y rutas de imagen comprobadas, nunca innerHTML.

const SECTORES = ['Reformas', 'Viviendas y promociones', 'Obra nueva', 'Hostelería', 'Industria', 'Centros educativos', 'Sector sanitario', 'Parkings'];
const RUTA_OK = /^\/img\/[\p{L}\p{N}_\-./]+\.(webp|jpe?g|png)$/iu;
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

export const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'obra';

// Las fotos se sirven redimensionadas por el Image CDN de Netlify; en local, tal cual.
const foto = (ruta, ancho) => LOCAL ? ruta : `/.netlify/images?url=${encodeURIComponent(ruta)}&w=${ancho}&fm=webp&q=75`;

export const limpiar = (lista) => {
  if (!Array.isArray(lista)) return [];
  const usados = new Set();
  return lista
    .filter((o) => o && o.publicada !== false && typeof o.titulo === 'string' && o.titulo.trim())
    .map((o) => {
      const fotos = (Array.isArray(o.fotos) ? o.fotos : [o.fotos]).filter((r) => typeof r === 'string' && RUTA_OK.test(r) && !r.includes('..'));
      let id = slug(o.titulo), n = 2;
      while (usados.has(id)) id = `${slug(o.titulo)}-${n++}`;
      usados.add(id);
      return {
        id,
        titulo: o.titulo.trim().slice(0, 80),
        sector: SECTORES.includes(o.sector) ? o.sector : 'Reformas',
        descripcion: typeof o.descripcion === 'string' ? o.descripcion.trim().slice(0, 300) : '',
        fotos,
      };
    })
    .filter((o) => o.fotos.length)
    .reverse(); // la última añadida, primero
};

const el = (tag, props = {}, ...hijos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...hijos);
  return e;
};
const imagen = (ruta, ancho, alt, lazy = true) => el('img', { src: foto(ruta, ancho), alt, width: 864, height: 864, loading: lazy ? 'lazy' : 'eager' });

const tarjeta = (o) => el('a', { className: 'tarjeta revelar', href: `/proyectos/#${o.id}` },
  imagen(o.fotos[0], 700, o.titulo),
  el('div', { className: 'pie-tarjeta' }, el('span', { textContent: o.sector }), el('h3', { textContent: o.titulo })));

const proyecto = (o) => el('article', { className: 'proyecto', id: o.id },
  el('header', {}, el('h2', { className: 'revelar', textContent: o.titulo }), el('span', { className: 'revelar', textContent: o.sector })),
  ...(o.descripcion ? [el('p', { className: 'apagado revelar', textContent: o.descripcion })] : []),
  el('div', { className: 'galeria' }, ...o.fotos.map((r, k) => {
    const b = el('button', { type: 'button', className: 'revelar' }, imagen(r, 500, `${o.titulo}, foto ${k + 1}`));
    b.dataset.grande = foto(r, 1600);
    b.setAttribute('aria-label', `Ampliar foto ${k + 1} de ${o.titulo}`);
    return b;
  })));

export async function pintarObras() {
  const portada = document.querySelector('[data-obras="portada"]');
  const lista = document.querySelector('[data-obras="lista"]');
  if (!portada && !lista) return;
  let obras;
  try {
    const r = await fetch('/datos/obras.json', { cache: 'no-cache' });
    obras = limpiar(await r.json());
  } catch { return; } // si falla, se queda lo que trae el HTML
  if (!obras.length) return;

  if (portada) portada.replaceChildren(...obras.slice(0, 6).map(tarjeta));

  if (lista) {
    const sectores = [...new Set(obras.map((o) => o.sector))];
    const filtros = document.querySelector('.filtros');
    filtros.replaceChildren(...['', ...sectores].map((s) => {
      const b = el('button', { type: 'button', textContent: s || 'Todos' });
      b.dataset.filtro = s;
      b.setAttribute('aria-pressed', String(!s));
      return b;
    }));
    lista.replaceChildren(...obras.map((o) => {
      const p = proyecto(o);
      p.dataset.categoria = o.sector;
      return p;
    }));
    if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }
}
