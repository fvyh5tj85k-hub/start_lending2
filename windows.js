(() => {
  const stage = document.querySelector('.steps-windows');
  const windows = new Map([...stage.querySelectorAll('.desktop-window')].map(element => [
    element, { element, x: 0, y: 0 },
  ]));
  const layers = [...windows.keys()].sort((first, second) =>
    Number(getComputedStyle(first).zIndex) - Number(getComputedStyle(second).zIndex)
  );
  let drag;

  function activate(element) {
    if (layers.at(-1) === element) return;
    layers.splice(layers.indexOf(element), 1);
    layers.push(element);
    layers.forEach((window, index) => window.style.zIndex = index + 1);
  }

  function move(state, x, y) {
    const { element } = state;
    const minX = -element.offsetLeft;
    const minY = -element.offsetTop;
    const maxX = minX + stage.clientWidth - element.offsetWidth;
    const maxY = minY + stage.clientHeight - element.offsetHeight;
    state.x = Math.min(maxX, Math.max(minX, x));
    state.y = Math.min(maxY, Math.max(minY, y));
    element.style.setProperty('--move-x', `${state.x}px`);
    element.style.setProperty('--move-y', `${state.y}px`);
  }

  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return;
    const element = event.target.closest('.desktop-window');
    if (!element) return;

    activate(element);
    const handle = event.target.closest('.window-titlebar');
    if (!handle) return;

    const origin = element.getBoundingClientRect();
    drag = {
      state: windows.get(element),
      pointer: event.pointerId,
      grabX: event.clientX - origin.left,
      grabY: event.clientY - origin.top,
    };
    element.classList.add('is-dragging');
    handle.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return;
    const { state, grabX, grabY } = drag;
    const bounds = stage.getBoundingClientRect();

    move(state,
      event.clientX - bounds.left - grabX - state.element.offsetLeft,
      event.clientY - bounds.top - grabY - state.element.offsetTop
    );
  });

  function endDrag(event) {
    if (drag?.pointer !== event.pointerId) return;
    drag.state.element.classList.remove('is-dragging');
    drag = undefined;
  }

  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(event, endDrag);
  }

  stage.addEventListener('focusin', event => {
    if (event.target.matches('.window-titlebar')) {
      activate(event.target.closest('.desktop-window'));
    }
  });

  const directions = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    ArrowUp: [0, -1], ArrowDown: [0, 1],
  };
  stage.addEventListener('keydown', event => {
    const direction = directions[event.key];
    if (!direction || !event.target.matches('.window-titlebar')) return;

    event.preventDefault();
    const state = windows.get(event.target.closest('.desktop-window'));
    const distance = event.shiftKey ? 32 : 12;
    move(state, state.x + direction[0] * distance, state.y + direction[1] * distance);
  });

  new ResizeObserver(() => {
    for (const state of windows.values()) {
      if (state.x || state.y) move(state, state.x, state.y);
    }
  }).observe(stage);
})();
