(() => {
  const root = document.querySelector('[data-campaign]');
  if (!root) return;

  const pieces = [
    { id: 'rvn-002', word: 'RIVANE', title: 'GREEN<br>TRIM POLO', kicker: 'THE RIVANE EDIT / 01', description: 'A sharp green polo, finished with a crisp contrast collar and sleeve trim.', background: 'showcase-scene-green.webp', product: 'showcase-green-cutout.webp', alt: 'Green Trim Polo' },
    { id: 'rvn-003', word: 'RIBBED', title: 'BLACK<br>RIBBED POLO', kicker: 'THE RIVANE EDIT / 02', description: 'A finely ribbed black polo with a cream collar — quiet contrast, strong presence.', background: 'showcase-scene-ribbed.webp', product: 'showcase-ribbed-cutout.webp', alt: 'Black Ribbed Polo' },
    { id: 'rvn-005', word: 'TEXTURE', title: 'BROWN<br>TEXTURED POLO', kicker: 'THE RIVANE EDIT / 03', description: 'Warm brown texture and a relaxed shape for everyday rotations.', background: 'showcase-scene-brown.webp', product: 'showcase-brown-cutout.webp', alt: 'Brown Textured Polo' },
    { id: 'rvn-001', word: 'CABLE', title: 'BLACK CABLE<br>ZIP POLO', kicker: 'THE RIVANE EDIT / 04', description: 'A refined cable knit with a clean half zip and sculpted collar.', background: 'showcase-scene-cable.webp', product: 'showcase-cable-cutout.webp', alt: 'Black Cable-Knit Zip Polo' },
    { id: 'rvn-004', word: 'QUARTER', title: 'BURGUNDY<br>QUARTER ZIP', kicker: 'THE RIVANE EDIT / 05', description: 'Deep burgundy, cream contrast sleeves and an easy quarter-zip finish.', background: 'showcase-scene-burgundy.webp', product: 'showcase-burgundy-cutout.webp', alt: 'Burgundy Quarter-Zip' }
  ];

  const select = key => root.querySelector(`[data-campaign-${key}]`);
  const product = select('product');
  const background = select('background');
  const title = select('title');
  const kicker = select('kicker');
  const description = select('description');
  const word = select('word');
  const count = select('count');
  const link = select('link');
  const section = root.closest('.hero--collection');
  let index = 0;
  let changing = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Decode the campaign imagery ahead of time so a swipe does not wait for
  // the next large image to load during the transition.
  const imageCache = pieces.flatMap(piece => [piece.background, piece.product]).map(file => {
    const image = new Image();
    image.src = `assets/${file}`;
    image.decode().catch(() => {});
    return image;
  });

  function show(next, direction = 1) {
    if (changing) return;
    changing = true;
    index = (next + pieces.length) % pieces.length;
    const piece = pieces[index];
    section.style.setProperty('--slide-direction', direction);
    section.classList.add('is-changing');
    window.setTimeout(() => {
      background.src = `assets/${piece.background}`;
      product.src = `assets/${piece.product}`;
      product.alt = piece.alt;
      word.textContent = piece.word;
      title.innerHTML = piece.title;
      kicker.textContent = piece.kicker;
      description.textContent = piece.description;
      count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(pieces.length).padStart(2, '0')}`;
      link.href = `product.html?id=${encodeURIComponent(piece.id)}`;
      window.requestAnimationFrame(() => {
        section.classList.remove('is-changing');
        changing = false;
      });
    }, reducedMotion.matches ? 0 : 180);
  }

  const scene = select('scene');
  const cursor = select('cursor');
  scene.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const interactive = event.target.closest('a, button');
    scene.classList.toggle('has-custom-cursor', !interactive);
    if (interactive) return;
    const bounds = scene.getBoundingClientRect();
    cursor.style.setProperty('--cursor-x', `${event.clientX - bounds.left}px`);
    cursor.style.setProperty('--cursor-y', `${event.clientY - bounds.top}px`);
  });
  scene.addEventListener('pointerleave', () => scene.classList.remove('has-custom-cursor'));
  let gesture = null;

  scene.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0) || event.target.closest('a, button')) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    if (event.pointerType === 'mouse') {
      scene.setPointerCapture(event.pointerId);
      scene.classList.add('is-dragging');
    }
  });
  scene.addEventListener('pointerup', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture = null;
    scene.classList.remove('is-dragging');
    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      const direction = dx < 0 ? 1 : -1;
      show(index + direction, direction);
    }
  });
  scene.addEventListener('pointercancel', () => {
    gesture = null;
    scene.classList.remove('is-dragging');
  });
  // Trackpad horizontal scrolling arrives as a series of wheel events. Treat
  // each continuous gesture as one slide, including its momentum events.
  let wheelDistance = 0;
  let wheelHandled = false;
  let wheelReset;
  scene.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    clearTimeout(wheelReset);
    wheelReset = setTimeout(() => { wheelDistance = 0; wheelHandled = false; }, 400);
    if (wheelHandled) return;
    if (changing) { wheelHandled = true; return; }
    wheelDistance += event.deltaX * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scene.clientWidth : 1);
    if (Math.abs(wheelDistance) >= 45) {
      wheelHandled = true;
      const direction = wheelDistance > 0 ? 1 : -1;
      show(index + direction, direction);
    }
  }, { passive: false });
  scene.addEventListener('keydown', event => {
    if (event.target !== scene || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    show(index + direction, direction);
  });
})();
