import { categoryContent } from "@/app/data/products";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://gift.yuukke.com";

export const slugify = (text) =>
  text
    ?.toString()
    ?.toLowerCase()
    ?.trim()
    ?.replace(/\s+/g, "-")
    ?.replace(/[^\w\-]+/g, "")
    ?.replace(/\-\-+/g, "-");

export const getCategoryBySlug = (slug) => {
  const all = Object.entries(categoryContent)
    .filter(([k]) => k !== "default")
    .map(([id, v]) => ({ id, ...v, slug: slugify(v.name) }));
  return all.find((x) => x.slug === slug) || null;
};

export const absUrl = (path) =>
  path?.startsWith("http")
    ? path
    : `${SITE_URL}${path?.startsWith("/") ? "" : "/"}${path || ""}`;
