(() => {
  "use strict";

  const definitions = {
    chest: {
      src: "images/items/chest.png", columns: 5, rows: 1,
      animations: {
        closed: { row: 0, start: 0, frames: 1, frameDuration: 1, loop: true },
        open: { row: 0, start: 1, frames: 4, frameDuration: 0.13, loop: false }
      }
    },
    key: {
      src: "images/items/Key.png", columns: 5, rows: 1,
      animations: {
        spin: { row: 0, start: 0, frames: 5, frameDuration: 0.13, loop: true }
      }
    },
    coin: {
      src: "images/items/coin.png", columns: 5, rows: 1,
      animations: {
        spin: { row: 0, start: 0, frames: 5, frameDuration: 0.11, loop: true }
      }
    },
    star: {
      src: "images/items/goal.png", columns: 5, rows: 1,
      animations: {
        idle: { row: 0, start: 0, frames: 5, frameDuration: 0.14, loop: true }
      }
    },
    tree: {
      src: "images/items/tree.png", columns: 1, rows: 1,
      animations: {
        idle: { row: 0, start: 0, frames: 1, frameDuration: 1, loop: true }
      }
    },
    rock: {
      src: "images/items/rock.png", columns: 5, rows: 1,
      animations: {
        idle: { row: 0, start: 0, frames: 1, frameDuration: 1, loop: true },
        destroy: { row: 0, start: 1, frames: 4, frameDuration: 0.14, loop: false }
      }
    },
    monkey: {
      src: "images/enemies/monkey.png", columns: 6, rows: 3,
      animations: {
        walkFront: { row: 0, start: 0, frames: 3, frameDuration: 0.18, loop: true },
        walkSide: { row: 0, start: 3, frames: 3, frameDuration: 0.18, loop: true },
        walkBack: { row: 1, start: 0, frames: 3, frameDuration: 0.18, loop: true },
        defeatedFront: { row: 1, start: 3, frames: 3, frameDuration: 0.20, loop: false },
        defeatedSide: { row: 2, start: 0, frames: 3, frameDuration: 0.20, loop: false },
        defeatedBack: { row: 2, start: 3, frames: 3, frameDuration: 0.20, loop: false }
      }
    },
    dragon: {
      src: "images/enemies/dragon.png", columns: 6, rows: 3,
      animations: {
        walkFront: { row: 0, start: 0, frames: 3, frameDuration: 0.18, loop: true },
        walkSide: { row: 0, start: 3, frames: 3, frameDuration: 0.18, loop: true },
        walkBack: { row: 1, start: 0, frames: 3, frameDuration: 0.18, loop: true },
        // La pose frontal es un fotograma de preparación; el ataque lateral
        // usa sus dos poses consecutivas para dar sensación de lanzamiento.
        attackFront: { row: 1, start: 3, frames: 1, frameDuration: 0.42, loop: false },
        attackSide: { row: 1, start: 4, frames: 2, frameDuration: 0.16, loop: false },
        defeated: { row: 2, start: 0, frames: 6, frameDuration: 0.12, loop: false }
      }
    },
    fireball: {
      src: "images/items/fire_ball.png", columns: 5, rows: 1,
      animations: {
        fly: { row: 0, start: 0, frames: 5, frameDuration: 0.09, loop: true }
      }
    }
  };

  const loaded = {};

  function scanFrames(image, definition, frameWidth, frameHeight) {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const frames = [];

    for (let row = 0; row < definition.rows; row++) {
      for (let col = 0; col < definition.columns; col++) {
        const left = Math.floor(col * frameWidth);
        const top = Math.floor(row * frameHeight);
        const right = Math.floor((col + 1) * frameWidth);
        const bottom = Math.floor((row + 1) * frameHeight);
        let minX = right, minY = bottom, maxX = left - 1, maxY = top - 1;

        for (let y = top; y < bottom; y++) {
          for (let x = left; x < right; x++) {
            if (pixels[(y * canvas.width + x) * 4 + 3] > 8) {
              minX = Math.min(minX, x);
              minY = Math.min(minY, y);
              maxX = Math.max(maxX, x);
              maxY = Math.max(maxY, y);
            }
          }
        }

        frames.push(maxX < minX
          ? { x: left, y: top, width: frameWidth, height: frameHeight }
          : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 });
      }
    }
    return frames;
  }


  // El dragón usa una cuadrícula de celdas cuadradas normalizadas.
  // El punto de apoyo se calcula a partir del componente corporal más grande,
  // no del centro de la silueta (que cambia cuando se mueve la cola o las alas).
  function findDragonFootAnchor(image, left, top, width, height) {
    const cell = document.createElement("canvas");
    cell.width = Math.ceil(width);
    cell.height = Math.ceil(height);
    const cellContext = cell.getContext("2d", { willReadFrequently: true });
    cellContext.drawImage(image, left, top, width, height, 0, 0, cell.width, cell.height);
    const data = cellContext.getImageData(0, 0, cell.width, cell.height).data;
    const w = cell.width, h = cell.height;
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let bestArea = 0;
    let bestAnchor = { x: w / 2, y: h - 1 };

    for (let start = 0; start < w * h; start++) {
      if (visited[start]) continue;
      const alpha = data[start * 4 + 3];
      if (alpha <= 8) { visited[start] = 1; continue; }

      let head = 0, tail = 0, area = 0;
      let bottom = -1, footLeft = w, footRight = -1;
      queue[tail++] = start;
      visited[start] = 1;

      while (head < tail) {
        const index = queue[head++];
        const px = index % w;
        const py = Math.floor(index / w);
        area++;
        if (py > bottom) {
          bottom = py;
          footLeft = px;
          footRight = px;
        } else if (py >= bottom - 2) {
          footLeft = Math.min(footLeft, px);
          footRight = Math.max(footRight, px);
        }

        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (!ox && !oy) continue;
            const nx = px + ox, ny = py + oy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const next = ny * w + nx;
            if (visited[next]) continue;
            visited[next] = 1;
            if (data[next * 4 + 3] > 8) queue[tail++] = next;
          }
        }
      }

      if (area > bestArea) {
        bestArea = area;
        bestAnchor = { x: (footLeft + footRight) / 2, y: bottom };
      }
    }
    return bestAnchor;
  }

  function normalizeDragonFrames(image, definition, frameWidth, frameHeight) {
    const size = 256;
    const anchorX = size / 2;
    const anchorY = 224;
    // Una escala común para todos los fotogramas: evita que una pose más
    // ancha (por ejemplo, con la cola extendida) reduzca o agrande el dragón.
    const scale = Math.min(0.70, (size * 0.94) / frameHeight, (size * 0.94) / frameWidth);
    const frames = [];

    for (let row = 0; row < definition.rows; row++) {
      for (let col = 0; col < definition.columns; col++) {
        const sourceX = col * frameWidth;
        const sourceY = row * frameHeight;
        const anchor = findDragonFootAnchor(
          image, sourceX, sourceY, frameWidth, frameHeight
        );
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        context.imageSmoothingEnabled = false;
        context.drawImage(
          image,
          sourceX, sourceY, frameWidth, frameHeight,
          anchorX - anchor.x * scale,
          anchorY - anchor.y * scale,
          frameWidth * scale,
          frameHeight * scale
        );
        frames.push({ canvas, width: size, height: size, anchorX, anchorY });
      }
    }
    return frames;
  }

  function loadImage(name, definition) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        const frameWidth = image.naturalWidth / definition.columns;
        const frameHeight = image.naturalHeight / definition.rows;
        if (!Number.isFinite(frameWidth) || !Number.isFinite(frameHeight) ||
            frameWidth <= 0 || frameHeight <= 0) {
          reject(new Error("Spritesheet inválido: " + name));
          return;
        }
        const frames = name === "dragon"
          ? normalizeDragonFrames(image, definition, frameWidth, frameHeight)
          : scanFrames(image, definition, frameWidth, frameHeight);
        loaded[name] = {
          image, definition, frameWidth, frameHeight, frames
        };
        resolve(loaded[name]);
      };
      image.onerror = () => reject(new Error("No se pudo cargar " + definition.src));
      image.src = definition.src;
    });
  }

  const ready = Promise.all(
    Object.entries(definitions).map(([name, definition]) => loadImage(name, definition))
  );

  class AnimatedSprite {
    constructor(name, animationName) {
      this.name = name;
      this.asset = loaded[name];
      if (!this.asset) throw new Error("El recurso aún no está cargado: " + name);
      this.animationName = null;
      this.frame = 0;
      this.elapsed = 0;
      this.finished = false;
      this.setAnimation(animationName, true);
    }

    setAnimation(animationName, restart = false) {
      const clip = this.asset.definition.animations[animationName];
      if (!clip) throw new Error("Animación desconocida: " + this.name + "." + animationName);
      if (this.animationName === animationName && !restart) return;

      this.animationName = animationName;
      this.clip = clip;
      this.frame = 0;
      this.elapsed = 0;
      this.finished = false;

      const bounds = [];
      for (let i = 0; i < clip.frames; i++) {
        const index = clip.row * this.asset.definition.columns + clip.start + i;
        bounds.push(this.asset.frames[index]);
      }
      // Igual que con el mono: cada animación calcula su propia caja de
      // referencia. Así caminar, atacar y caer derrotado no heredan las
      // dimensiones de poses con siluetas muy diferentes.
      if (this.name === "dragon") {
        // Todas las poses del dragón ocupan una celda fija de 256 × 256.
        this.clipWidth = 256;
        this.clipHeight = 256;
      } else {
        this.clipWidth = Math.max(...bounds.map(frame => frame.width));
        this.clipHeight = Math.max(...bounds.map(frame => frame.height));
      }
    }

    update(deltaTime) {
      if (this.finished) return;
      this.elapsed += Math.max(0, deltaTime);
      while (this.elapsed >= this.clip.frameDuration) {
        this.elapsed -= this.clip.frameDuration;
        if (this.frame + 1 < this.clip.frames) {
          this.frame++;
        } else if (this.clip.loop) {
          this.frame = 0;
        } else {
          this.frame = this.clip.frames - 1;
          this.finished = true;
          this.elapsed = 0;
          break;
        }
      }
    }

    draw(context, x, y, width, height, options = {}) {
      const column = this.clip.start + this.frame;
      const index = this.clip.row * this.asset.definition.columns + column;
      const frame = this.asset.frames[index];

      context.save();
      context.imageSmoothingEnabled = false;
      if (options.flipX) {
        context.translate(x * 2 + width, 0);
        context.scale(-1, 1);
      }

      if (this.name === "dragon") {
        // x/y son la caja de dibujo del enemigo; el anclaje se sitúa en
        // el centro de los pies y en la línea inferior de esa caja.
        const scale = Math.min(width / 256, height / 256);
        const drawX = x + width / 2 - frame.anchorX * scale;
        const drawY = y + height - frame.anchorY * scale;
        context.drawImage(frame.canvas, drawX, drawY, 256 * scale, 256 * scale);
      } else {
        const scale = Math.min(width / this.clipWidth, height / this.clipHeight);
        const drawWidth = frame.width * scale;
        const drawHeight = frame.height * scale;
        const drawX = x + (width - this.clipWidth * scale) / 2 +
          (this.clipWidth - frame.width) * scale / 2;
        const drawY = y + height - drawHeight;
        context.drawImage(
          this.asset.image,
          frame.x, frame.y, frame.width, frame.height,
          drawX, drawY, drawWidth, drawHeight
        );
      }
      context.restore();
    }

    get isFinished() {
      return this.finished;
    }
  }

  window.GameSprites = {
    ready,
    create(name, animationName) {
      return new AnimatedSprite(name, animationName);
    },
    definitions
  };
})();
