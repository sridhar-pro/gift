// app/product-list/[slug]/page.jsx
import ProductPageClient from "./ProductPageClient";
import { categoryContent } from "@/app/data/products";
import { getCategoryBySlug, absUrl, SITE_URL } from "@/app/lib/hamper-helpers";

// app/product-list/[slug]/page.jsx
export async function generateMetadata({ params }) {
  const { slug } = params;
  const cat = getCategoryBySlug(slug);
  const fallback = categoryContent.default;

  const title =
    cat?.metaTitle || cat?.title || fallback.metaTitle || fallback.title;
  const description =
    cat?.metaDescription ||
    cat?.description ||
    fallback.metaDescription ||
    fallback.description;

  const imgPath = cat?.ogImage || cat?.image || "/default-og.jpg";
  const ogImage = absUrl(imgPath);
  const canonical = `${SITE_URL}/product-list/${slug}`;

  return {
    title,
    description,
    metadataBase: new URL(SITE_URL),
    alternates: { canonical },
    openGraph: {
      // ⬇️ Next.js allows: 'website','article','book','profile', 'music.*','video.*'
      type: "website",
      url: canonical,
      title,
      description,
      images: [{ url: ogImage }],
      siteName: "Yuukke",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

// ✅ Default export MUST be a component that returns JSX
export default function Page({ params }) {
  return <ProductPageClient slug={params.slug} />;
}
