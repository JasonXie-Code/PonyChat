(() => {
  const gallery = document.querySelector('#gallery');
  const flip = document.querySelector('#flip');
  const cards = PonySprites.designs.map(design => {
    const card = document.createElement('article');
    card.className = 'card';
    const stage = document.createElement('div');
    stage.className = 'stage';
    const canvas = document.createElement('canvas');
    canvas.className = 'sprite';
    canvas.width = PonySprites.width;
    canvas.height = PonySprites.height;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', design.name + '的像素站姿');
    const details = document.createElement('div');
    details.className = 'details';
    const name = document.createElement('h2');
    name.textContent = design.name;
    const description = document.createElement('p');
    description.textContent = design.description;
    details.append(name, description);
    stage.append(canvas);
    card.append(stage, details);
    gallery.append(card);
    return { canvas, design };
  });

  let flipped = false;
  let walking = false;
  let lastFrame = -1;
  let pending = 0;
  let start = 0;
  function paint(step = -1) {
    for (const { canvas, design } of cards) PonySprites.render(canvas, design, step, false, flipped);
  }

  function animate(time) {
    if (!start) start = time;
    const frame = Math.floor((time - start) / 92) % PonySprites.frameCount;
    if (frame !== lastFrame) {
      paint(frame);
      lastFrame = frame;
    }
    pending = requestAnimationFrame(animate);
  }

  function setPose(pose) {
    walking = pose === 'walk';
    cancelAnimationFrame(pending);
    for (const { canvas, design } of cards) canvas.setAttribute('aria-label', design.name + (walking ? '的像素走路动画' : '的像素站姿'));
    lastFrame = -1;
    start = 0;
    if (walking) pending = requestAnimationFrame(animate);
    else paint();
  }

  function setZoom(zoom) {
    gallery.style.setProperty('--zoom', zoom);
    gallery.style.setProperty('--sprite-half-height', (PonySprites.height * zoom / 2) + 'px');
  }

  flip.addEventListener('click', () => {
    flipped = !flipped;
    flip.setAttribute('aria-pressed', String(flipped));
    paint(walking ? lastFrame : -1);
  });
  for (const control of document.querySelectorAll('[name="pose"]')) {
    control.addEventListener('change', () => { if (control.checked) setPose(control.value); });
  }
  for (const control of document.querySelectorAll('[name="zoom"]')) {
    control.addEventListener('change', () => { if (control.checked) setZoom(Number(control.value)); });
  }
  setZoom(Number(document.querySelector('[name="zoom"]:checked').value));
  setPose(document.querySelector('[name="pose"]:checked').value);
})();
