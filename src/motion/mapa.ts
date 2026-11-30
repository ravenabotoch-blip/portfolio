// Mapa de atendimento: MapLibre GL com estilo próprio (tiles vetoriais do OpenFreeMap),
// carregado só quando a seção se aproxima. Até lá, imagem estática do mesmo mapa.
// Celular: o mapa não captura o scroll — só reage depois de um toque.
import type { StyleSpecification, Map as MlMap } from 'maplibre-gl';

interface Local { id: string; nome: string; endereco: string; lat: number; lng: number; flor: string }
interface Dados { zoom: number; tiles: string; locais: Local[] }

export function estiloMapa(tiles: string): StyleSpecification {
  const classe = (lista: string[]) => ['in', ['get', 'class'], ['literal', lista]] as unknown as never;
  return {
    version: 8,
    sources: { ofm: { type: 'vector', url: tiles } },
    layers: [
      { id: 'papel', type: 'background', paint: { 'background-color': '#F5F1EA' } },
      { id: 'verde', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: classe(['grass', 'wood', 'farmland', 'wetland']), paint: { 'fill-color': '#5FA777', 'fill-opacity': 0.07 } },
      { id: 'parques', type: 'fill', source: 'ofm', 'source-layer': 'park', paint: { 'fill-color': '#5FA777', 'fill-opacity': 0.1 } },
      { id: 'agua', type: 'fill', source: 'ofm', 'source-layer': 'water', paint: { 'fill-color': '#A9C4EC', 'fill-opacity': 0.55 } },
      { id: 'agua-borda', type: 'line', source: 'ofm', 'source-layer': 'water', paint: { 'line-color': '#A9C4EC', 'line-width': 1 } },
      { id: 'ruas-finas', type: 'line', source: 'ofm', 'source-layer': 'transportation', filter: classe(['minor', 'service']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#5FA777', 'line-opacity': 0.7, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.4, 15, 0.9, 17, 1.8] } },
      { id: 'ruas', type: 'line', source: 'ofm', 'source-layer': 'transportation', filter: classe(['tertiary', 'secondary']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#5FA777', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.7, 15, 1.5, 17, 3] } },
      { id: 'avenidas', type: 'line', source: 'ofm', 'source-layer': 'transportation', filter: classe(['primary', 'trunk', 'motorway']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2E6B4C', 'line-opacity': 0.8, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1, 15, 2, 17, 4] } },
      { id: 'trilhos', type: 'line', source: 'ofm', 'source-layer': 'transportation', filter: classe(['rail', 'transit']), paint: { 'line-color': '#9A86D1', 'line-width': 1, 'line-dasharray': [2, 3] } },
    ],
  };
}

export function iniciarMapa(reduzido: boolean) {
  const cont = document.querySelector<HTMLElement>('[data-mapa]');
  if (!cont) return;
  const dados = JSON.parse(cont.dataset.mapa!) as Dados;
  const alvoGL = cont.querySelector<HTMLElement>('.mapa__gl')!;
  const ativar = cont.querySelector<HTMLButtonElement>('[data-mapa-ativar]')!;
  const toque = matchMedia('(pointer: coarse)').matches;

  // a flor do marcador abre quando o mapa entra na tela
  const ioFlor = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { cont.classList.add('aberto'); ioFlor.disconnect(); } }, { threshold: 0.45 });
  ioFlor.observe(cont);

  let iniciado = false;
  const io = new IntersectionObserver(async (e) => {
    if (!e.some((x) => x.isIntersecting) || iniciado) return;
    iniciado = true; io.disconnect();
    try {
      const css = new Promise<void>((res) => {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}vendor/maplibre-gl.css`;
        l.onload = () => res(); l.onerror = () => res(); document.head.appendChild(l);
      });
      const [maplibregl] = await Promise.all([import('maplibre-gl'), css]);
      maplibregl.setWorkerUrl(`${import.meta.env.BASE_URL.replace(/\/?$/, '/')}vendor/maplibre-gl-worker.js`);
      const centro: [number, number] = [dados.locais[0].lng, dados.locais[0].lat];
      const lngs = dados.locais.map((l) => l.lng), lats = dados.locais.map((l) => l.lat);
      const margem = 0.03;
      const mapa: MlMap = new maplibregl.Map({
        container: alvoGL, style: estiloMapa(dados.tiles), center: centro, zoom: dados.zoom,
        minZoom: 13.5, maxZoom: 17.5, maxBounds: [[Math.min(...lngs) - margem, Math.min(...lats) - margem], [Math.max(...lngs) + margem, Math.max(...lats) + margem]],
        attributionControl: { compact: true }, scrollZoom: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        dragPan: !toque, touchZoomRotate: !toque, cooperativeGestures: false, fadeDuration: reduzido ? 0 : 300,
      });
      mapa.touchZoomRotate.disableRotation();
      mapa.keyboard.disable();
      if (!toque) mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
      dados.locais.forEach((l) => {
        const pino = cont.querySelector<HTMLElement>(`[data-pino="${l.id}"] .flor`) ?? cont.querySelector<HTMLElement>('.mapa__pino .flor');
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'marcador-gl'; el.setAttribute('aria-label', `${l.nome} — ${l.endereco}`);
        if (pino) {
          const f = pino.cloneNode(true) as HTMLElement; f.style.setProperty('--abrir', '0'); el.appendChild(f);
          setTimeout(() => f.style.setProperty('--abrir', '1'), 400);
        }
        const popup = new maplibregl.Popup({ offset: 30, closeButton: true, maxWidth: '260px' }).setHTML(`<strong>${l.nome}</strong> — ${l.endereco}`);
        new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([l.lng, l.lat]).setPopup(popup).addTo(mapa);
      });
      mapa.once('idle', () => { alvoGL.classList.add('pronto'); alvoGL.removeAttribute('aria-hidden'); });
      if (toque) {
        ativar.hidden = false;
        let ativo = false;
        const definir = (v: boolean) => {
          ativo = v;
          ativar.textContent = v ? ativar.dataset.ativo! : ativar.dataset.rotulo!;
          v ? (mapa.dragPan.enable(), mapa.touchZoomRotate.enable()) : (mapa.dragPan.disable(), mapa.touchZoomRotate.disable());
          ativar.classList.toggle('ativo', v);
        };
        ativar.dataset.rotulo = ativar.textContent ?? '';
        ativar.addEventListener('click', () => definir(!ativo));
        document.addEventListener('touchstart', (ev) => { if (ativo && !cont.contains(ev.target as Node)) definir(false); }, { passive: true });
      }
    } catch (erro) { console.warn('[mapa] ficou a imagem estática:', erro); }
  }, { rootMargin: '50% 0px' });
  io.observe(cont);
}
