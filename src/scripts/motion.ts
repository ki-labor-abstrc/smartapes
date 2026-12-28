import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { mountComic } from "../comic/mount.ts";

gsap.registerPlugin(ScrollTrigger);

export function startMotion() {
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    for (const group of document.querySelectorAll<HTMLElement>("[data-words]")) {
      gsap.from(group.querySelectorAll("[data-word]"), {
        yPercent: 110,
        duration: 0.8,
        stagger: 0.04,
        ease: "power3.out",
        scrollTrigger: { trigger: group, start: "top 85%" },
      });
    }
    gsap.from("[data-solutions] article", {
      y: 80,
      opacity: 0,
      duration: 0.7,
      stagger: 0.12,
      ease: "power3.out",
      // Leaves the hover transition alone once the entrance is over.
      clearProps: "transform,opacity",
      scrollTrigger: { trigger: "[data-solutions]", start: "top 70%" },
    });

    const comic = document.querySelector<HTMLElement>("[data-comic]");
    return comic ? mountComic(comic) : undefined;
  });

  // Reading progress is information, not decoration, so it ignores reduced motion.
  gsap.fromTo(
    "[data-progress]",
    { scaleX: 0 },
    { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: true } },
  );
}
