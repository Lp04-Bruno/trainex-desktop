/** Lets the keyboard go on in the shown page. */
export function focusPage(): void {
  document.querySelector('main')?.focus({ preventScroll: true })
}

/** The same, but only when the button that had the focus is gone. */
export function keepFocus(): void {
  if (document.activeElement === document.body) focusPage()
}
