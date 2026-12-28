import type { ImageMetadata } from "astro";

const collect = (modules: Record<string, { default: ImageMetadata }>) =>
  new Map(
    Object.entries(modules).map(([path, module]) => [
      path.split("/").at(-1)!.replace(".webp", ""),
      module.default,
    ]),
  );

const panels = collect(import.meta.glob("../assets/panels/*.webp", { eager: true }));

const find = (images: Map<string, ImageMetadata>, file: string) => {
  const image = images.get(file);
  if (!image) throw new Error(`Missing image: ${file}`);
  return image;
};

export const panelImage = (file: string) => find(panels, file);
