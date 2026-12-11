import { pintarObras } from './obras.js';

// Menú del móvil
const boton = document.querySelector('.abrir-menu');
const menu = document.getElementById('menu');
boton?.addEventListener('click', () => {
  const abierto = menu.classList.toggle('abierto');
  boton.setAttribute('aria-expanded', abierto);
});

// Cabecera sólida al bajar
const cabecera = document.querySelector('.cabecera');
const fijarCabecera = () => cabecera.classList.toggle('solida', scrollY > 40 || !document.querySelector('.portada'));
addEventListener('scroll', fijarCabecera, { passive: true });
fijarCabecera();

// Titular palabra a palabra: cada palabra en <span class="palabra"><span style="--i">
document.querySelectorAll('.partido').forEach((h) => {
  h.setAttribute('aria-label', h.textContent.trim());
  let i = 0;
  const partir = (nodo) => {
    for (const hijo of [...nodo.childNodes]) {
      if (hijo.nodeType === 1) { partir(hijo); continue; }
      const frag = document.createDocumentFragment();
      for (const trozo of hijo.textContent.split(/(\s+)/)) {
        if (!trozo) continue;
        if (/^\s+$/.test(trozo)) { frag.append(' '); continue; }
        const fuera = document.createElement('span');
        fuera.className = 'palabra';
        fuera.setAttribute('aria-hidden', 'true');
        const dentro = document.createElement('span');
        dentro.style.setProperty('--i', i++);
        dentro.textContent = trozo;
        fuera.append(dentro);
        frag.append(fuera);
      }
      hijo.replaceWith(frag);
    }
  };
  partir(h);
});

// Carrusel de la portada: cambia solo cada 6 s; barras de avance y botón de pausa (WCAG 2.2.2)
const fotos = [...document.querySelectorAll('.fotos img')];
const control = document.querySelector('.control-carrusel');
if (fotos.length > 1 && control) {
  const PAUSA = 6000;
  let actual = 0, temporizador, parado = false;
  const puntos = fotos.map((_, n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'punto';
    b.setAttribute('aria-label', `Foto ${n + 1} de ${fotos.length}`);
    b.append(document.createElement('span'));
    b.addEventListener('click', () => mostrar(n));
    control.insertBefore(b, control.lastElementChild);
    return b;
  });
  const mostrar = (n) => {
    fotos[actual].classList.remove('activa');
    puntos[actual].classList.remove('activo');
    actual = (n + fotos.length) % fotos.length;
    fotos[actual].classList.add('activa');
    // reinicia la barra aunque se pulse la misma
    puntos[actual].classList.remove('activo'); void puntos[actual].offsetWidth; puntos[actual].classList.add('activo');
    clearTimeout(temporizador);
    if (!parado) temporizador = setTimeout(() => mostrar(actual + 1), PAUSA);
  };
  control.style.setProperty('--pausa', `${PAUSA}ms`);
  const pausa = control.querySelector('.pausa');
  pausa.addEventListener('click', () => {
    parado = !parado;
    control.classList.toggle('parado', parado);
    pausa.textContent = parado ? '▶' : '❚❚';
    pausa.setAttribute('aria-label', parado ? 'Reanudar el carrusel de fotos' : 'Pausar el carrusel de fotos');
    parado ? clearTimeout(temporizador) : mostrar(actual + 1);
  });
  control.hidden = false;
  mostrar(0);
}

// «Más de N años»: años desde la fundación redondeados hacia abajo a 5 (46 → 45, 50 → 50)
document.querySelectorAll('[data-anos-desde]').forEach((el) => {
  el.textContent = Math.floor((new Date().getFullYear() - el.dataset.anosDesde) / 5) * 5;
});

// Contador de cifras de 0 al valor (idea de Count Up de react-bits)
document.querySelectorAll('[data-contar]').forEach((el) => { el.textContent = '0'; });
const contar = (el) => {
  // data-desde="AAAA": cuenta los años desde la fundación y se actualiza sola cada año
  const fin = el.dataset.desde ? new Date().getFullYear() - el.dataset.desde : +el.dataset.contar;
  const dur = 2200;
  let t0;
  const paso = (t) => {
    t0 ??= t;
    const p = Math.min((t - t0) / dur, 1);
    el.textContent = Math.round(fin * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(paso);
  };
  setTimeout(() => requestAnimationFrame(paso), 600); // después del titular
};

// Figuras de hairline: se cargan solo cuando se ven
const figura = async (el) => {
  const mod = await import('/js/vendor/hairline-0.5.1.js');
  mod[el.dataset.figura]?.(el, { play: true, theme: 'dark', intensity: 0.6 });
};

// Obras desde datos/obras.json, antes de enganchar animaciones, filtros y visor
await pintarObras();

// Aparecer al hacer scroll, con escalonado entre hermanos
document.querySelectorAll('.revelar').forEach((el) => {
  const hermanos = [...el.parentElement.children].filter((h) => h.classList.contains('revelar'));
  el.style.setProperty('--i', Math.min(hermanos.indexOf(el), 8));
});
document.querySelectorAll('[data-trazo]').forEach((el) => el.style.setProperty('--trazo', 0));

const vista = new IntersectionObserver((entradas) => {
  for (const e of entradas) {
    if (!e.isIntersecting) continue;
    const el = e.target;
    vista.unobserve(el);
    if (el.classList.contains('revelar')) el.classList.add('visible');
    if (el.dataset.contar) contar(el);
    if (el.dataset.figura) figura(el);
    if (el.hasAttribute('data-trazo')) el.style.setProperty('--trazo', 1);
  }
}, { rootMargin: '0px 0px -10% 0px' });
document.querySelectorAll('.revelar, [data-contar], [data-figura], [data-trazo]').forEach((el) => vista.observe(el));

// Sectores: foto flotante que sigue al ratón con retardo suave
const filas = document.querySelectorAll('.sectores a');
if (filas.length && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const flotante = document.createElement('div');
  flotante.className = 'vista-sector';
  flotante.setAttribute('aria-hidden', 'true');
  const imgs = [...filas].map((a) => {
    const img = document.createElement('img');
    img.src = a.querySelector('img').src;
    img.alt = '';
    flotante.append(img);
    return img;
  });
  document.body.append(flotante);
  let x = 0, y = 0, vx = 0, vy = 0, anim;
  const mover = () => {
    vx += (x - vx) * 0.14;
    vy += (y - vy) * 0.14;
    flotante.style.transform = `translate(${vx + 24}px, ${vy - 120}px)`;
    anim = requestAnimationFrame(mover);
  };
  filas.forEach((a, n) => {
    a.addEventListener('pointerenter', (ev) => {
      if (!flotante.classList.contains('visible')) { vx = x = ev.clientX; vy = y = ev.clientY; }
      imgs.forEach((img, m) => img.classList.toggle('activa', m === n));
      flotante.classList.add('visible');
      cancelAnimationFrame(anim); mover();
    });
    a.addEventListener('pointermove', (ev) => { x = ev.clientX; y = ev.clientY; });
  });
  document.querySelector('.sectores').addEventListener('pointerleave', () => {
    flotante.classList.remove('visible');
    setTimeout(() => cancelAnimationFrame(anim), 400);
  });
}

// Proyectos: filtro por sector
const botonesFiltro = document.querySelectorAll('[data-filtro]');
botonesFiltro.forEach((b) => b.addEventListener('click', () => {
  botonesFiltro.forEach((o) => o.setAttribute('aria-pressed', o === b));
  document.querySelectorAll('.proyecto').forEach((p) => {
    p.hidden = !!b.dataset.filtro && p.dataset.categoria !== b.dataset.filtro;
  });
}));

// Proyectos: visor de fotos con <dialog>
const visor = document.querySelector('.visor');
if (visor) {
  const grande = visor.querySelector('img');
  document.querySelectorAll('.galeria button').forEach((b) => b.addEventListener('click', () => {
    const img = b.querySelector('img');
    grande.src = b.dataset.grande || img.src;
    grande.alt = img.alt;
    visor.showModal();
  }));
  visor.querySelector('.cerrar').addEventListener('click', () => visor.close());
  visor.addEventListener('click', (ev) => { if (ev.target === visor) visor.close(); });
}

// Foco de luz que sigue al ratón en las tarjetas
document.querySelectorAll('.tarjeta').forEach((t) => {
  t.addEventListener('pointermove', (ev) => {
    const r = t.getBoundingClientRect();
    t.style.setProperty('--x', `${ev.clientX - r.left}px`);
    t.style.setProperty('--y', `${ev.clientY - r.top}px`);
  });
});
