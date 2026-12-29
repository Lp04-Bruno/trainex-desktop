/** Lets the keyboard go on in the shown page, when the button that had the focus is gone. */
export function focusPage(): void {
  document.querySelector('main')?.focus({ preventScroll: true })
}
