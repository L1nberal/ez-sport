/** Resizing the picture is costly, and phones report many sizes while their bars slide away. */
const WAIT_MS = 100;

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** A field that opens the phone's keyboard, which must not squeeze the game. */
const typing = () => document.activeElement instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && !document.activeElement.matches('[type=radio]');

/** Fits the game to the part of the page that is really visible, and reports each new size. */
export function createViewport(onResize: () => void): Viewport {
  const size = { width: 0, height: 0 };
  let ratio = 0;
  const read = () => {
    const view = window.visualViewport;
    // Multiplying by the zoom gives the size without it.
    const width = Math.round(view ? view.width * view.scale : window.innerWidth);
    let height = Math.round(view ? view.height * view.scale : window.innerHeight);
    // The keyboard takes height only. If the phone was turned as well, the page itself knows the new size.
    if (typing()) height = width === size.width ? size.height : Math.max(height, window.innerHeight);
    if (width === 0 || height === 0) return;
    if (width === size.width && height === size.height && ratio === window.devicePixelRatio) return;
    size.width = width;
    size.height = height;
    ratio = window.devicePixelRatio;
    document.documentElement.style.setProperty('--app-width', `${width}px`);
    document.documentElement.style.setProperty('--app-height', `${height}px`);
    window.scrollTo(0, 0);
    onResize();
  };
  let timer = 0;
  const later = () => {
    timer ||= window.setTimeout(() => {
      timer = 0;
      read();
    }, WAIT_MS);
  };
  window.addEventListener('resize', later);
  window.addEventListener('orientationchange', later);
  window.visualViewport?.addEventListener('resize', later);
  // Phones move the page to show the field; afterwards everything goes back to its place.
  window.addEventListener('focusout', () => {
    window.scrollTo(0, 0);
    later();
  });
  read();
  return size;
}
