/** Long enough to read a card on a phone, where they are shown one at a time. */
const READING_MS = 8000;

/** The card whose stop is closest to a scroll position. */
export function nearest(stops: readonly number[], position: number) {
  const distances = stops.map((stop) => Math.abs(stop - position));
  return distances.indexOf(Math.min(...distances));
}

/** The card to show next, going round at both ends. The last cards may share a stop. */
export function turn(stops: readonly number[], current: number, step: 1 | -1) {
  const last = stops.indexOf(Math.max(...stops));
  const index = Math.min(current, last) + step;
  return index > last ? 0 : index < 0 ? last : index;
}

/**
 * Adds buttons, position dots and automatic advance to a native scroll-snap list. Swipe,
 * trackpad and keyboard keep working as the browser provides them.
 */
export function startCarousel(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>("[data-track]")!;
  const cards = [...track.children] as HTMLElement[];
  const dots = [...root.querySelectorAll<HTMLButtonElement>("[data-dot]")];
  const [previous, next] = root.querySelectorAll<HTMLButtonElement>("[data-step]");
  const autoplay = root.querySelector<HTMLButtonElement>("[data-autoplay]")!;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  /** Where a scroll in progress is heading, so quick clicks add up. */
  let target: number | undefined;
  let inView = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stops = () => {
    const end = track.scrollWidth - track.clientWidth;
    return cards.map((card) => Math.min(end, card.offsetLeft - cards[0]!.offsetLeft));
  };
  const goTo = (index: number) => {
    target = index;
    track.scrollTo({ left: stops()[index]! });
    wait();
  };
  const step = (direction: 1 | -1) => {
    const all = stops();
    goTo(turn(all, target ?? nearest(all, track.scrollLeft), direction));
  };
  /** Starts counting again, so it never advances right after the reader moved it. */
  const wait = () => {
    clearTimeout(timer);
    if (!inView || still.matches || "paused" in autoplay.dataset) return;
    timer = setTimeout(() => {
      // Keyboard readers inside the list are left alone.
      if (document.hidden || track.matches(":focus-visible")) wait();
      else step(1);
    }, READING_MS);
  };

  previous!.addEventListener("click", () => step(-1));
  next!.addEventListener("click", () => step(1));
  dots.forEach((dot, i) => dot.addEventListener("click", () => goTo(i)));
  autoplay.addEventListener("click", () => {
    const paused = autoplay.toggleAttribute("data-paused");
    autoplay.ariaLabel = paused ? "Play automatic slides" : "Pause automatic slides";
    wait();
  });

  const release = () => (target = undefined);
  track.addEventListener("scrollend", release);
  track.addEventListener("pointerdown", release);
  track.addEventListener("wheel", release, { passive: true });
  track.addEventListener("scroll", wait, { passive: true });
  still.addEventListener("change", wait);

  const visible = new Set<Element>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target: card, intersectionRatio } of entries) {
        if (intersectionRatio >= 0.7) visible.add(card);
        else visible.delete(card);
      }
      cards.forEach((card, i) => dots[i]!.setAttribute("aria-current", String(visible.has(card))));
    },
    { root: track, threshold: [0, 0.7, 1] },
  );
  cards.forEach((card) => observer.observe(card));

  new IntersectionObserver(
    ([entry]) => {
      inView = entry!.isIntersecting;
      wait();
    },
    { threshold: 0.4 },
  ).observe(track);
}
