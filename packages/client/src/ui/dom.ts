/** Creates an element with a class, text and children. Text is never read as HTML. */
export function el<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  ...content: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...content);
  return element;
}

/**
 * Runs `action` on click. After a mouse click or a tap the button lets go of focus,
 * so that Space jumps again instead of pressing the button.
 */
export function onPress(button: HTMLButtonElement, action: (event: MouseEvent) => void): void {
  button.type = 'button';
  button.addEventListener('click', (event) => {
    if (event.detail > 0) button.blur();
    action(event);
  });
}

export const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
