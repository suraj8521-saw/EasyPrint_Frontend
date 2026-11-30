export function scrollToCustomerTop(
  target?: HTMLElement | null,
  behavior: ScrollBehavior = "auto"
): void {
  requestAnimationFrame(() => {
    window.scrollTo({ top: 0, left: 0, behavior });
    if (target) {
      target.scrollIntoView({ behavior, block: "start" });
    }
  });
}