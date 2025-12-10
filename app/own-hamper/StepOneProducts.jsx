"use client";
import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useLayoutEffect,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus, SlidersHorizontal, X } from "lucide-react";

const extractImageUrls = (html) => {
  if (!html || typeof html !== "string") {
    return { primary: null, secondary: null };
  }

  const regex = /src=["']([^"']+)["']/g;
  const urls = [];
  let match;

  while ((match = regex.exec(html)) && urls.length < 2) {
    urls.push(match[1]);
  }

  return {
    primary: urls[0] || null,
    secondary: urls[1] || null,
  };
};

const CategorySection = ({
  categoryName,
  catProducts,
  quantities,
  addingId,
  updatingId,
  onAdd,
  onIncrease,
  onDecrease,
}) => {
  const scrollRef = useRef(null);
  const scrollPosRef = useRef(0);
  const scrollAmount = 320;

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleScroll = () => {
      scrollPosRef.current = el.scrollLeft;
    };

    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = scrollPosRef.current;
  }, [quantities]);

  const handleScroll = (direction) => {
    if (!scrollRef.current) return;
    const container = scrollRef.current;
    const newPos = container.scrollLeft + direction * scrollAmount;

    scrollPosRef.current = newPos;
    container.scrollTo({
      left: newPos,
      behavior: "smooth",
    });
  };

  const selectedCount = catProducts.filter((p) => quantities[p.id]).length;

  return (
    <section className="rounded-3xl border border-black/5 bg-gradient-to-b from-slate-50 to-white px-3 sm:px-4 lg:px-6 py-4 lg:py-5 shadow-sm">
      {/* Category header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-black text-white px-3 py-1 text-[10px] uppercase tracking-[0.18em]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>Category</span>
          </div>
          <h3 className="mt-2 text-lg md:text-2xl font-semibold text-black">
            {categoryName}
          </h3>
          <p className="text-xs sm:text-[13px] text-black/60 mt-1">
            Curated {String(categoryName).toLowerCase()} picks to add to your
            hamper.
          </p>
        </div>

        <div className="hidden sm:flex flex-col items-end text-[11px] text-black/60 mt-1">
          <span>
            {selectedCount} selected · {catProducts.length} item
            {catProducts.length !== 1 ? "s" : ""}
          </span>
          {catProducts.length > 4 && (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-black/5 px-2 py-1">
              Scroll to see more <span className="text-xs">→</span>
            </span>
          )}
        </div>
      </div>

      {/* Slider */}
      <div className="relative">
        {catProducts.length > 4 && (
          <>
            <button
              type="button"
              onClick={() => handleScroll(-1)}
              className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-white/90 border border-black/10 shadow hover:bg-white"
            >
              <span className="sr-only">Scroll left</span>
              <span className="-translate-x-[1px] text-lg">‹</span>
            </button>
            <button
              type="button"
              onClick={() => handleScroll(1)}
              className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center rounded-full bg-white/90 border border-black/10 shadow hover:bg-white"
            >
              <span className="sr-only">Scroll right</span>
              <span className="translate-x-[1px] text-lg">›</span>
            </button>
          </>
        )}

        <div
          ref={scrollRef}
          className="flex gap-5 overflow-x-auto scroll-smooth pb-4 pr-3 mt-1"
        >
          {catProducts.map((product) => {
            const isSelected = !!quantities[product.id];
            const hasHoverImage = !!product.hoverImage;

            return (
              <motion.div
                key={product.id}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className="group flex flex-col bg-white rounded-2xl border border-black/10 shadow-sm hover:shadow-lg transition-shadow overflow-hidden flex-shrink-0 basis-3/4 sm:basis-1/2 md:basis-1/3 lg:basis-1/4"
              >
                <div className="relative w-full aspect-[3/3] overflow-hidden">
                  {/* Main image */}
                  <img
                    src={product.image}
                    alt={product.name}
                    className={
                      "w-full h-full object-cover" +
                      (hasHoverImage
                        ? " transition-opacity duration-500 group-hover:opacity-0"
                        : "")
                    }
                  />

                  {/* Hover image */}
                  {hasHoverImage && (
                    <img
                      src={product.hoverImage}
                      alt={`${product.name} - alternate`}
                      className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                    />
                  )}

                  {isSelected && (
                    <div className="absolute top-3 right-3 rounded-full bg-emerald-500/95 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white shadow">
                      In hamper
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" />
                </div>

                <div className="p-4 flex flex-col flex-1 justify-between">
                  <div>
                    <h4 className="font-semibold text-black line-clamp-2 leading-snug mb-1.5 capitalize min-h-[2.5rem]">
                      {product.name}
                    </h4>
                    <p className="text-xs sm:text-sm text-black/60 line-clamp-2 mb-2 min-h-[2rem]">
                      {product.tagline}
                    </p>
                  </div>

                  <div className="mt-2">
                    <AnimatePresence mode="wait" initial={false}>
                      {!isSelected ? (
                        <motion.button
                          type="button"
                          key="add"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 6 }}
                          onClick={() => onAdd(product.id)}
                          disabled={addingId === product.id}
                          className={`w-full py-2.5 rounded-xl font-medium transition shadow-sm ${
                            addingId === product.id
                              ? "bg-black/60 text-white cursor-not-allowed"
                              : "bg-black text-white hover:bg-black/90 active:bg-black"
                          }`}
                        >
                          {addingId === product.id
                            ? "Adding…"
                            : "Add to Hamper"}
                        </motion.button>
                      ) : (
                        <motion.div
                          key="counter"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 6 }}
                          className="flex items-center justify-center gap-5 border border-black rounded-xl py-2.5 bg-white"
                        >
                          <button
                            type="button"
                            onClick={() => onDecrease(product.id)}
                            disabled={updatingId === product.id}
                            className={`p-1.5 rounded-lg transition ${
                              updatingId === product.id
                                ? "opacity-60 cursor-not-allowed"
                                : "hover:bg-black/5"
                            }`}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={18} />
                          </button>
                          <span className="text-lg font-semibold text-black tabular-nums">
                            {quantities[product.id]}
                          </span>
                          <button
                            type="button"
                            onClick={() => onIncrease(product.id)}
                            disabled={updatingId === product.id}
                            className={`p-1.5 rounded-lg transition ${
                              updatingId === product.id
                                ? "opacity-60 cursor-not-allowed"
                                : "hover:bg-black/5"
                            }`}
                            aria-label="Increase quantity"
                          >
                            <Plus size={18} />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

const StepOneProducts = ({ total, setTotal, onProductsUpdate }) => {
  const [quantities, setQuantities] = useState({});
  const [products, setProducts] = useState([]); // flat list, each with category
  const [loading, setLoading] = useState(true);

  const [addingId, setAddingId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [serverCart, setServerCart] = useState(null);
  const [storageReady, setStorageReady] = useState(false);

  // -------- Price filter UI --------
  const [minPriceInput, setMinPriceInput] = useState(""); // "" => defaults to 1 in filter
  const [maxPriceInput, setMaxPriceInput] = useState(""); // "" => no upper limit
  const [appliedMin, setAppliedMin] = useState("");
  const [appliedMax, setAppliedMax] = useState("");

  // keep onProductsUpdate stable in effect
  const onUpdateRef = useRef(onProductsUpdate);
  useEffect(() => {
    onUpdateRef.current = onProductsUpdate;
  }, [onProductsUpdate]);

  // helpers
  const genUserToken = (len = 7) => {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let out = "";
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  };

  const genHamperId = () => String(Math.floor(1000 + Math.random() * 9000));

  const getOrCreateLocal = (key, label, generator) => {
    let val = localStorage.getItem(key);
    if (!val) {
      val = generator();
      localStorage.setItem(key, val);
    }
    return val;
  };

  const getQtyKey = () => {
    const hamperId = localStorage.getItem("hamperId");
    return hamperId ? `hamper_qty_${hamperId}` : null;
  };

  const ensureAuthToken = async () => {
    let authToken = localStorage.getItem("authToken");
    if (authToken) return authToken;

    const authResponse = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "Admin@123" }),
    });
    const authData = await authResponse.json();
    if (authData?.status === "success" && authData?.token) {
      authToken = authData.token;
      localStorage.setItem("authToken", authToken);
      return authToken;
    }
    throw new Error("Authentication failed");
  };

  const syncQuantitiesFromCart = (cart) => {
    try {
      const hamperId = localStorage.getItem("hamperId");
      const hamper = cart?.[hamperId];
      const items = Array.isArray(hamper?.items) ? hamper.items : [];
      const next = {};
      for (const it of items) {
        if (String(it.product_type).toLowerCase() === "product") {
          next[String(it.product_id)] = Number(it.quantity || 0);
        }
      }
      setQuantities(next);
    } catch (e) {
      console.warn("Failed to sync from server cart:", e);
    }
  };

  // hydrate from LS once
  useEffect(() => {
    getOrCreateLocal("hamperId", "hamperId", genHamperId);
    const key = getQtyKey();
    if (key) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") setQuantities(parsed);
        }
      } catch (e) {
        console.warn("Failed to parse persisted quantities:", e);
      }
    }
    setStorageReady(true);
  }, []);

  // persist to LS
  useEffect(() => {
    if (!storageReady) return;
    const key = getQtyKey();
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(quantities));
    } catch (e) {
      console.warn("Failed to persist quantities:", e);
    }
  }, [quantities, storageReady]);

  // derived total (over ALL products, independent of filter)
  const newTotal = useMemo(() => {
    return products.reduce((sum, product) => {
      const qty = quantities[product.id] || 0;
      const price = parseFloat(product.price) || 0;
      return sum + qty * price;
    }, 0);
  }, [quantities, products]);

  // notify parent
  useEffect(() => {
    setTotal(newTotal);
    const selected = products
      .filter((p) => quantities[p.id])
      .map((p) => ({
        id: p.id,
        title: p.name,
        price: p.price,
        quantity: quantities[p.id],
      }));
    if (onUpdateRef.current) onUpdateRef.current(selected, newTotal);
  }, [newTotal, quantities, products, setTotal]);

  const postAddHamper = async ({ productId, qty }) => {
    const userToken = getOrCreateLocal("userToken", "userToken", genUserToken);
    const hamperId = getOrCreateLocal("hamperId", "hamperId", genHamperId);
    let authToken = await ensureAuthToken();

    const safeQty = Number.isFinite(Number(qty)) ? Number(qty) : 0;
    const payload = {
      user_token: String(userToken),
      hamper_id: String(hamperId),
      type: "product",
      product_id: String(productId),
      variant_id: "",
      qty: safeQty,
      hamper_qty: "",
    };

    const doPost = () =>
      fetch("/api/addhamper", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

    let res = await doPost();
    if (res.status === 401) {
      localStorage.removeItem("authToken");
      authToken = await ensureAuthToken();
      res = await doPost();
    }
    if (!res.ok) throw new Error(`addhamper failed with status ${res.status}`);

    const data = await res.json();
    if (data?.cart) {
      setServerCart(data.cart);
      syncQuantitiesFromCart(data.cart);
    }
    return data;
  };

  // Fetch products from /api/giftCategory (GET, no body)
  useEffect(() => {
    let aborted = false;

    const fetchCategories = async (didRetry = false) => {
      try {
        setLoading(true);

        let authToken;
        try {
          authToken = await ensureAuthToken();
        } catch (e) {
          console.error("Auth error:", e);
          throw e;
        }

        const doFetch = () =>
          fetch("/api/giftCategory", {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              Authorization: `Bearer ${authToken}`,
            },
          });

        let response = await doFetch();

        if (!response.ok) {
          if (response.status === 401 && !didRetry) {
            localStorage.removeItem("authToken");
            return fetchCategories(true);
          }
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json();
        if (aborted) return;

        const dataObj =
          data?.data && typeof data.data === "object" ? data.data : {};

        const CATEGORY_ORDER = [
          "923",
          "929",
          "928",
          "933",
          "924",
          "932",
          "931",
          "926",
          "927",
          "930",
          // "896" is intentionally not added (hidden)
        ];

        const flatProducts = [];

        // Convert category groups into a list of products with category_id preserved
        Object.entries(dataObj).forEach(([categoryName, items]) => {
          if (!Array.isArray(items)) return;

          items.forEach((p) => {
            if (p.own_hamper && String(p.own_hamper) !== "1") return;

            // ❌ Skip category_id 896
            if (String(p.category_id) === "896") return;

            const { primary, secondary } = extractImageUrls(p.images_g);

            flatProducts.push({
              id: p.id,
              name: p.name,
              price: parseFloat(p.price),
              // primary from images_g → fallback to old `image` → fallback placeholder
              image:
                primary ||
                (p.image
                  ? `https://marketplace.yuukke.com/assets/uploads/${p.image}`
                  : "/placeholder.jpg"),
              // second src used for hover (if present)
              hoverImage: secondary || null,
              tagline: p.product_details || "No details available",
              category: categoryName || p.category_name || "Others",
              category_id: String(p.category_id),
            });
          });
        });

        // 🧙‍♂️ Apply category sorting based on your preferred order
        flatProducts.sort((a, b) => {
          const indexA = CATEGORY_ORDER.indexOf(a.category_id);
          const indexB = CATEGORY_ORDER.indexOf(b.category_id);

          // Anything not in the list appears at the bottom
          return (
            (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB)
          );
        });

        setProducts(flatProducts);
      } catch (error) {
        console.error("Error fetching gift categories:", error);
        setProducts([]);
      } finally {
        if (!aborted) setLoading(false);
      }
    };

    fetchCategories();

    return () => {
      aborted = true;
    };
  }, []);

  // Quantity handlers
  const getServerQtyFor = (productId) => {
    try {
      const hamperId = localStorage.getItem("hamperId");
      const hamper = serverCart?.[hamperId];
      const item = hamper?.items?.find(
        (i) =>
          i?.product_type === "product" &&
          String(i?.product_id) === String(productId)
      );
      if (typeof item?.quantity === "number") return item.quantity;
    } catch {
      // ignore
    }
    return quantities[productId] || 0;
  };

  const handleAdd = async (id) => {
    const nextQty = 1;
    setQuantities((prev) => ({ ...prev, [id]: nextQty }));
    try {
      setAddingId(id);
      await postAddHamper({ productId: id, qty: nextQty });
    } catch (e) {
      console.error("Error adding:", e);
      setQuantities((prev) => {
        const c = { ...prev };
        delete c[id];
        return c;
      });
    } finally {
      setAddingId(null);
    }
  };

  const handleIncrease = async (id) => {
    const curr = Number(quantities[id] || 0);
    const nextQty = curr + 1;
    setQuantities((prev) => ({ ...prev, [id]: nextQty }));
    try {
      setUpdatingId(id);
      await postAddHamper({ productId: id, qty: nextQty });
    } catch (e) {
      console.error("Error increasing:", e);
      setQuantities((prev) => {
        const back = Math.max(0, nextQty - 1);
        if (back === 0) {
          const c = { ...prev };
          delete c[id];
          return c;
        }
        return { ...prev, [id]: back };
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDecrease = async (id) => {
    const serverQty = getServerQtyFor(id);
    const base = Number.isFinite(serverQty)
      ? serverQty
      : Number(quantities[id] || 0);
    const nextQty = Math.max(0, base - 1);

    setQuantities((prev) => {
      if (nextQty === 0) {
        const c = { ...prev };
        delete c[id];
        return c;
      }
      return { ...prev, [id]: nextQty };
    });

    try {
      setUpdatingId(id);
      await postAddHamper({ productId: id, qty: nextQty });
    } catch (e) {
      console.error("Error decreasing:", e);
      setQuantities((prev) => {
        if (!base) {
          const c = { ...prev };
          delete c[id];
          return c;
        }
        return { ...prev, [id]: base };
      });
    } finally {
      setUpdatingId(null);
    }
  };

  // Price Filter handlers
  const applyFilters = () => {
    const minSan = String(minPriceInput).replace(/\D/g, "");
    const maxSan = String(maxPriceInput).replace(/\D/g, "");

    if (minSan && maxSan && Number(minSan) > Number(maxSan)) {
      setAppliedMin(maxSan);
      setAppliedMax(minSan);
      setMinPriceInput(maxSan);
      setMaxPriceInput(minSan);
      return;
    }
    setAppliedMin(minSan);
    setAppliedMax(maxSan);
  };

  const clearFilters = () => {
    setMinPriceInput("");
    setMaxPriceInput("");
    setAppliedMin("");
    setAppliedMax("");
  };

  // Group products by category + apply price filter client-side
  const groupedProducts = useMemo(() => {
    const min = String(appliedMin).trim() === "" ? 1 : Number(appliedMin) || 1;
    const max =
      String(appliedMax).trim() === ""
        ? Infinity
        : Number(appliedMax) || Infinity;

    const result = {};

    for (const p of products) {
      const price = Number(p.price) || 0;
      if (price < min) continue;
      if (price > max) continue;

      const cat = p.category || "Others";
      if (!result[cat]) result[cat] = [];
      result[cat].push(p);
    }

    return result;
  }, [products, appliedMin, appliedMax]);

  // Skeleton
  if (loading) {
    return (
      <div>
        <div className="h-8 w-56 rounded-md bg-black/5 animate-pulse mb-3" />
        <div className="h-4 w-96 rounded-md bg-black/5 animate-pulse mb-8" />
        <div className="h-10 w-full rounded-md bg-black/5 animate-pulse mb-6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-black/10 overflow-hidden"
            >
              <div className="h-48 w-full bg-black/5 animate-pulse" />
              <div className="p-4 space-y-3">
                <div className="h-5 w-3/4 bg-black/5 rounded animate-pulse" />
                <div className="h-4 w-2/3 bg-black/5 rounded animate-pulse" />
                <div className="h-6 w-24 bg-black/10 rounded animate-pulse" />
                <div className="h-10 w-full bg-black/5 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-sm md:text-xl font-semibold tracking-wide uppercase text-black">
          Select Your Products
        </h2>
        <p className="text-black/60 mt-1 italic">
          Choose premium items for your personalized hamper.
        </p>
      </div>

      {/* Price Range Filter */}
      <div className="mb-8 rounded-3xl border border-black/5 bg-white/80 backdrop-blur-sm px-3 sm:px-4 lg:px-6 py-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-black/10 bg-white">
            <SlidersHorizontal className="h-4 w-4 opacity-70" />
            <span className="text-sm text-black/70">Price Range</span>
          </div>

          <div className="flex-1 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-black/60 mb-1">
                Min (defaults to ₹1)
              </label>
              <input
                inputMode="numeric"
                pattern="[0-9]*"
                value={minPriceInput}
                onChange={(e) =>
                  setMinPriceInput(e.target.value.replace(/\D/g, ""))
                }
                placeholder="₹1"
                className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white outline-none focus:ring-2 focus:ring-black/20"
              />
            </div>
            <div>
              <label className="block text-xs text-black/60 mb-1">
                Max (optional)
              </label>
              <input
                inputMode="numeric"
                pattern="[0-9]*"
                value={maxPriceInput}
                onChange={(e) =>
                  setMaxPriceInput(e.target.value.replace(/\D/g, ""))
                }
                placeholder="₹ (no limit)"
                className="w-full px-3 py-2 rounded-xl border border-black/10 bg-white outline-none focus:ring-2 focus:ring-black/20"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={applyFilters}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-black px-4 py-2 font-semibold bg-black text-white hover:bg-black/90"
              title="Apply price filter"
            >
              Apply
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={clearFilters}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-black/20 px-3 py-2 font-medium bg-white hover:bg-black/5"
            >
              <X className="h-4 w-4 mr-1" />
              Clear
            </motion.button>
          </div>
        </div>

        {/* Active filter chips */}
        <div className="mt-3 flex flex-wrap gap-3 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-black/70">
            <span className="font-semibold">Min:</span>
            {appliedMin === ""
              ? "₹1"
              : `₹${Number(appliedMin).toLocaleString()}`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-black/70">
            <span className="font-semibold">Max:</span>
            {appliedMax === ""
              ? "—"
              : `₹${Number(appliedMax).toLocaleString()}`}
          </span>
        </div>
      </div>

      {/* Category-wise Products with sliders */}
      <div className="space-y-8">
        {Object.entries(groupedProducts).map(([categoryName, catProducts]) => {
          if (!catProducts || catProducts.length === 0) return null;
          return (
            <CategorySection
              key={categoryName}
              categoryName={categoryName}
              catProducts={catProducts}
              quantities={quantities}
              addingId={addingId}
              updatingId={updatingId}
              onAdd={handleAdd}
              onIncrease={handleIncrease}
              onDecrease={handleDecrease}
            />
          );
        })}
      </div>
    </div>
  );
};

export default StepOneProducts;
