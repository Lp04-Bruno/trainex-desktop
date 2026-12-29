export function focusPage(): void {
  document.querySelector('main')?.focus({ preventScroll: true })
}

export function keepFocus(): void {
  if (document.activeElement === document.body) focusPage()
}
