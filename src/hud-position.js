const inset = 8;
const fraction = value => Math.max(0, Math.min(1, value));
const keyboardSteps = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };

export function enableHudPositioning(viewport, panel, resetButton, saved, save) {
  let position = Number.isFinite(saved?.x) && Number.isFinite(saved?.y)
    ? { x: fraction(saved.x), y: fraction(saved.y) }
    : null;
  let drag = null;

  function availableSpace() {
    return {
      x: Math.max(0, viewport.clientWidth - panel.offsetWidth - 2 * inset),
      y: Math.max(0, viewport.clientHeight - panel.offsetHeight - 2 * inset),
    };
  }

  function render() {
    panel.classList.toggle('positioned', Boolean(position));
    resetButton.disabled = !position;
    if (!position) {
      panel.style.left = '';
      panel.style.top = '';
      return;
    }
    const space = availableSpace();
    panel.style.left = `${inset + position.x * space.x}px`;
    panel.style.top = `${inset + position.y * space.y}px`;
  }

  function moveTo(clientX, clientY) {
    const viewportRect = viewport.getBoundingClientRect();
    const space = availableSpace();
    position = {
      x: fraction((clientX - viewportRect.left - viewport.clientLeft - inset) / Math.max(1, space.x)),
      y: fraction((clientY - viewportRect.top - viewport.clientTop - inset) / Math.max(1, space.y)),
    };
    render();
  }

  panel.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    const rect = panel.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top,
      startX: event.clientX, startY: event.clientY, moved: false };
    panel.setPointerCapture(event.pointerId);
    panel.classList.add('dragging');
    event.preventDefault();
  });
  panel.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 2) return;
    drag.moved = true;
    moveTo(event.clientX - drag.x, event.clientY - drag.y);
  });
  panel.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    if (drag.moved) save(position);
    drag = null;
    panel.classList.remove('dragging');
  });
  panel.addEventListener('keydown', event => {
    const step = keyboardSteps[event.code];
    if (!step || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = panel.getBoundingClientRect();
    moveTo(rect.left + step[0], rect.top + step[1]);
    save(position);
  });
  resetButton.addEventListener('click', () => {
    position = null;
    render();
    save(null);
  });

  const observer = new ResizeObserver(render);
  observer.observe(viewport);
  observer.observe(panel);
  render();
}
