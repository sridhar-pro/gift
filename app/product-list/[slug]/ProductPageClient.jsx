"use client";
import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { useRouter, useParams } from "next/navigation";
import PopupForm from "../../components/PopupForm2";
import Related from "../../Home/Related";
import PopupForm1 from "../../components/PopupForm";
import {
  ArrowLeft,
  Minus,
  Plus,
  MessageCircle,
  ShoppingCart,
} from "lucide-react";
import VariantControls from "@/app/components/VariantControls";
import { useAuth } from "@/app/utills/AuthContext";

const IMAGE_BASE = "https://marketplace.yuukke.com/assets/uploads";
const ensureImageUrl = (src) => {
  if (!src) return "/default-product.jpg";
  if (typeof src !== "string") return "/default-product.jpg";
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith("/")) return src;
  if (/assets\/uploads|uploads\//i.test(src)) {
    return `https://marketplace.yuukke.com/${src.replace(/^\/+/, "")}`;
  }
  return `${IMAGE_BASE}/${src.replace(/^\/+/, "")}`;
};

// normalize and helpers
const asNumber = (v) => {
  const n = Number(v);
  return Number.isNaN(n) ? 0 : n;
};

// --- STRICT isVariant: only true when is_variant === 1 (numeric or string "1") ---
const isVariant = (p) => {
  if (!p) return false;

  const prefer = p.is_variant ?? p.isVariant ?? p.isVariantFlag ?? null;

  if (prefer !== null && prefer !== undefined) {
    if (Number(prefer) === 1) return true;
    if (String(prefer) === "1") return true;
  }

  const rawVal =
    p.raw && (p.raw.is_variant ?? p.raw.isVariant ?? p.raw.is_variant_flag);
  if (rawVal !== undefined && rawVal !== null) {
    if (Number(rawVal) === 1) return true;
    if (String(rawVal) === "1" || rawVal === true || String(rawVal) === "true")
      return true;
  }

  return false;
};

// keep the old generic variantsFor helper (still useful outside component)
const variantsFor = (p) => {
  if (!p) return [];
  if (!isVariant(p)) return [];

  if (Array.isArray(p.product_variants) && p.product_variants.length)
    return p.product_variants;
  if (Array.isArray(p.variants) && p.variants.length) return p.variants;
  if (Array.isArray(p.variant_list) && p.variant_list.length)
    return p.variant_list;
  if (Array.isArray(p.options) && p.options.length) return p.options;

  const keys = Object.keys(p);
  for (const k of keys) {
    const val = p[k];
    if (Array.isArray(val) && val.length && typeof val[0] === "object") {
      const first = val[0];
      if (first.id || first.variant_id || first.name || first.title) return val;
    }
  }
  return [];
};

/**
 * Hook: useHamperVariantFlag
 * - accepts an idOrSlug hint (may be null)
 * - reads localStorage.selectedCategoryId if available
 * - hits /api/getsinglehamper and returns { loading, isVariant, error }
 */
const useHamperVariantFlag = (slugToFetch) => {
  const [loading, setLoading] = useState(true);
  const [isVariantFlag, setIsVariantFlag] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    const doFetch = async (slugValue) => {
      try {
        // console.log("🔥 FINAL SLUG VALUE GOING TO API:", slugValue);

        const authToken =
          typeof window !== "undefined"
            ? localStorage.getItem("authToken")
            : null;

        // console.log("🔐 TOKEN USED:", authToken);

        const payload = { id: slugValue };
        // console.log("📦 PAYLOAD SENT TO API (1st attempt):", payload);

        const resp = await fetch("/api/getsinglehamper", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify(payload),
        });

        // 401 retry
        if (resp.status === 401) {
          // console.log("⚠️ TOKEN EXPIRED → RETRYING WITHOUT TOKEN");

          if (typeof window !== "undefined") {
            localStorage.removeItem("authToken");
          }

          const retryPayload = { id: slugValue };
          // console.log("📦 PAYLOAD SENT TO API (retry):", retryPayload);

          const r2 = await fetch("/api/getsinglehamper", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(retryPayload),
          });

          if (!r2.ok) throw new Error(`getsinglehamper failed: ${r2.status}`);

          return await r2.json();
        }

        if (!resp.ok) throw new Error(`getsinglehamper failed: ${resp.status}`);

        const data = await resp.json();
        // console.log("📥 API RESPONSE JSON:", data);

        return data;
      } catch (err) {
        console.error("❌ useHamperVariantFlag fetch error:", err);
        return null;
      }
    };

    (async () => {
      setLoading(true);
      setError(null);

      try {
        // 1️⃣ First priority: slug passed from component
        let slugValue = slugToFetch ? String(slugToFetch) : null;
        // console.log("🔍 INITIAL slugToFetch:", slugToFetch);
        // console.log("🔍 AFTER STRING CAST:", slugValue);

        // 2️⃣ Fallback to localStorage
        if (!slugValue && typeof window !== "undefined") {
          slugValue = localStorage.getItem("selectedCategorySlug");
          // console.log("📦 FALLBACK LOCALSTORAGE SLUG:", slugValue);
        }

        // 3️⃣ If still no slug → error
        if (!slugValue) {
          // console.log("🚨 NO SLUG FOUND ANYWHERE!");
          if (mounted) {
            setIsVariantFlag(false);
            setError("No slug found to fetch");
            setLoading(false);
          }
          return;
        }

        // 🔥 LOG what will be used for actual fetch
        // console.log("🏁 USING SLUG FOR FETCH:", slugValue);

        const json = await doFetch(slugValue);

        if (!mounted) return;

        if (json?.data) {
          const d = json.data;

          // console.log("🧩 RECEIVED DATA:", d);

          const flag =
            Number(d.is_variant) === 1 || String(d.is_variant) === "1";

          setIsVariantFlag(Boolean(flag));
        } else {
          setIsVariantFlag(false);
          setError("No data returned");
        }
      } catch (err) {
        setError(String(err));
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [slugToFetch]);

  return { loading, isVariant: isVariantFlag, error };
};

/**
 * VariantModal — dedicated modal to list variants and allow picking.
 * Props:
 * - openVariantModal: null or { product, variants }
 * - onClose: () => void
 * - onSelect: (productId, variant) => void
 * - getSavedVariantFor: function to show current selection
 */
function VariantModal({
  openVariantModal,
  onClose,
  onSelect,
  getSavedVariantFor,
}) {
  if (!openVariantModal) return null;
  const { product, variants } = openVariantModal;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[1200] flex items-center justify-center p-4"
    >
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h3 className="text-lg font-semibold text-gray-800">
            Select Variant — {product?.name}
          </h3>
          <button
            onClick={onClose}
            className="text-gray-600 hover:text-black px-2 py-1"
            aria-label="Close variant modal"
          >
            ✕
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-2">
          {variants && variants.length ? (
            variants.map((v) => {
              const saved = getSavedVariantFor(product.id);
              const isSelected = saved && String(saved.id) === String(v.id);
              const img =
                v.front_view ||
                v.back_view ||
                v.top_view ||
                v.bottom_view ||
                v.side_view ||
                v.zoom_view ||
                v.image ||
                "/no-image.png";
              return (
                <button
                  key={v.id ?? JSON.stringify(v)}
                  onClick={() => {
                    onSelect(product.id, v);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 p-3 border rounded-lg transition text-left ${
                    isSelected
                      ? "border-gray-800 bg-gray-50"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <img
                    src={ensureImageUrl(img)}
                    alt={v.name || "variant"}
                    className="w-14 h-14 object-cover rounded-md border flex-shrink-0"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-gray-900">{v.name}</p>
                      {/* {v.price !== undefined && (
                        <p className="text-sm text-gray-700">{`₹ ${parseFloat(
                          String(v.price || "0")
                        ).toFixed(2)}`}</p>
                      )} */}
                    </div>
                    {v.description && (
                      <p className="text-xs text-gray-500 mt-1">
                        {v.description}
                      </p>
                    )}
                  </div>
                </button>
              );
            })
          ) : (
            <p className="text-gray-600">
              No variants available for this product.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ProductListInner() {
  const router = useRouter();
  const params = useParams();
  const slug = params?.slug; // may be an id string or slug

  const [openVariantModal, setOpenVariantModal] = useState(null);

  const { getValidToken, isAuthReady } = useAuth();

  const [category, setCategory] = useState(null); // API-driven category object only
  const [products, setProducts] = useState([]);
  const [staticProductsForCat, setStaticProductsForCat] = useState([]); // still used as image-array shaped list derived from API products
  const [categoryContentsForName, setCategoryContentsForName] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // local indicator (kept for backward compat) but UI now primarily uses hook result
  const [hamperIsVariant, setHamperIsVariant] = useState(false);

  const [selectedOption, setSelectedOption] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [savedVariants, setSavedVariants] = useState(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = JSON.parse(localStorage.getItem("selectedVariants")) || {};
      // normalize so each value is an object { id, name, ... } when possible
      const normalized = {};
      Object.entries(raw).forEach(([k, v]) => {
        if (!v) return;
        if (typeof v === "object" && v.id !== undefined)
          normalized[String(k)] = v;
        else normalized[String(k)] = { id: v }; // convert bare id to object
      });
      localStorage.setItem("selectedVariants", JSON.stringify(normalized));
      return normalized;
    } catch (e) {
      return {};
    }
  });
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const openPopup = () => setIsPopupOpen(true);
  const closePopup = () => setIsPopupOpen(false);

  const [isOpen, setIsOpen] = useState(false);
  const [formMode, setFormMode] = useState("quotation");

  const slugify = (text) =>
    text
      ?.toString()
      ?.toLowerCase()
      ?.trim()
      ?.replace(/\s+/g, "-")
      ?.replace(/[^\w\-]+/g, "")
      ?.replace(/\-\-+/g, "-");

  // Use the hook to fetch category-level is_variant independently.
  // We pass slug as hint; hook will prefer localStorage.selectedCategoryId if present.
  const { loading: variantFlagLoading, isVariant: categoryVariantEnabled } =
    useHamperVariantFlag(slug);

  useEffect(() => {
    if (!isAuthReady) {
      return;
    }

    if (!slug && typeof window === "undefined") {
      return;
    }

    let mounted = true;

    const fetchSingleHamperJson = async (slugToFetch) => {
      try {
        const token = await getValidToken();

        // ❗ ALWAYS SEND STRING – NO NUMBER CASTING
        const body = { id: slugToFetch };

        const resp = await fetch("/api/getsinglehamper", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(body),
        });

        if (resp.status === 401) {
          if (typeof window !== "undefined") {
            localStorage.removeItem("authToken");
          }

          const retryBody = { id: slugToFetch }; // still string

          const r2 = await fetch("/api/getsinglehamper", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(retryBody),
          });

          if (!r2.ok) throw new Error(`Retry failed ${r2.status}`);
          return await r2.json();
        }

        if (!resp.ok) throw new Error(`getsinglehamper failed: ${resp.status}`);
        return await resp.json();
      } catch (err) {
        console.error("fetchSingleHamperJson error:", err);
        return null;
      }
    };

    const init = async () => {
      try {
        setLoading(true);

        // Always use router slug first
        let resolvedSlug = slug;

        // If router slug missing (eg: direct refresh), fallback to LS
        if (!resolvedSlug && typeof window !== "undefined") {
          resolvedSlug = localStorage.getItem("selectedCategorySlug");
        }

        // If still no slug → redirect
        if (!resolvedSlug) {
          console.warn("No category slug found — redirecting home.");
          router.push("/");
          return;
        }

        // Sync LS with latest slug always
        if (typeof window !== "undefined") {
          localStorage.setItem("selectedCategorySlug", resolvedSlug);
        }

        // 3️⃣ Still no slug? → redirect
        if (!resolvedSlug) {
          console.warn("No category slug found — redirecting home.");
          router.push("/");
          return;
        }

        // 4️⃣ Fetch using slug STRING
        const json = await fetchSingleHamperJson(resolvedSlug);
        if (!mounted) return;

        // ⚠️ EVERYTHING BELOW THIS LINE IS 100% UNCHANGED
        // -----------------------------------------------------
        if (json && json.data) {
          const d = json.data;

          const mapped = {
            id: String(d.id),
            name: d.name || "",
            title: d.name || "",
            description: d.desc || d.meta_desc || "",
            tagline: (d.desc || "").split(/\r?\n/)[0] || "",
            features: (d.sub_desc || d.desc || "")
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 5),
            price: Math.round(
              (parseFloat(String(d.price || "0").replace(/,/g, "")) || 0) * 100
            ),
            image: ensureImageUrl(
              d.image ||
                d.p_image ||
                (Array.isArray(d.product_image) ? d.product_image[0] : null)
            ),
            product_image: Array.isArray(d.product_image)
              ? d.product_image.map((i) => ensureImageUrl(i))
              : d.p_image
              ? [ensureImageUrl(d.p_image)]
              : d.image
              ? [ensureImageUrl(d.image)]
              : [],
            is_variant: Number(d.is_variant) || 0,
            outofstock:
              d.out_of_stock === "1" ||
              d.out_of_stock === 1 ||
              d.out_of_stock === "true" ||
              d.out_of_stock === true,
            metaTitle: d.meta_title || "",
            metaDescription: d.meta_desc || "",
            tag: d.tag || "",
            created_at: d.created_at || null,

            // ✅ NEW: minimum order
            minimum_order_limit:
              d.minimum_order_limit != null
                ? Number(d.minimum_order_limit)
                : d.min_qty != null
                ? Number(d.min_qty)
                : 0,

            raw: d,
          };

          let productList = [];
          if (Array.isArray(d.products)) productList = d.products;
          else if (d.products && typeof d.products === "object")
            productList = [d.products];

          const normalizedProducts = productList.map((p) => {
            const clone = { ...(p || {}) };

            if (clone.product_image && !Array.isArray(clone.product_image))
              clone.product_image = [clone.product_image];
            if (!clone.product_image && clone.p_image)
              clone.product_image = [clone.p_image];

            clone.product_image = (clone.product_image || []).map((i) =>
              ensureImageUrl(i)
            );

            if (clone.p_image) clone.p_image = ensureImageUrl(clone.p_image);
            if (clone.image) clone.image = ensureImageUrl(clone.image);

            clone.is_variant = asNumber(clone.is_variant) === 1 ? 1 : 0;

            const maybeVariants =
              Array.isArray(clone.product_variants) &&
              clone.product_variants.length
                ? clone.product_variants
                : Array.isArray(clone.variants) && clone.variants.length
                ? clone.variants
                : Array.isArray(clone.variant_list) && clone.variant_list.length
                ? clone.variant_list
                : Array.isArray(clone.options) && clone.options.length
                ? clone.options
                : [];

            clone.product_variants = (maybeVariants || []).map((v) => {
              const vv = { ...(v || {}) };
              vv.id =
                vv.id ??
                vv.variant_id ??
                vv.variantId ??
                vv.option_id ??
                vv.optionId ??
                null;
              vv.name =
                vv.name ??
                vv.title ??
                vv.label ??
                `Variant ${String(vv.id ?? "")}`;
              vv.price =
                vv.price ??
                vv.variant_price ??
                vv.price_in_units ??
                vv.unit_price ??
                vv.mrp ??
                null;
              return vv;
            });

            clone.raw = clone.raw ?? p;

            return clone;
          });

          if (mapped?.is_variant === 1) {
            normalizedProducts.forEach((prod) => {
              prod.is_variant = 1;
            });
          }

          setProducts(normalizedProducts);

          const mappedStaticProducts = normalizedProducts.map((p) => {
            const src =
              p.p_image ||
              (Array.isArray(p.product_image) && p.product_image[0]) ||
              p.image ||
              null;
            return { image: ensureImageUrl(src) };
          });

          const rawDesc = String(d.content || "");
          const descLines = rawDesc
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);

          setHamperIsVariant(mapped?.is_variant === 1);
          setCategory(mapped);
          setStaticProductsForCat(mappedStaticProducts);
          setCategoryContentsForName({ [mapped.name]: descLines });

          if (typeof window !== "undefined")
            localStorage.setItem("selectedCategorySlug", resolvedSlug);
        } else {
          console.warn(
            "getsinglehamper returned no data in API-only mode — redirecting home."
          );
          router.push("/");
        }
      } catch (err) {
        console.error("init error:", err);
        router.push("/");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    init();

    return () => {
      mounted = false;
    };
  }, [slug, router, isAuthReady]);

  // currentCategoryContent now strictly from API-driven `category`
  const currentCategoryContent = category;
  const defaultCatalogue = currentCategoryContent?.name || "";

  const rawMinLimit = currentCategoryContent?.minimum_order_limit;

  // If value is 0 / null / undefined → fallback to 1
  const minLimit = rawMinLimit && rawMinLimit > 0 ? rawMinLimit : 1;

  const increaseQuantity = () => setQuantity((prev) => prev + 1);

  const decreaseQuantity = () =>
    setQuantity((prev) => {
      const next = prev - 1;
      return next < minLimit ? prev : next;
    });

  useEffect(() => {
    if (!currentCategoryContent) return;

    const raw = currentCategoryContent.minimum_order_limit;
    const limit = raw && raw > 0 ? raw : 1;

    setQuantity((prev) => (prev < limit ? limit : prev));
  }, [currentCategoryContent?.minimum_order_limit]);

  // Only use API-driven category contents derived above — NO static fallbacks
  const resolvedCategoryContents =
    (categoryContentsForName &&
      categoryContentsForName[currentCategoryContent?.name]) ||
    null;

  const allImages = (() => {
    const imgs = [];
    if (
      currentCategoryContent?.product_image &&
      Array.isArray(currentCategoryContent.product_image)
    )
      imgs.push(...currentCategoryContent.product_image);
    if (currentCategoryContent?.image)
      imgs.push(ensureImageUrl(currentCategoryContent.image));

    products.forEach((p) => {
      if (p.product_image && Array.isArray(p.product_image))
        imgs.push(...p.product_image);
      if (p.p_image) imgs.push(ensureImageUrl(p.p_image));
      if (p.image) imgs.push(ensureImageUrl(p.image));
    });

    staticProductsForCat.forEach((sp) => {
      if (sp?.image) imgs.push(ensureImageUrl(sp.image));
    });

    return Array.from(new Set(imgs.filter(Boolean)));
  })();

  useEffect(() => {
    if (allImages.length > 0) setActiveImg(allImages[0]);
    else setActiveImg("/default-product.jpg");
  }, [allImages.join?.(","), products.length, staticProductsForCat.length]);

  useEffect(() => {
    if (!currentCategoryContent?.price) return;

    const itemPrice = currentCategoryContent.price / 100;
    const discountedPrice = quantity >= 26 ? itemPrice * 0.9 : itemPrice;
    const totalPrice = discountedPrice * quantity;

    localStorage.setItem(
      "checkoutSummary",
      JSON.stringify({
        quantity,
        totalPrice: totalPrice.toFixed(2),
        perItemPrice: discountedPrice.toFixed(2),
        discountApplied: quantity >= 26,
        timestamp: new Date().toISOString(),
      })
    );
  }, [quantity, currentCategoryContent]);

  // persist savedVariants whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem("selectedVariants", JSON.stringify(savedVariants));
    } catch (e) {
      // ignore
    }
  }, [savedVariants]);

  const handleSelectVariant = (productId, variant) => {
    setSavedVariants((prev) => {
      const next = { ...(prev || {}), [String(productId)]: variant };
      try {
        localStorage.setItem("selectedVariants", JSON.stringify(next));
      } catch (e) {}
      return next;
    });

    const prod = products.find((p) => String(p.id) === String(productId));
    if (prod) setSelectedProduct(prod);
    setSelectedVariant(variant);
  };

  const getSavedVariantFor = (productId) =>
    savedVariants && savedVariants[String(productId)]
      ? savedVariants[String(productId)]
      : null;

  const formatVariantPrice = (price) => {
    const n = parseFloat(String(price || "0")) || 0;
    return `₹ ${n.toFixed(2)}`;
  };

  // wrapper: respects category-level flag (hamperIsVariant) OR product-level flag
  const variantsForProduct = (p) => {
    if (!p) return [];
    // If category-level indicates variants, treat product as variant-capable.
    if (!hamperIsVariant && !isVariant(p)) return [];
    // Now reuse the generic variantsFor to find variant arrays
    if (Array.isArray(p.product_variants) && p.product_variants.length)
      return p.product_variants;
    if (Array.isArray(p.variants) && p.variants.length) return p.variants;
    if (Array.isArray(p.variant_list) && p.variant_list.length)
      return p.variant_list;
    if (Array.isArray(p.options) && p.options.length) return p.options;

    const keys = Object.keys(p);
    for (const k of keys) {
      const val = p[k];
      if (Array.isArray(val) && val.length && typeof val[0] === "object") {
        const first = val[0];
        if (first.id || first.variant_id || first.name || first.title)
          return val;
      }
    }
    return [];
  };

  // returns number of products that have variant objects but don't have one selected
  const variantMissingCount = () => {
    return products.filter((p) => {
      const variants = variantsForProduct(p);
      if (!variants || variants.length === 0) return false; // no real variants => ignore
      const saved = getSavedVariantFor(p.id);
      return !saved;
    }).length;
  };
  const isCheckoutDisabled = () => variantMissingCount() > 0;

  // Build payload map { "<productId>": <variantId>, ... }
  const getVariantIdsForPayload = () => {
    const map = {};
    if (!savedVariants) return map;
    Object.entries(savedVariants).forEach(([prodId, v]) => {
      if (!v) return;
      if (typeof v === "object" && v.id !== undefined)
        map[String(prodId)] = Number(v.id);
      else if (!isNaN(Number(v))) map[String(prodId)] = Number(v);
    });
    return map;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#A00030]"></div>
      </div>
    );
  }

  const handleCheckout = async () => {
    try {
      if (isCheckoutDisabled()) {
        const missing = variantMissingCount();
        alert(
          `Please select variant${missing > 1 ? "s" : ""} for ${missing} item${
            missing > 1 ? "s" : ""
          } before proceeding.`
        );
        return;
      }

      localStorage.removeItem("ownHamperCheckout");

      const generateUserToken = () => {
        const digits = Array.from({ length: 10 }, () =>
          Math.floor(Math.random() * 10)
        ).join("");
        const letters = Array.from({ length: 8 }, () =>
          String.fromCharCode(97 + Math.floor(Math.random() * 26))
        ).join("");
        return digits + letters;
      };

      const userToken = generateUserToken();
      localStorage.setItem("user_token", userToken);

      const payload = {
        product: selectedProduct,
        category,
        categoryContent: currentCategoryContent,
        quantity,
        selectedVariants: savedVariants,
        selectedContents: resolvedCategoryContents || [],
      };

      localStorage.setItem("checkoutData", JSON.stringify(payload));

      const itemPrice = currentCategoryContent?.price
        ? currentCategoryContent.price / 100
        : 0;
      const discountedPrice = quantity >= 26 ? itemPrice * 0.9 : itemPrice;
      const totalPrice = discountedPrice * quantity;

      localStorage.setItem(
        "checkoutSummary",
        JSON.stringify({
          totalPrice: totalPrice.toFixed(2),
          perItemPrice: discountedPrice.toFixed(2),
          discountApplied: quantity >= 26,
          timestamp: new Date().toISOString(),
        })
      );

      const hamperId =
        (category && category.id) ||
        localStorage.getItem("selectedCategoryId") ||
        "";
      const authToken = localStorage.getItem("authToken") || null;

      const variantIds = getVariantIdsForPayload();

      const resp = await fetch("/api/add_to_cart_hamper_single", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          user_token: String(userToken),
          hamper_id: String(hamperId),
          qty: Number(quantity) || 1,
          variant_ids: variantIds,
        }),
      });

      if (resp.ok) {
        const data = await resp.json().catch(() => null);
        if (data?.cart_id) {
          localStorage.setItem("cart_id", String(data.cart_id));
        }
      } else {
        console.warn("add_to_cart_hamper_single failed", resp.status);
      }

      localStorage.setItem("fromHamperCheckout", "1");

      router.push("/checkout");
    } catch (err) {
      console.error("handleCheckout error:", err);
      try {
        localStorage.setItem("fromHamperCheckout", "1");
      } catch (e) {}
      router.push("/checkout");
    }
  };

  const handleBack = () => router.back();

  // Determine final gate: category-level flag must be true and products must have variants
  const showAnyVariantControls =
    Boolean(categoryVariantEnabled || hamperIsVariant) &&
    products.some((p) => variantsForProduct(p).length > 0);

  return (
    <div className="min-h-screen bg-gray-50 font-gift">
      {/* Variant modal (single source of truth) */}
      <VariantModal
        openVariantModal={openVariantModal}
        onClose={() => setOpenVariantModal(null)}
        onSelect={handleSelectVariant}
        getSavedVariantFor={getSavedVariantFor}
      />

      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={handleBack}
                className="p-2 rounded-full hover:bg-gray-100 transition-colors"
              >
                <ArrowLeft className="h-6 w-6 text-gray-700" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  {category?.name?.split("|")[0]?.trim() || "Gift Product"}
                </h1>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Category Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left */}
          <div className="flex flex-col gap-4">
            <div className="flex md:hidden">
              <h2 className="text-3xl font-bold text-[#A00030] mb-3">
                {currentCategoryContent?.title?.split("|")[0]?.trim() || ""}
              </h2>
            </div>

            <motion.div
              key={activeImg}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="relative w-full aspect-square bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl overflow-hidden shadow-md"
            >
              <Image
                src={ensureImageUrl(activeImg)}
                alt="Selected product"
                fill
                className="object-contain p-6"
                sizes="(max-width: 1024px) 100vw, 50vw"
                priority
              />
            </motion.div>

            <div className="flex gap-3 overflow-x-auto scrollbar-hide">
              {allImages.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImg(img)}
                  className={`relative w-20 h-20 flex-shrink-0 rounded-md border overflow-hidden ${
                    activeImg === img
                      ? "border-gray-800"
                      : "border-gray-200 hover:border-gray-400"
                  }`}
                >
                  <Image
                    src={ensureImageUrl(img)}
                    alt={`thumb-${idx}`}
                    fill
                    className="object-contain p-1"
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    priority
                  />
                </button>
              ))}
            </div>

            <p className="text-gray-700 text-justify">
              {currentCategoryContent?.description}
            </p>

            {/* Mobile Price & Checkout */}
            <div className="flex md:hidden flex-col w-full mt-4 space-y-3">
              <div className="mb-6 space-y-2">
                {/* Main price row */}
                <div className="flex items-end gap-3">
                  <p className="text-4xl font-bold text-gray-900 leading-none">
                    ₹ {((currentCategoryContent?.price || 0) / 100).toFixed(2)}
                  </p>

                  {currentCategoryContent?.strikePrice && (
                    <p className="text-lg text-gray-400 line-through leading-none">
                      ₹ {(currentCategoryContent.strikePrice / 100).toFixed(2)}
                    </p>
                  )}
                </div>

                {/* Discount Message */}
                {quantity >= 26 && (
                  <p className="text-sm text-green-600">
                    🎉 10% discount applied for ordering 25+ items
                  </p>
                )}

                {/* Calculation box — ALWAYS visible */}
                <div className="p-3 mt-2">
                  <p className="text-sm text-gray-700">
                    <span className="font-semibold">
                      {quantity} × ₹{" "}
                      {((currentCategoryContent?.price || 0) / 100).toFixed(2)}
                    </span>
                  </p>

                  <p className="text-sm text-gray-900 font-bold mt-1">
                    Total: ₹{" "}
                    {(
                      ((currentCategoryContent?.price || 0) / 100) *
                      quantity
                    ).toFixed(2)}
                  </p>

                  {/* Minimum quantity warning */}
                  {minLimit > 1 && quantity < minLimit && (
                    <p className="text-xs text-red-600 mt-1">
                      Minimum order is {minLimit} items (currently {quantity})
                    </p>
                  )}
                </div>
              </div>

              <VariantControls
                slugHint={slug}
                products={products}
                variantsFor={variantsForProduct}
                getSavedVariantFor={getSavedVariantFor}
                onOpenVariantModal={(payload) => setOpenVariantModal(payload)}
              />

              <p className="mt-3 text-sm italic text-red-600 font-medium border-t border-gray-200 pt-2">
                Order above 25 products to get{" "}
                <span className="font-semibold">10% off</span>!
              </p>

              <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-3 w-full">
                {currentCategoryContent?.outofstock ? (
                  <>
                    <p className="text-red-600 font-semibold text-2xl mb-2">
                      Currently Out of Stock
                    </p>
                    <PopupForm1
                      isOpen={isOpen}
                      onClose={() => setIsOpen(false)}
                      mode="prebooking"
                      defaultCatalogue={defaultCatalogue}
                    />
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between border border-gray-300 rounded-lg shadow-sm w-full xs:w-auto bg-white hover:shadow-md transition-all duration-300">
                      <button
                        onClick={decreaseQuantity}
                        className="px-4 py-2 bg-gray-100 hover:bg-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={quantity <= minLimit}
                        aria-label="Decrease Quantity"
                      >
                        <Minus className="h-4 w-4 text-gray-600" />
                      </button>
                      <span className="px-4 py-2 font-semibold text-gray-800 select-none min-w-[30px] text-center">
                        {quantity}
                      </span>
                      <button
                        onClick={increaseQuantity}
                        className="px-4 py-2 bg-gray-100 hover:bg-gray-200 transition"
                        aria-label="Increase Quantity"
                      >
                        <Plus className="h-4 w-4 text-gray-600" />
                      </button>
                    </div>

                    {isCheckoutDisabled() && (
                      <p className="text-sm text-red-600 mt-2">
                        Please select variants for all variant items to enable
                        checkout.
                      </p>
                    )}

                    <button
                      onClick={handleCheckout}
                      disabled={isCheckoutDisabled()}
                      className={`bg-black text-white font-semibold px-6 py-3 rounded-lg shadow transition-all w-full xs:w-auto mb-0 ${
                        isCheckoutDisabled()
                          ? "opacity-50 cursor-not-allowed"
                          : "hover:bg-gray-800"
                      }`}
                    >
                      Pay & Proceed
                    </button>

                    <PopupForm1
                      isOpen={isOpen}
                      onClose={() => setIsOpen(false)}
                      mode="prebooking"
                      defaultCatalogue={defaultCatalogue}
                    />
                  </>
                )}
              </div>

              {/* ✅ Show ONLY when minimum order exists */}
              {minLimit > 1 && (
                <p className="mt-3 text-sm text-red-600 font-medium">
                  Minimum Order Quantity:{" "}
                  <span className="font-semibold">{minLimit}</span>
                </p>
              )}

              {/* under the main price display add */}
              {selectedVariant && selectedProduct && (
                <p className="text-sm text-gray-600 mt-1">
                  Selected variant for{" "}
                  <span className="font-semibold">{selectedProduct.name}</span>
                  {/* <span className="ml-2 font-medium">
                    {formatVariantPrice(selectedVariant.price)}
                  </span> */}
                </p>
              )}

              {resolvedCategoryContents && (
                <div className="mt-4 mb-8">
                  <h3 className="font-semibold text-gray-800 mb-2">
                    Contents:
                  </h3>
                  <ul className="list-disc list-inside space-y-1 text-gray-700">
                    {(resolvedCategoryContents || []).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Key Features + static badges */}
            <div className="flex flex-col lg:flex-row lg:gap-6 border-t pt-4">
              <div className="flex-1">
                <h3 className="font-semibold text-gray-800 mb-3">
                  Key Features:
                </h3>
                <ul className="space-y-2">
                  {(currentCategoryContent?.features || []).map(
                    (feature, index) => (
                      <li key={index} className="flex items-start">
                        <span className="mr-2">•</span>
                        <span className="text-gray-600">{feature}</span>
                      </li>
                    )
                  )}
                </ul>
              </div>
            </div>

            <div className="mt-8 lg:mt-10">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 items-center justify-items-center">
                {[
                  "1.webp",
                  "2.webp",
                  "3.webp",
                  "4.webp",
                  "5.webp",
                  "6.webp",
                ].map((img, i) => (
                  <div
                    key={i}
                    className="w-20 h-20 sm:w-24 sm:h-24 flex justify-center items-center"
                  >
                    <Image
                      src={`/${img}`}
                      alt={`badge-${i + 1}`}
                      width={96}
                      height={96}
                      className="object-contain"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Side */}
          <div className="p-6">
            <div className="hidden md:flex flex-col justify-start">
              <h2 className="text-3xl font-bold text-[#A00030] mb-3">
                {currentCategoryContent?.title}
              </h2>

              <div className="mb-6 space-y-2">
                {/* Main price row */}
                <div className="flex items-end gap-3">
                  <p className="text-4xl font-bold text-gray-900 leading-none">
                    ₹ {((currentCategoryContent?.price || 0) / 100).toFixed(2)}
                  </p>

                  {currentCategoryContent?.strikePrice && (
                    <p className="text-lg text-gray-400 line-through leading-none">
                      ₹ {(currentCategoryContent.strikePrice / 100).toFixed(2)}
                    </p>
                  )}
                </div>

                {/* Discount Message */}
                {quantity >= 26 && (
                  <p className="text-sm text-green-600">
                    🎉 10% discount applied for ordering 25+ items
                  </p>
                )}

                {/* Calculation box — ALWAYS visible */}
                <div className="p-3 mt-2">
                  <p className="text-sm text-gray-700">
                    <span className="font-semibold">
                      {quantity} × ₹{" "}
                      {((currentCategoryContent?.price || 0) / 100).toFixed(2)}
                    </span>
                  </p>

                  <p className="text-sm text-gray-900 font-bold mt-1">
                    Total: ₹{" "}
                    {(
                      ((currentCategoryContent?.price || 0) / 100) *
                      quantity
                    ).toFixed(2)}
                  </p>

                  {/* Minimum quantity warning */}
                  {minLimit > 1 && quantity < minLimit && (
                    <p className="text-xs text-red-600 mt-1">
                      Minimum order is {minLimit} items (currently {quantity})
                    </p>
                  )}
                </div>
              </div>

              {/* under the main price display add */}
              {selectedVariant && selectedProduct && (
                <p className="text-sm text-gray-600 mt-1">
                  Selected variant for{" "}
                  <span className="font-semibold">{selectedProduct.name}</span>
                  {/* <span className="ml-2 font-medium">
                    {formatVariantPrice(selectedVariant.price)}
                  </span> */}
                </p>
              )}

              {resolvedCategoryContents && (
                <div className="mt-4 mb-4">
                  <h3 className="font-semibold text-gray-800 mb-2">
                    Contents:
                  </h3>
                  <ul className="list-disc list-inside space-y-1 text-gray-700">
                    {(resolvedCategoryContents || []).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="mt-3 text-sm italic text-red-600 font-medium border-t border-gray-200 pt-2">
                Order above 25 products to get{" "}
                <span className="font-semibold">10% off</span>!
              </p>

              <VariantControls
                slugHint={slug}
                products={products}
                variantsFor={variantsForProduct}
                getSavedVariantFor={getSavedVariantFor}
                onOpenVariantModal={(payload) => setOpenVariantModal(payload)}
              />

              {/* Inline hint */}
              {isCheckoutDisabled() && (
                <p className="text-sm text-red-600 mt-2">
                  Please select variants for all variant items to enable
                  checkout.
                </p>
              )}

              {/* Quantity update */}
              <div className="hidden md:flex items-center gap-6 mt-4">
                {currentCategoryContent?.outofstock ? (
                  <>
                    <p className="text-red-600 font-semibold text-[1.75rem]">
                      Currently Out of Stock
                    </p>
                    <PopupForm1
                      isOpen={isOpen}
                      onClose={() => setIsOpen(false)}
                      mode="prebooking"
                      defaultCatalogue={defaultCatalogue}
                    />
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-3 w-full overflow-x-auto no-scrollbar whitespace-nowrap py-1">
                      <div className="flex items-center border border-gray-300 rounded-full overflow-hidden shadow-md bg-white transition-all duration-300 hover:shadow-lg flex-shrink-0 min-w-[150px]">
                        <button
                          onClick={decreaseQuantity}
                          className="px-4 py-3 bg-gray-100 hover:bg-gray-200 transition disabled:opacity-40 disabled:cursor-not-allowed"
                          disabled={quantity <= minLimit}
                          aria-label="Decrease Quantity"
                        >
                          <Minus className="h-5 w-5 text-gray-700" />
                        </button>

                        <span className="px-5 py-3 font-semibold text-gray-900 text-lg min-w-[40px] text-center select-none">
                          {quantity}
                        </span>

                        <button
                          onClick={increaseQuantity}
                          className="px-4 py-3 bg-gray-100 hover:bg-gray-200 transition"
                          aria-label="Increase Quantity"
                        >
                          <Plus className="h-5 w-5 text-gray-700" />
                        </button>
                      </div>

                      <button
                        onClick={handleCheckout}
                        disabled={isCheckoutDisabled()}
                        className={`bg-black text-white font-semibold px-6 py-3 rounded-lg shadow transition-all flex-shrink-0 ${
                          isCheckoutDisabled()
                            ? "opacity-50 cursor-not-allowed"
                            : "hover:bg-gray-800"
                        }`}
                      >
                        Pay & Proceed
                      </button>
                    </div>

                    <PopupForm1
                      isOpen={isOpen}
                      onClose={() => setIsOpen(false)}
                      mode="prebooking"
                      defaultCatalogue={defaultCatalogue}
                    />
                  </>
                )}
              </div>
            </div>

            {/* ✅ Show ONLY when minimum order exists */}
            {minLimit > 1 && (
              <p className="hidden md:flex mt-3 text-sm text-red-600 font-medium">
                Minimum Order Quantity:{" "}
                <span className="font-semibold">{minLimit}</span>
              </p>
            )}

            <div>
              <div className="mt-12">
                <h3 className="text-2xl font-bold mb-4">You may also like</h3>
                <Related />

                <div className="mt-12 text-center">
                  <h4 className="text-2xl font-semibold text-gray-800">
                    Have a Question or Need Bulk Orders?
                  </h4>
                  <p className="mt-2 text-gray-600 text-sm sm:text-base max-w-xl mx-auto">
                    Click on{" "}
                    <span className="font-semibold text-[#a00300] cursor-pointer">
                      "Enquire Now"
                    </span>{" "}
                    to discuss this hamper or explore more options. You can also
                    reach us via <br className="flex md:hidden" />
                    <span className="font-semibold text-[#a00300]">
                      email
                    </span>{" "}
                    at{" "}
                    <a
                      href="mailto:hello@thegoodroad.in"
                      className="font-semibold text-[#a00300] hover:underline"
                    >
                      support@yuukke.com
                    </a>{" "}
                    .
                  </p>

                  <div className="mt-6 flex justify-center">
                    <button
                      onClick={openPopup}
                      className="group relative inline-flex items-center justify-center gap-2 px-6 py-3 text-white font-semibold text-base rounded-md bg-gradient-to-r from-[#a00300] via-[#b30000] to-[#ff4d4d] shadow-md shadow-red-300/30 hover:shadow-red-400/50 transition-all duration-300 ease-in-out transform hover:scale-105 hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-red-300"
                    >
                      <MessageCircle className="w-5 h-5" />
                      <span className="relative z-10">Enquire Now</span>
                      <span className="absolute inset-0 rounded-md bg-gradient-to-r from-[#ff6b6b] to-[#a00300] opacity-0 group-hover:opacity-20 transition duration-300"></span>
                    </button>
                  </div>

                  <p className="mt-3 text-xs text-gray-500">
                    We usually reply within{" "}
                    <span className="font-semibold text-[#a00300]">
                      24 hours
                    </span>
                    .
                  </p>
                </div>
              </div>

              <PopupForm1
                isOpen={isPopupOpen}
                onClose={closePopup}
                mode="quotation"
                defaultCatalogue={defaultCatalogue}
              />
            </div>
          </div>
        </div>

        {products.length === 0 && staticProductsForCat.length === 0 && (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
              <ShoppingCart className="h-8 w-8 text-gray-400" />
            </div>
            <p className="text-gray-500">
              No products found for this hamper (API returned empty list).
            </p>
            <button
              onClick={handleBack}
              className="mt-4 px-6 py-2 bg-[#A00030] text-white rounded-lg hover:bg-[#800025] transition-colors"
            >
              Browse Categories
            </button>
          </div>
        )}
      </div>

      <PopupForm
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        product={selectedProduct}
        category={category}
        categoryContent={currentCategoryContent}
        defaultCatalogue={defaultCatalogue}
      />
    </div>
  );
}

export default function ProductPageClient({ slug }) {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        </div>
      }
    >
      <ProductListInner slug={slug} />
    </Suspense>
  );
}
