document.addEventListener('DOMContentLoaded', () => {
  // Referencias a elementos del DOM
  const menuPrincipal = document.getElementById('menu-principal');
  const pantallaJuego = document.getElementById('pantalla-juego');
  const btnHome = document.getElementById('btn-home');
  const btnSonido = document.getElementById('btn-sonido');
  const tituloJuego = document.getElementById('titulo-juego');
  const instruccionesJuego = document.getElementById('instrucciones-juego');
  const areaJuego = document.getElementById('area-juego');
  const tarjetas = document.querySelectorAll('.card');

  function crearIconoBasketCanvas() {
    const c = document.createElement('canvas');
    c.width = 76;
    c.height = 76;
    c.className = 'card-icon';
    c.style.width = '68px';
    c.style.height = '68px';
    c.style.marginBottom = '0.75rem';
    c.style.filter = 'drop-shadow(0 8px 16px rgba(249, 115, 22, 0.35))';

    const ctx = c.getContext('2d');

    // Aro superior
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(46, 20, 15, 5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Red corta
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
    ctx.lineWidth = 1.4;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(46 + i * 5, 23);
      ctx.lineTo(46 + i * 3.5, 36);
      ctx.stroke();
    }

    // Pelota de básquet en primer plano
    const r = 18;
    const bx = 32;
    const by = 48;
    const grad = ctx.createRadialGradient(bx - 5, by - 6, 2, bx, by, r);
    grad.addColorStop(0, '#fb923c');
    grad.addColorStop(0.6, '#ea580c');
    grad.addColorStop(1, '#7c2d12');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bx - r, by);
    ctx.lineTo(bx + r, by);
    ctx.moveTo(bx, by - r);
    ctx.lineTo(bx, by + r);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx - 12, by, 12, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx + 12, by, 12, Math.PI * 0.6, Math.PI * 1.4);
    ctx.stroke();

    return c;
  }

  // Actualizar tarjeta del menú de "Tejo" a "Básquet" con su imagen/ícono
  const tarjetaCarrera = document.querySelector('.card[data-juego="carrera"]');
  if (tarjetaCarrera) {
    const h3 = tarjetaCarrera.querySelector('h3');
    const p = tarjetaCarrera.querySelector('p');
    const badge = tarjetaCarrera.querySelector('.card-badge, .badge, span');
    const iconoActual = tarjetaCarrera.querySelector('.card-icon, svg');

    if (h3) h3.textContent = 'Básquet';
    if (p) p.textContent = 'Deslizá la pelota hacia el aro y sumá la mayor cantidad de puntos en 1 minuto.';
    if (badge) badge.textContent = '1 MIN';
    if (iconoActual) {
      iconoActual.replaceWith(crearIconoBasketCanvas());
    }
  }

  // Gestor de audio sintético con Web Audio API (sin archivos externos)
  const audioManager = (() => {
    let ctx = null;
    let habilitado = true;

    function asegurarContexto() {
      if (!habilitado) return null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function tono(frecuencia, duracion, tipo = 'sine', volumen = 0.08, delay = 0) {
      const audioCtx = asegurarContexto();
      if (!audioCtx) return;

      const start = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = tipo;
      osc.frequency.setValueAtTime(frecuencia, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volumen, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duracion);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(start);
      osc.stop(start + duracion + 0.02);
    }

    return {
      setHabilitado(val) {
        habilitado = val;
        if (habilitado) asegurarContexto();
      },
      estaHabilitado() {
        return habilitado;
      },
      adelanto() {
        tono(660, 0.08, 'sine', 0.06, 0);
      },
      vuelta() {
        tono(587.33, 0.1, 'triangle', 0.09, 0);
        tono(783.99, 0.12, 'triangle', 0.09, 0.09);
        tono(1046.5, 0.18, 'sine', 0.1, 0.18);
      },
      colision() {
        tono(165, 0.2, 'sawtooth', 0.11, 0);
        tono(110, 0.25, 'square', 0.08, 0.05);
      },
      victoria() {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          tono(freq, 0.18, 'triangle', 0.1, i * 0.11);
        });
      }
    };
  })();

  btnSonido.addEventListener('click', () => {
    const nuevoEstado = !audioManager.estaHabilitado();
    audioManager.setHabilitado(nuevoEstado);
    btnSonido.textContent = nuevoEstado ? '🔊 Sonido: ON' : '🔇 Sonido: OFF';
  });

  // Limpieza de loops o eventos al salir de un juego
  let cleanupJuegoActual = null;

  function limpiarJuegoActual() {
    if (typeof cleanupJuegoActual === 'function') {
      cleanupJuegoActual();
      cleanupJuegoActual = null;
    }
  }

  // Datos y configuraciones de cada juego
  const juegos = {
    // =========================================================================
    // 1. ROMPECABEZAS — INTERFAZ ESTUDIO ARCADE
    // =========================================================================
    rompecabezas: {
      titulo: '🧩 Rompecabezas',
      instrucciones: 'Elegí una imagen o subí la tuya, tocá dos piezas para intercambiarlas y armá el cuadro completo.',
      inicializar: () => {
        areaJuego.innerHTML = `
          <div style="display: flex; flex-direction: column; align-items: center; gap: 1.25rem; width: 100%; max-width: 680px; margin: 0 auto;">
            
            <!-- Selector inicial estilizado -->
            <div id="subir-container" style="background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(168, 85, 247, 0.35); border-radius: 18px; padding: 1.5rem; width: 100%; box-shadow: 0 16px 36px rgba(0,0,0,0.4); display: flex; flex-direction: column; align-items: center; gap: 1.1rem;">
              <div style="font-size: 0.95rem; color: #cbd5e1; font-weight: 700;">Elegí una lámina o cargá una foto propia</div>

              <div id="opciones-imagenes" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.85rem; width: 100%;">
                <button type="button" class="btn-preset-puzzle" data-preset="galaxia" style="background: linear-gradient(145deg, rgba(46, 16, 101, 0.85), rgba(15, 23, 42, 0.95)); border: 1px solid rgba(168, 85, 247, 0.55); border-radius: 14px; padding: 1rem 0.6rem; color: #f8fafc; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 0.45rem; font-weight: 800; box-shadow: 0 8px 18px rgba(0,0,0,0.3);">
                  <span style="font-size: 2rem;">🌌</span>
                  <span style="font-size: 0.88rem;">Galaxia Neón</span>
                </button>
                <button type="button" class="btn-preset-puzzle" data-preset="cancha" style="background: linear-gradient(145deg, rgba(6, 78, 59, 0.85), rgba(15, 23, 42, 0.95)); border: 1px solid rgba(16, 185, 129, 0.55); border-radius: 14px; padding: 1rem 0.6rem; color: #f8fafc; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 0.45rem; font-weight: 800; box-shadow: 0 8px 18px rgba(0,0,0,0.3);">
                  <span style="font-size: 2rem;">⚽</span>
                  <span style="font-size: 0.88rem;">Cancha Retro</span>
                </button>
                <button type="button" class="btn-preset-puzzle" data-preset="terror" style="background: linear-gradient(145deg, rgba(127, 29, 29, 0.75), rgba(15, 23, 42, 0.95)); border: 1px solid rgba(239, 68, 68, 0.55); border-radius: 14px; padding: 1rem 0.6rem; color: #f8fafc; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 0.45rem; font-weight: 800; box-shadow: 0 8px 18px rgba(0,0,0,0.3);">
                  <span style="font-size: 2rem;">👻</span>
                  <span style="font-size: 0.88rem;">Noche de Terror</span>
                </button>
              </div>

              <label for="input-imagen" class="btn-primary" style="display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; cursor: pointer; padding: 0.75rem 1.4rem; border-radius: 12px; font-weight: 800; width: 100%; max-width: 280px;">
                📂 Sube tu imagen
              </label>
              <input type="file" id="input-imagen" accept="image/*" style="display: none;">
            </div>

            <!-- Área de juego activa -->
            <div id="juego-contenido" style="display: none; flex-direction: column; align-items: center; gap: 1rem; width: 100%;">
              
              <!-- Barra HUD superior -->
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 1rem; background: rgba(15, 23, 42, 0.88); border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 14px; padding: 0.65rem 1.1rem; width: 100%; max-width: 540px;">
                <div style="font-size: 0.9rem; color: #94a3b8; font-weight: 700;">
                  Movimientos: <span id="puzzle-movs" style="color: #38bdf8; font-weight: 900;">0</span>
                </div>
                <div style="display: flex; gap: 0.5rem;">
                  <button type="button" id="btn-puzzle-mezclar" class="btn-secondary" style="padding: 0.4rem 0.75rem; font-size: 0.82rem;">🔀 Mezclar</button>
                  <button type="button" id="btn-puzzle-cambiar" class="btn-secondary" style="padding: 0.4rem 0.75rem; font-size: 0.82rem;">🖼️ Cambiar foto</button>
                </div>
              </div>

              <!-- Tablero + Guía -->
              <div style="display: flex; flex-direction: row; gap: 2rem; align-items: center; justify-content: center; flex-wrap: wrap;">
                <div style="display: flex; flex-direction: column; align-items: center; gap: 0.5rem; background: rgba(15, 23, 42, 0.75); padding: 0.85rem; border-radius: 14px; border: 1px solid rgba(168, 85, 247, 0.35);">
                  <span style="font-size: 0.8rem; color: #c084fc; font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase;">Modelo Guía</span>
                  <div id="imagen-referencia" style="width: 145px; height: 145px; background-size: cover; background-position: center; border: 2px solid #a855f7; border-radius: 10px; box-shadow: 0 6px 18px rgba(0,0,0,0.45);"></div>
                </div>

                <div style="display: flex; flex-direction: column; align-items: center; gap: 0.5rem;">
                  <div id="tablero-puzzle" style="display: grid; grid-template-columns: repeat(6, 50px); grid-template-rows: repeat(6, 50px); gap: 0; background: #090d16; padding: 14px; border: 2px solid rgba(6, 182, 212, 0.45); border-radius: 16px; box-shadow: 0 14px 32px rgba(0,0,0,0.55);"></div>
                </div>
              </div>
            </div>

            <div id="mensaje-victoria" style="font-weight: 900; color: #22c55e; font-size: 1.15rem; min-height: 1.5rem;"></div>
          </div>
        `;

        const inputImagen = document.getElementById('input-imagen');
        const tablero = document.getElementById('tablero-puzzle');
        const subirContainer = document.getElementById('subir-container');
        const juegoContenido = document.getElementById('juego-contenido');
        const imagenReferencia = document.getElementById('imagen-referencia');
        const mensajeVictoria = document.getElementById('mensaje-victoria');
        const movsEl = document.getElementById('puzzle-movs');
        const btnMezclar = document.getElementById('btn-puzzle-mezclar');
        const btnCambiar = document.getElementById('btn-puzzle-cambiar');
        const botonesPreset = document.querySelectorAll('.btn-preset-puzzle');

        let urlActual = '';

        function generarImagenPredisenada(tipo) {
          const c = document.createElement('canvas');
          c.width = 300;
          c.height = 300;
          const ctx = c.getContext('2d');

          if (tipo === 'galaxia') {
            const bg = ctx.createLinearGradient(0, 0, 300, 300);
            bg.addColorStop(0, '#090d16');
            bg.addColorStop(0.5, '#2e1065');
            bg.addColorStop(1, '#083344');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, 300, 300);

            const estrellas = [
              [35, 45, 2], [90, 28, 1.5], [150, 55, 2.5], [220, 35, 2], [265, 70, 1.8],
              [50, 130, 1.5], [250, 145, 2], [75, 235, 2.2], [195, 250, 1.8], [270, 225, 2.5]
            ];
            ctx.fillStyle = '#f8fafc';
            estrellas.forEach(([x, y, r]) => {
              ctx.beginPath();
              ctx.arc(x, y, r, 0, Math.PI * 2);
              ctx.fill();
            });

            ctx.save();
            ctx.translate(150, 155);
            ctx.rotate(-0.35);
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.ellipse(0, 0, 92, 24, 0, 0, Math.PI * 2);
            ctx.stroke();

            const planeta = ctx.createRadialGradient(-15, -15, 8, 0, 0, 52);
            planeta.addColorStop(0, '#e879f9');
            planeta.addColorStop(0.6, '#9333ea');
            planeta.addColorStop(1, '#1e1b4b');
            ctx.fillStyle = planeta;
            ctx.beginPath();
            ctx.arc(0, 0, 50, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (tipo === 'cancha') {
            ctx.fillStyle = '#15803d';
            ctx.fillRect(0, 0, 300, 300);

            ctx.fillStyle = '#166534';
            for (let y = 0; y < 300; y += 60) {
              ctx.fillRect(0, y, 300, 30);
            }

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.lineWidth = 4;
            ctx.strokeRect(20, 20, 260, 260);
            ctx.beginPath();
            ctx.moveTo(20, 150);
            ctx.lineTo(280, 150);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(150, 150, 42, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(150, 150, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (tipo === 'terror') {
            ctx.fillStyle = '#090d16';
            ctx.fillRect(0, 0, 300, 300);

            ctx.fillStyle = '#fef08a';
            ctx.shadowColor = '#eab308';
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(225, 72, 34, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            ctx.fillStyle = '#1e1b4b';
            ctx.fillRect(0, 235, 300, 65);

            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(150, 145, 42, Math.PI, 0);
            ctx.lineTo(192, 210);
            ctx.lineTo(174, 196);
            ctx.lineTo(150, 212);
            ctx.lineTo(126, 196);
            ctx.lineTo(108, 210);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#090d16';
            ctx.beginPath();
            ctx.arc(135, 142, 6, 0, Math.PI * 2);
            ctx.arc(165, 142, 6, 0, Math.PI * 2);
            ctx.ellipse(150, 165, 7, 10, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          return c.toDataURL('image/png');
        }

        function activarConImagen(imgUrl) {
          urlActual = imgUrl;
          subirContainer.style.display = 'none';
          juegoContenido.style.display = 'flex';
          mensajeVictoria.textContent = '';
          imagenReferencia.style.backgroundImage = `url(${imgUrl})`;
          iniciarRompecabezas(imgUrl);
        }

        inputImagen.addEventListener('change', (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (event) => activarConImagen(event.target.result);
          reader.readAsDataURL(file);
        });

        botonesPreset.forEach(btn => {
          btn.addEventListener('click', () => {
            const tipo = btn.getAttribute('data-preset');
            activarConImagen(generarImagenPredisenada(tipo));
          });
        });

        btnMezclar.addEventListener('click', () => {
          if (urlActual) {
            mensajeVictoria.textContent = '';
            iniciarRompecabezas(urlActual);
          }
        });

        btnCambiar.addEventListener('click', () => {
          juegoContenido.style.display = 'none';
          subirContainer.style.display = 'flex';
          mensajeVictoria.textContent = '';
          inputImagen.value = '';
        });

        function iniciarRompecabezas(url) {
          const filas = 6;
          const cols = 6;
          const tam = 50;
          const pad = 15;
          let movimientos = 0;
          movsEl.textContent = '0';

          const bordesH = Array.from({ length: filas + 1 }, (_, r) =>
            Array.from({ length: cols }, () => (r === 0 || r === filas) ? 0 : (Math.random() > 0.5 ? 1 : -1))
          );
          const bordesV = Array.from({ length: filas }, () =>
            Array.from({ length: cols + 1 }, (_, c) => (c === 0 || c === cols) ? 0 : (Math.random() > 0.5 ? 1 : -1))
          );

          function crearRutaPieza(r, c) {
            const top = -bordesH[r][c];
            const right = bordesV[r][c + 1];
            const bottom = bordesH[r + 1][c];
            const left = -bordesV[r][c];

            const x0 = pad, y0 = pad;
            const s = tam;
            let d = `M ${x0} ${y0} `;

            if (top === 0) {
              d += `L ${x0 + s} ${y0} `;
            } else {
              const dir = top;
              d += `L ${x0 + s * 0.35} ${y0} `;
              d += `C ${x0 + s * 0.32} ${y0 - dir * 8}, ${x0 + s * 0.68} ${y0 - dir * 8}, ${x0 + s * 0.65} ${y0} `;
              d += `L ${x0 + s} ${y0} `;
            }

            if (right === 0) {
              d += `L ${x0 + s} ${y0 + s} `;
            } else {
              const dir = right;
              d += `L ${x0 + s} ${y0 + s * 0.35} `;
              d += `C ${x0 + s + dir * 8} ${y0 + s * 0.32}, ${x0 + s + dir * 8} ${y0 + s * 0.68}, ${x0 + s} ${y0 + s * 0.65} `;
              d += `L ${x0 + s} ${y0 + s} `;
            }

            if (bottom === 0) {
              d += `L ${x0} ${y0 + s} `;
            } else {
              const dir = bottom;
              d += `L ${x0 + s * 0.65} ${y0 + s} `;
              d += `C ${x0 + s * 0.68} ${y0 + s + dir * 8}, ${x0 + s * 0.32} ${y0 + s + dir * 8}, ${x0 + s * 0.35} ${y0 + s} `;
              d += `L ${x0} ${y0 + s} `;
            }

            if (left === 0) {
              d += `Z`;
            } else {
              const dir = left;
              d += `L ${x0} ${y0 + s * 0.65} `;
              d += `C ${x0 - dir * 8} ${y0 + s * 0.68}, ${x0 - dir * 8} ${y0 + s * 0.32}, ${x0} ${y0 + s * 0.35} `;
              d += `Z`;
            }

            return d;
          }

          let piezas = Array.from({ length: 36 }, (_, i) => i);
          let piezasMezcladas = [...piezas].sort(() => Math.random() - 0.5);

          while (piezasMezcladas.every((val, idx) => val === piezas[idx])) {
            piezasMezcladas.sort(() => Math.random() - 0.5);
          }

          let piezaSeleccionada = null;

          function renderizar() {
            tablero.innerHTML = '';
            piezasMezcladas.forEach((piezaIndex, indexActual) => {
              const rOrig = Math.floor(piezaIndex / cols);
              const cOrig = piezaIndex % cols;
              const ruta = crearRutaPieza(rOrig, cOrig);
              const clipId = `clip-pieza-${piezaIndex}`;

              const celda = document.createElement('div');
              celda.style.width = `${tam}px`;
              celda.style.height = `${tam}px`;
              celda.style.position = 'relative';
              celda.style.overflow = 'visible';
              celda.style.zIndex = piezaSeleccionada === indexActual ? '20' : '1';

              const svgNS = 'http://www.w3.org/2000/svg';
              const svg = document.createElementNS(svgNS, 'svg');
              svg.setAttribute('width', tam + pad * 2);
              svg.setAttribute('height', tam + pad * 2);
              svg.style.position = 'absolute';
              svg.style.top = `-${pad}px`;
              svg.style.left = `-${pad}px`;
              svg.style.pointerEvents = 'none';
              svg.style.filter = piezaSeleccionada === indexActual
                ? 'drop-shadow(0 0 8px #06b6d4)'
                : 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))';

              const defs = document.createElementNS(svgNS, 'defs');
              const clipPath = document.createElementNS(svgNS, 'clipPath');
              clipPath.setAttribute('id', clipId);
              const clipShape = document.createElementNS(svgNS, 'path');
              clipShape.setAttribute('d', ruta);
              clipPath.appendChild(clipShape);
              defs.appendChild(clipPath);
              svg.appendChild(defs);

              const img = document.createElementNS(svgNS, 'image');
              img.setAttribute('href', url);
              img.setAttribute('width', '300');
              img.setAttribute('height', '300');
              img.setAttribute('x', pad - cOrig * tam);
              img.setAttribute('y', pad - rOrig * tam);
              img.setAttribute('preserveAspectRatio', 'none');
              img.setAttribute('clip-path', `url(#${clipId})`);
              svg.appendChild(img);

              const borde = document.createElementNS(svgNS, 'path');
              borde.setAttribute('d', ruta);
              borde.setAttribute('fill', 'transparent');
              borde.setAttribute('stroke', piezaSeleccionada === indexActual ? '#06b6d4' : 'rgba(255, 255, 255, 0.45)');
              borde.setAttribute('stroke-width', piezaSeleccionada === indexActual ? '2.5' : '1');
              borde.style.pointerEvents = 'auto';
              borde.style.cursor = 'pointer';

              borde.addEventListener('click', () => {
                if (piezaSeleccionada === null) {
                  piezaSeleccionada = indexActual;
                  audioManager.adelanto();
                  renderizar();
                } else {
                  if (piezaSeleccionada !== indexActual) {
                    let temp = piezasMezcladas[piezaSeleccionada];
                    piezasMezcladas[piezaSeleccionada] = piezasMezcladas[indexActual];
                    piezasMezcladas[indexActual] = temp;
                    movimientos += 1;
                    movsEl.textContent = String(movimientos);
                    audioManager.adelanto();
                  }
                  piezaSeleccionada = null;
                  renderizar();
                  verificarGanador();
                }
              });

              svg.appendChild(borde);
              celda.appendChild(svg);
              tablero.appendChild(celda);
            });
          }

          function verificarGanador() {
            const ganado = piezasMezcladas.every((val, idx) => val === piezas[idx]);
            if (ganado) {
              audioManager.victoria();
              mensajeVictoria.textContent = `🎉 ¡Completaste el rompecabezas en ${movimientos} movimientos!`;
            }
          }

          renderizar();
        }
      }
    },

    // =========================================================================
    // 2. BÁSQUET ESTILO PLATO — VISTA FRONTAL AL ARO (60 SEGUNDOS)
    // =========================================================================
    carrera: {
      titulo: '🏀 Basketball — 1 Minuto',
      instrucciones: 'Deslizá (swipe) desde la pelota hacia el aro para lanzar. Embocá la mayor cantidad de puntos en 60 segundos.',
      inicializar: () => {
        const TIEMPO_PARTIDA = 60;
        const W = 420;
        const H = 560;

        areaJuego.innerHTML = `
          <div style="display: flex; flex-direction: column; align-items: center; gap: 0.75rem; width: 100%;">
            <div style="position: relative; width: 100%; max-width: ${W}px; border-radius: 18px; overflow: hidden; box-shadow: 0 18px 40px rgba(0,0,0,0.55); border: 3px solid #334155; background: #1a2234;">
              <canvas id="canvas-plato-basket" width="${W}" height="${H}" style="display: block; width: 100%; height: auto; touch-action: none; cursor: grab;"></canvas>

              <div id="plato-overlay" class="race-overlay hidden" style="background: rgba(15, 23, 42, 0.88); backdrop-filter: blur(6px);">
                <div id="plato-overlay-body" style="display: flex; flex-direction: column; align-items: center; gap: 0.85rem; padding: 1.25rem; max-width: 310px; text-align: center;"></div>
              </div>
            </div>

            <div style="display: flex; gap: 0.65rem; flex-wrap: wrap; justify-content: center;">
              <button type="button" id="btn-pausa-plato" class="btn-secondary">⏸️ Pausa (P)</button>
              <button type="button" id="btn-reiniciar-plato" class="btn-secondary">🔄 Reiniciar</button>
            </div>
          </div>
        `;

        const canvas = document.getElementById('canvas-plato-basket');
        const ctx = canvas.getContext('2d');
        const overlay = document.getElementById('plato-overlay');
        const overlayBody = document.getElementById('plato-overlay-body');
        const btnPausa = document.getElementById('btn-pausa-plato');
        const btnReiniciar = document.getElementById('btn-reiniciar-plato');

        let puntos = 0;
        let mejorMarca = 0;
        let racha = 0;
        let tiempoRestante = TIEMPO_PARTIDA;
        let fase = 'jugando';

        const aro = {
          x: W / 2,
          y: 205,
          radioX: 44,
          radioY: 11,
          dir: 1,
          vel: 0,
          redAnim: 0
        };

        const pelota = {
          x: W / 2,
          y: H - 92,
          startX: W / 2,
          startY: H - 92,
          vx: 0,
          vy: 0,
          z: 1,
          vz: 0,
          rot: 0,
          enVuelo: false,
          yaAnoto: false,
          tocoAro: false,
          tiempoVuelo: 0
        };

        let popups = [];
        let arrastrando = false;
        let inicioSwipe = null;
        let actualSwipe = null;
        let animId = null;
        let ultimoTs = null;

        function agregarPopup(texto, x, y, color = '#fbbf24') {
          popups.push({ texto, x, y, color, vida: 1.0 });
        }

        function mostrarOverlay(html) {
          overlayBody.innerHTML = html;
          overlay.classList.remove('hidden');
        }

        function ocultarOverlay() {
          overlay.classList.add('hidden');
        }

        function prepararSiguienteTiro() {
          let nuevaX = W / 2;
          if (puntos >= 6) {
            const offsets = [-115, -65, 0, 65, 115];
            nuevaX = W / 2 + offsets[Math.floor(Math.random() * offsets.length)];
          }
          pelota.x = nuevaX;
          pelota.y = H - 92;
          pelota.startX = nuevaX;
          pelota.startY = H - 92;
          pelota.vx = 0;
          pelota.vy = 0;
          pelota.z = 1;
          pelota.vz = 0;
          pelota.enVuelo = false;
          pelota.yaAnoto = false;
          pelota.tocoAro = false;
          pelota.tiempoVuelo = 0;
          arrastrando = false;
          inicioSwipe = null;
          actualSwipe = null;
        }

        function lanzarPorSwipe(dx, dy) {
          if (fase !== 'jugando' || pelota.enVuelo) return;
          if (dy > -25) return;

          const distSwipe = Math.min(260, Math.hypot(dx, dy));
          const factorFuerza = Math.max(0.75, Math.min(1.32, distSwipe / 145));
          const ratioX = dx / Math.max(80, Math.abs(dy));

          pelota.vx = ratioX * 260;
          pelota.vy = -690 * factorFuerza;
          pelota.vz = -0.52 * factorFuerza;
          pelota.enVuelo = true;
          pelota.yaAnoto = false;
          pelota.tocoAro = false;
          pelota.tiempoVuelo = 0;

          audioManager.adelanto();
        }

        function finalizarPartida() {
          fase = 'fin';
          arrastrando = false;
          if (puntos > mejorMarca) mejorMarca = puntos;
          audioManager.victoria();

          mostrarOverlay(`
            <div style="font-size: 2.4rem;">🏀</div>
            <h3 style="font-size: 1.55rem; color: #fbbf24; margin: 0;">¡TIEMPO CUMPLIDO!</h3>
            <div style="background: rgba(30, 41, 59, 0.9); border: 1px solid rgba(251, 191, 36, 0.35); border-radius: 12px; padding: 0.85rem 1.2rem; width: 100%;">
              <div style="font-size: 0.85rem; color: #94a3b8; text-transform: uppercase;">Puntaje Final</div>
              <div style="font-size: 2.2rem; font-weight: 900; color: #38bdf8;">${puntos} pts</div>
              <div style="font-size: 0.85rem; color: #c084fc; margin-top: 0.25rem;">Récord de sesión: <strong>${mejorMarca} pts</strong></div>
            </div>
            <button type="button" id="btn-plato-otra-vez" class="btn-primary" style="width: 100%;">🔄 Jugar de nuevo (1 min)</button>
          `);

          document.getElementById('btn-plato-otra-vez')?.addEventListener('click', reiniciarPartida);
        }

        function reiniciarPartida() {
          puntos = 0;
          racha = 0;
          tiempoRestante = TIEMPO_PARTIDA;
          aro.x = W / 2;
          aro.dir = 1;
          aro.vel = 0;
          aro.redAnim = 0;
          popups = [];
          fase = 'jugando';
          btnPausa.textContent = '⏸️ Pausa (P)';
          ocultarOverlay();
          prepararSiguienteTiro();
        }

        function alternarPausa() {
          if (fase === 'jugando') {
            fase = 'pausa';
            arrastrando = false;
            btnPausa.textContent = '▶️ Seguir (P)';
            mostrarOverlay(`
              <h3 style="font-size: 1.55rem; color: #fbbf24; margin: 0;">⏸️ PAUSA</h3>
              <p style="color: #cbd5e1; margin: 0;">Puntos: <strong>${puntos}</strong> • Tiempo: <strong>${Math.ceil(tiempoRestante)}s</strong></p>
              <button type="button" id="btn-plato-reanudar" class="btn-primary" style="width: 100%;">▶️ Continuar</button>
            `);
            document.getElementById('btn-plato-reanudar')?.addEventListener('click', alternarPausa);
          } else if (fase === 'pausa') {
            fase = 'jugando';
            btnPausa.textContent = '⏸️ Pausa (P)';
            ocultarOverlay();
            ultimoTs = performance.now();
          }
        }

        function actualizar(dt) {
          if (fase !== 'jugando') return;

          tiempoRestante -= dt;
          if (tiempoRestante <= 0) {
            tiempoRestante = 0;
            finalizarPartida();
            return;
          }

          if (puntos >= 12) {
            aro.vel = Math.min(130, 55 + (puntos - 12) * 3);
            aro.x += aro.dir * aro.vel * dt;
            if (aro.x > W - 95) {
              aro.x = W - 95;
              aro.dir = -1;
            } else if (aro.x < 95) {
              aro.x = 95;
              aro.dir = 1;
            }
          }

          if (aro.redAnim > 0) {
            aro.redAnim = Math.max(0, aro.redAnim - dt * 2.8);
          }

          popups.forEach(p => {
            p.y -= 36 * dt;
            p.vida -= dt * 1.15;
          });
          popups = popups.filter(p => p.vida > 0);

          if (!pelota.enVuelo) return;

          pelota.tiempoVuelo += dt;
          const prevY = pelota.y;

          pelota.vy += 980 * dt;
          pelota.x += pelota.vx * dt;
          pelota.y += pelota.vy * dt;
          pelota.z = Math.max(0.55, pelota.z + pelota.vz * dt);
          pelota.rot += (pelota.vx * 0.012 + 4.5) * dt;

          const enAlturaAro = Math.abs(pelota.y - aro.y) < 15 && pelota.z <= 0.72;
          if (enAlturaAro && !pelota.yaAnoto) {
            const bordeIzqX = aro.x - aro.radioX;
            const bordeDerX = aro.x + aro.radioX;

            if (Math.abs(pelota.x - bordeIzqX) < 13) {
              pelota.tocoAro = true;
              pelota.vx = Math.abs(pelota.vx) * 0.55 + 45;
              pelota.vy = -Math.abs(pelota.vy) * 0.48;
              pelota.x = bordeIzqX + 14;
              audioManager.adelanto();
            } else if (Math.abs(pelota.x - bordeDerX) < 13) {
              pelota.tocoAro = true;
              pelota.vx = -Math.abs(pelota.vx) * 0.55 - 45;
              pelota.vy = -Math.abs(pelota.vy) * 0.48;
              pelota.x = bordeDerX - 14;
              audioManager.adelanto();
            }
          }

          const cruzoAroBajando = prevY < aro.y && pelota.y >= aro.y && pelota.vy > 0;
          const dentroDelAro = Math.abs(pelota.x - aro.x) < aro.radioX - 8;

          if (cruzoAroBajando && dentroDelAro && !pelota.yaAnoto && pelota.z <= 0.76) {
            pelota.yaAnoto = true;
            pelota.vx *= 0.25;
            aro.redAnim = 1;
            racha += 1;

            const esSwish = !pelota.tocoAro;
            const suma = esSwish ? 3 : 2;
            puntos += suma;
            if (puntos > mejorMarca) mejorMarca = puntos;

            audioManager.vuelta();
            agregarPopup(
              esSwish ? `🔥 SWISH! +${suma}` : `🏀 +${suma}`,
              aro.x,
              aro.y - 25,
              esSwish ? '#fbbf24' : '#38bdf8'
            );
          }

          if (pelota.y > H + 40 || pelota.tiempoVuelo > 1.75) {
            if (!pelota.yaAnoto) racha = 0;
            prepararSiguienteTiro();
          }
        }

        function dibujarGimnasioPlato() {
          const wallGrad = ctx.createLinearGradient(0, 0, 0, 345);
          wallGrad.addColorStop(0, '#1e293b');
          wallGrad.addColorStop(0.65, '#273549');
          wallGrad.addColorStop(1, '#1e293b');
          ctx.fillStyle = wallGrad;
          ctx.fillRect(0, 0, W, 345);

          [90, W / 2, W - 90].forEach(lx => {
            const glow = ctx.createRadialGradient(lx, 24, 4, lx, 24, 70);
            glow.addColorStop(0, 'rgba(254, 243, 199, 0.35)');
            glow.addColorStop(1, 'rgba(254, 243, 199, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(lx, 24, 70, 0, Math.PI * 2);
            ctx.fill();
          });

          const floorY = 335;
          const floorGrad = ctx.createLinearGradient(0, floorY, 0, H);
          floorGrad.addColorStop(0, '#b45309');
          floorGrad.addColorStop(0.45, '#d97706');
          floorGrad.addColorStop(1, '#92400e');
          ctx.fillStyle = floorGrad;
          ctx.fillRect(0, floorY, W, H - floorY);

          ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
          ctx.lineWidth = 1.5;
          for (let i = -4; i <= 4; i++) {
            ctx.beginPath();
            ctx.moveTo(W / 2 + i * 38, floorY);
            ctx.lineTo(W / 2 + i * 85, H);
            ctx.stroke();
          }

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(W / 2 - 90, floorY);
          ctx.lineTo(W / 2 - 145, H);
          ctx.moveTo(W / 2 + 90, floorY);
          ctx.lineTo(W / 2 + 145, H);
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(W / 2, floorY + 75, 118, 28, 0, 0, Math.PI);
          ctx.stroke();
        }

        function dibujarMarcadorSuperior() {
          const boxW = W - 36;
          const boxH = 56;
          const boxX = 18;
          const boxY = 14;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxW, boxH, 14);
          ctx.fill();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('PUNTOS', boxX + boxW * 0.2, boxY + 18);
          ctx.fillStyle = '#38bdf8';
          ctx.font = '900 22px sans-serif';
          ctx.fillText(String(puntos), boxX + boxW * 0.2, boxY + 44);

          const tiempoCritico = tiempoRestante <= 10;
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText('TIEMPO', boxX + boxW * 0.5, boxY + 18);
          ctx.fillStyle = tiempoCritico ? '#ef4444' : '#fbbf24';
          ctx.font = '900 23px sans-serif';
          ctx.fillText(`${Math.ceil(tiempoRestante)}s`, boxX + boxW * 0.5, boxY + 44);

          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText(racha >= 2 ? 'RACHA 🔥' : 'RÉCORD', boxX + boxW * 0.8, boxY + 18);
          ctx.fillStyle = racha >= 2 ? '#f97316' : '#c084fc';
          ctx.font = '900 22px sans-serif';
          ctx.fillText(racha >= 2 ? `x${racha}` : String(mejorMarca), boxX + boxW * 0.8, boxY + 44);
        }

        function dibujarTableroYAroTrasero() {
          const tbW = 166;
          const tbH = 108;
          const tbX = aro.x - tbW / 2;
          const tbY = aro.y - 84;

          ctx.fillStyle = '#475569';
          ctx.fillRect(aro.x - 10, 74, 20, tbY - 74);

          ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
          ctx.beginPath();
          ctx.roundRect(tbX, tbY, tbW, tbH, 10);
          ctx.fill();

          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 4;
          ctx.stroke();

          ctx.strokeStyle = '#ea580c';
          ctx.lineWidth = 3.5;
          ctx.strokeRect(aro.x - 32, aro.y - 46, 64, 42);

          ctx.strokeStyle = '#c2410c';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(aro.x, aro.y, aro.radioX, aro.radioY, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
        }

        function dibujarRedYAroDelantero() {
          const sway = Math.sin(aro.redAnim * Math.PI * 3) * 6 * aro.redAnim;
          const altoRed = 46 + aro.redAnim * 8;
          const topIzq = aro.x - aro.radioX + 4;
          const topDer = aro.x + aro.radioX - 4;
          const botIzq = aro.x - aro.radioX * 0.62 + sway;
          const botDer = aro.x + aro.radioX * 0.62 + sway;
          const botY = aro.y + altoRed;

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1.8;
          const pasos = 6;
          for (let i = 0; i <= pasos; i++) {
            const t = i / pasos;
            const tx = topIzq + (topDer - topIzq) * t;
            const bx = botIzq + (botDer - botIzq) * t;
            ctx.beginPath();
            ctx.moveTo(tx, aro.y + 3);
            ctx.lineTo(bx, botY);
            ctx.stroke();
          }

          [0.33, 0.66, 1].forEach(niv => {
            const y = aro.y + altoRed * niv;
            const lx = topIzq + (botIzq - topIzq) * niv;
            const rx = topDer + (botDer - topDer) * niv;
            ctx.beginPath();
            ctx.moveTo(lx, y);
            ctx.lineTo(rx, y);
            ctx.stroke();
          });

          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.ellipse(aro.x, aro.y, aro.radioX, aro.radioY, 0, 0, Math.PI);
          ctx.stroke();
        }

        function dibujarPelota() {
          const r = 34 * pelota.z;

          if (!pelota.enVuelo) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
            ctx.beginPath();
            ctx.ellipse(pelota.x, pelota.y + r - 2, r * 0.95, 10, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.save();
          ctx.translate(pelota.x, pelota.y);
          ctx.rotate(pelota.rot);

          const ballGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.12, 0, 0, r);
          ballGrad.addColorStop(0, '#fb923c');
          ballGrad.addColorStop(0.55, '#ea580c');
          ballGrad.addColorStop(1, '#7c2d12');

          ctx.fillStyle = ballGrad;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#291509';
          ctx.lineWidth = Math.max(1.5, 2.4 * pelota.z);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-r, 0);
          ctx.lineTo(r, 0);
          ctx.moveTo(0, -r);
          ctx.lineTo(0, r);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(-r * 0.68, 0, r * 0.68, -Math.PI * 0.42, Math.PI * 0.42);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(r * 0.68, 0, r * 0.68, Math.PI * 0.58, Math.PI * 1.42);
          ctx.stroke();

          ctx.restore();
        }

        function dibujarGuiaSwipe() {
          if (!arrastrando || !inicioSwipe || !actualSwipe || pelota.enVuelo || fase !== 'jugando') return;
          const dx = actualSwipe.x - inicioSwipe.x;
          const dy = actualSwipe.y - inicioSwipe.y;
          if (dy > -15) return;

          ctx.save();
          for (let i = 1; i <= 6; i++) {
            const t = i / 6;
            const gx = pelota.x + dx * t * 0.9;
            const gy = pelota.y + dy * t * 0.9;
            ctx.fillStyle = `rgba(255, 255, 255, ${0.8 - i * 0.1})`;
            ctx.beginPath();
            ctx.arc(gx, gy, 5 - i * 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        function dibujarPopups() {
          popups.forEach(p => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.vida);
            ctx.font = '900 22px sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 4;
            ctx.strokeText(p.texto, p.x, p.y);
            ctx.fillStyle = p.color;
            ctx.fillText(p.texto, p.x, p.y);
            ctx.restore();
          });
        }

        function dibujar() {
          dibujarGimnasioPlato();
          dibujarTableroYAroTrasero();

          const pelotaDetrasDelAro = pelota.enVuelo && pelota.vy > 0 && pelota.z <= 0.74;

          if (pelotaDetrasDelAro) {
            dibujarPelota();
            dibujarRedYAroDelantero();
          } else {
            dibujarRedYAroDelantero();
            dibujarPelota();
          }

          dibujarGuiaSwipe();
          dibujarMarcadorSuperior();
          dibujarPopups();

          if (puntos === 0 && !pelota.enVuelo && !arrastrando && fase === 'jugando') {
            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⬆️ Deslizá la pelota hacia el aro', W / 2, H - 24);
            ctx.restore();
          }
        }

        function loop(ts) {
          if (!ultimoTs) ultimoTs = ts;
          const dt = Math.min(0.05, (ts - ultimoTs) / 1000);
          ultimoTs = ts;

          actualizar(dt);
          dibujar();

          animId = requestAnimationFrame(loop);
        }

        function getPos(e) {
          const rect = canvas.getBoundingClientRect();
          return {
            x: (e.clientX - rect.left) * (W / rect.width),
            y: (e.clientY - rect.top) * (H / rect.height)
          };
        }

        const onPointerDown = (e) => {
          if (fase !== 'jugando' || pelota.enVuelo) return;
          const pos = getPos(e);
          arrastrando = true;
          inicioSwipe = pos;
          actualSwipe = pos;
          canvas.style.cursor = 'grabbing';
        };

        const onPointerMove = (e) => {
          if (!arrastrando || fase !== 'jugando') return;
          actualSwipe = getPos(e);
        };

        const onPointerUp = (e) => {
          if (!arrastrando) return;
          if (e) actualSwipe = getPos(e);
          canvas.style.cursor = 'grab';
          if (inicioSwipe && actualSwipe) {
            const dx = actualSwipe.x - inicioSwipe.x;
            const dy = actualSwipe.y - inicioSwipe.y;
            lanzarPorSwipe(dx, dy);
          }
          arrastrando = false;
          inicioSwipe = null;
          actualSwipe = null;
        };

        const onKeyDown = (e) => {
          if (e.key === ' ') {
            e.preventDefault();
            if (fase === 'jugando' && !pelota.enVuelo) {
              const dx = (aro.x - pelota.x) * 0.65;
              lanzarPorSwipe(dx, -155);
            }
          } else if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && (fase === 'jugando' || fase === 'pausa')) {
            alternarPausa();
          }
        };

        btnPausa.addEventListener('click', alternarPausa);
        btnReiniciar.addEventListener('click', reiniciarPartida);
        canvas.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('keydown', onKeyDown);

        reiniciarPartida();
        animId = requestAnimationFrame(loop);

        cleanupJuegoActual = () => {
          if (animId) cancelAnimationFrame(animId);
          canvas.removeEventListener('pointerdown', onPointerDown);
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('keydown', onKeyDown);
        };
      }
    },

    // =========================================================================
    // 3. PREGUNTADOS — INTERFAZ SHOW DE TRIVIA
    // =========================================================================
    preguntados: {
      titulo: '🎯 Preguntados',
      instrucciones: 'Respondé las 10 preguntas de distintas categorías y sumá el mayor puntaje posible.',
      inicializar: () => {
        areaJuego.innerHTML = `
          <div style="background: rgba(15, 23, 42, 0.88); border: 1px solid rgba(168, 85, 247, 0.38); border-radius: 20px; padding: 1.5rem; width: 100%; max-width: 540px; margin: 0 auto; box-shadow: 0 18px 40px rgba(0,0,0,0.45); display: flex; flex-direction: column; gap: 1.15rem;">
            
            <!-- Encabezado con categoría, progreso y puntaje -->
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap;">
              <span id="categoria-badge" style="background: #a855f7; color: #ffffff; padding: 0.35rem 0.85rem; border-radius: 999px; font-size: 0.85rem; font-weight: 800; letter-spacing: 0.02em;">Categoría</span>
              <span id="progreso-preguntas" style="font-size: 0.85rem; color: #94a3b8; font-weight: 700;">Pregunta 1 / 10</span>
              <span id="puntaje-preguntas" style="background: rgba(6, 182, 212, 0.15); border: 1px solid rgba(6, 182, 212, 0.45); color: #38bdf8; padding: 0.3rem 0.75rem; border-radius: 999px; font-size: 0.88rem; font-weight: 900;">0 pts</span>
            </div>

            <!-- Barra de progreso -->
            <div style="width: 100%; height: 7px; background: rgba(30, 41, 59, 0.95); border-radius: 999px; overflow: hidden;">
              <div id="barra-progreso-trivia" style="width: 10%; height: 100%; background: linear-gradient(90deg, #06b6d4, #a855f7); transition: width 0.3s ease;"></div>
            </div>

            <!-- Tarjeta de pregunta -->
            <div id="pregunta-texto" style="background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(148, 163, 184, 0.18); border-radius: 14px; padding: 1.2rem; font-size: 1.15rem; font-weight: 800; color: #f8fafc; min-height: 78px; display: flex; align-items: center; justify-content: center; text-align: center; line-height: 1.4;"></div>

            <!-- Opciones A, B, C, D -->
            <div id="opciones-container" style="display: flex; flex-direction: column; gap: 0.7rem; width: 100%;"></div>

            <!-- Feedback y siguiente -->
            <div id="feedback-pregunta" style="font-weight: 800; font-size: 1rem; text-align: center; min-height: 26px;"></div>
            <button id="btn-siguiente" class="btn-primary" style="display: none; width: 100%; padding: 0.85rem; border-radius: 12px; font-weight: 800;">Siguiente Pregunta ➡️</button>
          </div>
        `;

        const bancoPreguntas = [
          { categoria: 'Geografía 🌍', color: '#0284c7', pregunta: '¿Cuál es el río más largo del mundo?', opciones: ['Nilo', 'Amazonas', 'Misisipi', 'Yangtsé'], correcta: 1 },
          { categoria: 'Geografía 🌍', color: '#0284c7', pregunta: '¿En qué país se encuentra la ciudad de Kioto?', opciones: ['China', 'Corea del Sur', 'Japón', 'Tailandia'], correcta: 2 },
          { categoria: 'Historia 📜', color: '#d97706', pregunta: '¿En qué año cayó el Imperio Romano de Occidente?', opciones: ['476 d. C.', '1492 d. C.', '332 a. C.', '1054 d. C.'], correcta: 0 },
          { categoria: 'Historia 📜', color: '#d97706', pregunta: '¿Quién fue el primer emperador romano?', opciones: ['Julio César', 'Augusto', 'Nerón', 'Constantino'], correcta: 1 },
          { categoria: 'Deportes ⚽', color: '#16a34a', pregunta: '¿Cada cuántos años se celebran los Juegos Olímpicos?', opciones: ['3 años', '4 años', '5 años', '2 años'], correcta: 1 },
          { categoria: 'Deportes ⚽', color: '#16a34a', pregunta: '¿Qué país ganó la Copa Mundial de Fútbol de la FIFA en 1986?', opciones: ['Alemania', 'Brasil', 'Argentina', 'Italia'], correcta: 2 },
          { categoria: 'Entretenimiento 🎬', color: '#db2777', pregunta: '¿Cómo se llama el villano principal en Star Wars que es padre de Luke Skywalker?', opciones: ['Palpatine', 'Darth Vader', 'Conde Dooku', 'Boba Fett'], correcta: 1 },
          { categoria: 'Entretenimiento 🎬', color: '#db2777', pregunta: '¿Qué película animada de Pixar transcurre principalmente en el Día de los Muertos en México?', opciones: ['Toy Story', 'Intensa-Mente', 'Coco', 'Up'], correcta: 2 },
          { categoria: 'Arte y Literatura 📚', color: '#7c3aed', pregunta: '¿Quién escribió la famosa novela "Don Quijote de la Mancha"?', opciones: ['Lope de Vega', 'Miguel de Cervantes', 'Federico García Lorca', 'Gabriel García Márquez'], correcta: 1 },
          { categoria: 'Arte y Literatura 📚', color: '#7c3aed', pregunta: '¿Quién pintó la obra maestra "La última cena"?', opciones: ['Vincent van Gogh', 'Pablo Picasso', 'Leonardo da Vinci', 'Claude Monet'], correcta: 2 }
        ];

        const letras = ['A', 'B', 'C', 'D'];
        let preguntasDisponibles = [...bancoPreguntas];
        let puntaje = 0;
        let respondidas = 0;
        let preguntaActual = null;

        const categoriaBadge = document.getElementById('categoria-badge');
        const progresoEl = document.getElementById('progreso-preguntas');
        const barraEl = document.getElementById('barra-progreso-trivia');
        const puntajePreguntas = document.getElementById('puntaje-preguntas');
        const preguntaTexto = document.getElementById('pregunta-texto');
        const opcionesContainer = document.getElementById('opciones-container');
        const feedbackPregunta = document.getElementById('feedback-pregunta');
        const btnSiguiente = document.getElementById('btn-siguiente');

        function cargarPregunta() {
          feedbackPregunta.textContent = '';
          btnSiguiente.style.display = 'none';

          if (preguntasDisponibles.length === 0) {
            categoriaBadge.textContent = '🏆 Resultado Final';
            categoriaBadge.style.background = '#22c55e';
            progresoEl.textContent = 'Completado';
            barraEl.style.width = '100%';
            preguntaTexto.innerHTML = `<div>🎉 ¡Terminaste la trivia!<br><span style="color:#38bdf8; font-size:1.5rem;">Puntaje final: ${puntaje} / ${bancoPreguntas.length * 10} pts</span></div>`;
            opcionesContainer.innerHTML = '';
            btnSiguiente.style.display = 'block';
            btnSiguiente.textContent = '🔄 Jugar de nuevo';
            audioManager.victoria();
            btnSiguiente.onclick = () => {
              preguntasDisponibles = [...bancoPreguntas];
              puntaje = 0;
              respondidas = 0;
              puntajePreguntas.textContent = '0 pts';
              btnSiguiente.textContent = 'Siguiente Pregunta ➡️';
              cargarPregunta();
            };
            return;
          }

          respondidas += 1;
          progresoEl.textContent = `Pregunta ${respondidas} / ${bancoPreguntas.length}`;
          barraEl.style.width = `${(respondidas / bancoPreguntas.length) * 100}%`;

          const indexAleatorio = Math.floor(Math.random() * preguntasDisponibles.length);
          preguntaActual = preguntasDisponibles.splice(indexAleatorio, 1)[0];

          categoriaBadge.textContent = preguntaActual.categoria;
          categoriaBadge.style.background = preguntaActual.color;
          preguntaTexto.textContent = preguntaActual.pregunta;
          opcionesContainer.innerHTML = '';

          preguntaActual.opciones.forEach((opcion, index) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.style.display = 'flex';
            btn.style.alignItems = 'center';
            btn.style.gap = '0.75rem';
            btn.style.textAlign = 'left';
            btn.style.padding = '0.75rem 1rem';
            btn.style.fontSize = '0.98rem';
            btn.style.fontWeight = '700';
            btn.style.width = '100%';
            btn.style.borderRadius = '12px';
            btn.style.background = 'rgba(30, 41, 59, 0.9)';
            btn.style.border = '1px solid rgba(148, 163, 184, 0.28)';
            btn.style.color = '#f8fafc';
            btn.style.cursor = 'pointer';
            btn.style.transition = 'all 0.18s ease';

            btn.innerHTML = `
              <span style="display:inline-flex; align-items:center; justify-content:center; width:28px; height:28px; border-radius:8px; background:rgba(168,85,247,0.22); color:#c084fc; font-weight:900; flex-shrink:0;">${letras[index]}</span>
              <span>${opcion}</span>
            `;

            btn.addEventListener('click', () => verificarRespuesta(index, btn));
            opcionesContainer.appendChild(btn);
          });
        }

        function verificarRespuesta(indexSeleccionado, botonSeleccionado) {
          const botones = opcionesContainer.querySelectorAll('button');
          botones.forEach(b => {
            b.disabled = true;
            b.style.cursor = 'default';
          });

          if (indexSeleccionado === preguntaActual.correcta) {
            botonSeleccionado.style.background = 'rgba(34, 197, 94, 0.25)';
            botonSeleccionado.style.borderColor = '#22c55e';
            feedbackPregunta.textContent = '✅ ¡Respuesta correcta! +10 pts';
            feedbackPregunta.style.color = '#22c55e';
            puntaje += 10;
            puntajePreguntas.textContent = `${puntaje} pts`;
            audioManager.vuelta();
          } else {
            botonSeleccionado.style.background = 'rgba(239, 68, 68, 0.25)';
            botonSeleccionado.style.borderColor = '#ef4444';
            botones[preguntaActual.correcta].style.background = 'rgba(34, 197, 94, 0.25)';
            botones[preguntaActual.correcta].style.borderColor = '#22c55e';
            feedbackPregunta.textContent = '❌ Incorrecto.';
            feedbackPregunta.style.color = '#ef4444';
            audioManager.colision();
          }

          btnSiguiente.style.display = 'block';
        }

        btnSiguiente.addEventListener('click', cargarPregunta);
        cargarPregunta();
      }
    },

    // =========================================================================
    // 4. MEMORIA — INTERFAZ TABLERO ARCADE NEÓN
    // =========================================================================
    memoria: {
      titulo: '🃏 Memoria — 16 Parejas',
      instrucciones: 'Volteá las cartas y encontrá las 16 parejas iguales en la menor cantidad de movimientos.',
      inicializar: () => {
        const FIGURAS_BASE = [
          { id: 'figura-1',  imagen: '', respaldo: '🏀', alt: 'Figura 1' },
          { id: 'figura-2',  imagen: '', respaldo: '🏁', alt: 'Figura 2' },
          { id: 'figura-3',  imagen: '', respaldo: '⚡', alt: 'Figura 3' },
          { id: 'figura-4',  imagen: '', respaldo: '🏆', alt: 'Figura 4' },
          { id: 'figura-5',  imagen: '', respaldo: '🧩', alt: 'Figura 5' },
          { id: 'figura-6',  imagen: '', respaldo: '⚽', alt: 'Figura 6' },
          { id: 'figura-7',  imagen: '', respaldo: '🌌', alt: 'Figura 7' },
          { id: 'figura-8',  imagen: '', respaldo: '🎮', alt: 'Figura 8' },
          { id: 'figura-9',  imagen: '', respaldo: '🔥', alt: 'Figura 9' },
          { id: 'figura-10', imagen: '', respaldo: '🚀', alt: 'Figura 10' },
          { id: 'figura-11', imagen: '', respaldo: '🛡️', alt: 'Figura 11' },
          { id: 'figura-12', imagen: '', respaldo: '💎', alt: 'Figura 12' },
          { id: 'figura-13', imagen: '', respaldo: '🎯', alt: 'Figura 13' },
          { id: 'figura-14', imagen: '', respaldo: '🌟', alt: 'Figura 14' },
          { id: 'figura-15', imagen: '', respaldo: '🕹️', alt: 'Figura 15' },
          { id: 'figura-16', imagen: '', respaldo: '👑', alt: 'Figura 16' }
        ];

        let imagenesSubidas = [];

        function obtenerFigurasActuales() {
          if (imagenesSubidas.length === 0) return FIGURAS_BASE;
          return FIGURAS_BASE.map((fig, i) => ({
            ...fig,
            imagen: imagenesSubidas[i % imagenesSubidas.length]
          }));
        }

        areaJuego.innerHTML = `
          <div style="display: flex; flex-direction: column; align-items: center; gap: 1rem; width: 100%; max-width: 680px; margin: 0 auto;">
            
            <!-- Marcador superior tipo consola -->
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(6, 182, 212, 0.35); border-radius: 16px; padding: 0.75rem 1.1rem; width: 100%; box-shadow: 0 12px 28px rgba(0,0,0,0.4);">
              <div style="display: flex; gap: 1.1rem; align-items: center; flex-wrap: wrap;">
                <div style="font-size: 0.88rem; color: #94a3b8; font-weight: 700;">Parejas: <span id="memoria-parejas" style="color: #38bdf8; font-weight: 900;">0 / 16</span></div>
                <div style="font-size: 0.88rem; color: #94a3b8; font-weight: 700;">Movs: <span id="memoria-movimientos" style="color: #c084fc; font-weight: 900;">0</span></div>
                <div style="font-size: 0.88rem; color: #94a3b8; font-weight: 700;">Tiempo: <span id="memoria-tiempo" style="color: #fbbf24; font-weight: 900;">00:00</span></div>
              </div>

              <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
                <label for="input-fotos-memoria" class="btn-secondary" style="cursor: pointer; margin: 0; padding: 0.42rem 0.75rem; font-size: 0.82rem;">
                  🖼️ Mis fotos
                </label>
                <input type="file" id="input-fotos-memoria" accept="image/*" multiple style="display: none;">
                <button type="button" id="btn-limpiar-fotos-memoria" class="btn-secondary" style="padding: 0.42rem 0.75rem; font-size: 0.82rem;">↩️ Emojis</button>
                <button type="button" id="btn-reiniciar-memoria" class="btn-secondary" style="padding: 0.42rem 0.75rem; font-size: 0.82rem;">🔄 Reiniciar</button>
              </div>
            </div>

            <!-- Contenedor del tablero -->
            <div style="background: rgba(9, 13, 22, 0.85); border: 1px solid rgba(168, 85, 247, 0.35); border-radius: 18px; padding: 1rem; width: 100%; box-shadow: 0 18px 40px rgba(0,0,0,0.5);">
              <div id="memoria-tablero" class="memory-grid"></div>
            </div>

            <div id="memoria-mensaje" style="font-weight: 800; font-size: 1.05rem; color: #22c55e; min-height: 1.5rem; text-align: center;"></div>
          </div>
        `;

        const tableroEl = document.getElementById('memoria-tablero');
        const parejasEl = document.getElementById('memoria-parejas');
        const movimientosEl = document.getElementById('memoria-movimientos');
        const tiempoEl = document.getElementById('memoria-tiempo');
        const mensajeEl = document.getElementById('memoria-mensaje');
        const btnReiniciar = document.getElementById('btn-reiniciar-memoria');
        const inputFotos = document.getElementById('input-fotos-memoria');
        const btnLimpiarFotos = document.getElementById('btn-limpiar-fotos-memoria');

        let primeraCarta = null;
        let bloqueo = false;
        let movimientos = 0;
        let parejasEncontradas = 0;
        let segundos = 0;
        let timerId = null;
        let juegoIniciado = false;

        function formatearSegundos(total) {
          const mins = Math.floor(total / 60);
          const segs = total % 60;
          return `${String(mins).padStart(2, '0')}:${String(segs).padStart(2, '0')}`;
        }

        function detenerCronometro() {
          if (timerId) {
            clearInterval(timerId);
            timerId = null;
          }
        }

        function iniciarCronometroSiNoEstaActivo() {
          if (juegoIniciado || timerId) return;
          juegoIniciado = true;
          timerId = setInterval(() => {
            segundos += 1;
            tiempoEl.textContent = formatearSegundos(segundos);
          }, 1000);
        }

        function mezclar(array) {
          const copia = [...array];
          for (let i = copia.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copia[i], copia[j]] = [copia[j], copia[i]];
          }
          return copia;
        }

        function prepararPartida() {
          const figuras = obtenerFigurasActuales();
          detenerCronometro();
          primeraCarta = null;
          bloqueo = false;
          movimientos = 0;
          parejasEncontradas = 0;
          segundos = 0;
          juegoIniciado = false;

          parejasEl.textContent = `0 / ${figuras.length}`;
          movimientosEl.textContent = '0';
          tiempoEl.textContent = '00:00';
          mensajeEl.textContent = '';

          const mazo = mezclar([...figuras, ...figuras]);
          tableroEl.innerHTML = '';

          mazo.forEach((figura, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'memory-card';
            btn.setAttribute('aria-label', `Carta ${idx + 1}`);

            const inner = document.createElement('div');
            inner.className = 'memory-card-inner';

            const front = document.createElement('div');
            front.className = 'memory-face memory-front';
            front.textContent = '?';

            const back = document.createElement('div');
            back.className = 'memory-face memory-back';

            if (figura.imagen) {
              const img = document.createElement('img');
              img.className = 'memory-img';
              img.src = figura.imagen;
              img.alt = figura.alt || figura.id;
              img.onerror = () => {
                img.remove();
                back.textContent = figura.respaldo || '🃏';
              };
              back.appendChild(img);
            } else {
              back.textContent = figura.respaldo || '🃏';
            }

            inner.appendChild(front);
            inner.appendChild(back);
            btn.appendChild(inner);

            const cartaObj = {
              indice: idx,
              figuraId: figura.id,
              elemento: btn,
              volteada: false,
              encontrada: false
            };

            btn.addEventListener('click', () => manejarClicCarta(cartaObj));
            tableroEl.appendChild(btn);
          });
        }

        function manejarClicCarta(carta) {
          if (bloqueo || carta.volteada || carta.encontrada) return;

          iniciarCronometroSiNoEstaActivo();
          carta.volteada = true;
          carta.elemento.classList.add('flipped');
          audioManager.adelanto();

          if (!primeraCarta) {
            primeraCarta = carta;
            return;
          }

          movimientos += 1;
          movimientosEl.textContent = String(movimientos);

          if (primeraCarta.figuraId === carta.figuraId) {
            primeraCarta.encontrada = true;
            carta.encontrada = true;
            primeraCarta.elemento.classList.add('matched');
            carta.elemento.classList.add('matched');
            primeraCarta = null;
            parejasEncontradas += 1;
            parejasEl.textContent = `${parejasEncontradas} / ${FIGURAS_BASE.length}`;
            audioManager.vuelta();

            if (parejasEncontradas === FIGURAS_BASE.length) {
              detenerCronometro();
              audioManager.victoria();
              mensajeEl.textContent = `🎉 ¡Ganaste! Encontraste las ${FIGURAS_BASE.length} parejas en ${movimientos} movimientos (${formatearSegundos(segundos)}).`;
            }
          } else {
            bloqueo = true;
            const cartaAnterior = primeraCarta;
            primeraCarta = null;

            setTimeout(() => {
              cartaAnterior.volteada = false;
              carta.volteada = false;
              cartaAnterior.elemento.classList.remove('flipped');
              carta.elemento.classList.remove('flipped');
              bloqueo = false;
            }, 750);
          }
        }

        inputFotos.addEventListener('change', (e) => {
          const archivos = Array.from(e.target.files || []).slice(0, 16);
          if (archivos.length === 0) return;

          imagenesSubidas = archivos.map((archivo) => URL.createObjectURL(archivo));
          prepararPartida();
          mensajeEl.textContent = `✅ Cargaste ${imagenesSubidas.length} imagen${imagenesSubidas.length === 1 ? '' : 'es'}.`;
          inputFotos.value = '';
        });

        btnLimpiarFotos.addEventListener('click', () => {
          imagenesSubidas = [];
          prepararPartida();
          mensajeEl.textContent = '↩️ Volviste a los emojis.';
        });

        btnReiniciar.addEventListener('click', prepararPartida);
        prepararPartida();

        cleanupJuegoActual = () => {
          detenerCronometro();
        };
      }
    }
  };

  // Función para cargar un juego
  function cargarJuego(nombreJuego) {
    const juego = juegos[nombreJuego];
    if (!juego) return;

    limpiarJuegoActual();

    tituloJuego.textContent = juego.titulo;
    instruccionesJuego.textContent = juego.instrucciones;

    menuPrincipal.classList.add('hidden');
    pantallaJuego.classList.remove('hidden');
    btnHome.classList.remove('hidden');

    juego.inicializar();
  }

  // Función para regresar al menú
  function mostrarMenu() {
    limpiarJuegoActual();
    pantallaJuego.classList.add('hidden');
    btnHome.classList.add('hidden');
    menuPrincipal.classList.remove('hidden');
    areaJuego.innerHTML = '';
  }

  // Asignar eventos de clic a las tarjetas del menú principal
  tarjetas.forEach(tarjeta => {
    tarjeta.addEventListener('click', () => {
      const nombreJuego = tarjeta.getAttribute('data-juego');
      cargarJuego(nombreJuego);
    });
  });

  // Asignar evento al botón de volver al menú
  btnHome.addEventListener('click', mostrarMenu);
});