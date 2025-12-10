// components/VariantControls.jsx
"use client";
import React, { useEffect, useState } from "react";

export default function VariantControls({
  slugHint,
  products = [],
  variantsFor,
  getSavedVariantFor,
  onOpenVariantModal,
  forceShow = false,
}) {
  const [loading, setLoading] = useState(true);
  const [isVariantFlag, setIsVariantFlag] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    // 👉 ALWAYS TREAT ID AS STRING – no number conversion!
    const fetchSingle = async (idToFetch) => {
      try {
        const body = { id: idToFetch }; // <-- STRING ONLY, EXACT VALUE

        const authToken =
          typeof window !== "undefined"
            ? localStorage.getItem("authToken")
            : null;

        const resp = await fetch("/api/getsinglehamper", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify(body),
        });

        if (resp.status === 401) {
          if (typeof window !== "undefined")
            localStorage.removeItem("authToken");

          const r2 = await fetch("/api/getsinglehamper", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });

          if (!r2.ok) throw new Error(`getsinglehamper failed: ${r2.status}`);
          return await r2.json();
        }

        if (!resp.ok) throw new Error(`getsinglehamper failed: ${resp.status}`);
        return await resp.json();
      } catch (err) {
        console.error("VariantControls fetch error:", err);
        return null;
      }
    };

    (async () => {
      try {
        setLoading(true);
        setError(null);

        let id = null;

        // 1️⃣ Use localStorage first
        if (typeof window !== "undefined") {
          id = localStorage.getItem("selectedCategorySlug");
        }

        // 2️⃣ If missing → use slugHint (always string)
        if (!id && slugHint) {
          id = slugHint;
        }

        // 3️⃣ If still missing → no worky
        if (!id) {
          if (mounted) {
            setIsVariantFlag(false);
            setLoading(false);
            setError("No id available");
          }
          return;
        }

        // Fetch with the clean string id
        const json = await fetchSingle(id);
        if (!mounted) return;

        if (json && json.data) {
          const d = json.data;
          const flag =
            Number(d.is_variant) === 1 || String(d.is_variant) === "1";
          if (mounted) setIsVariantFlag(Boolean(flag));
        } else {
          if (mounted) {
            setIsVariantFlag(false);
            setError("API returned no data");
          }
        }
      } catch (err) {
        if (mounted) setError(String(err));
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [slugHint]);

  const hasProductVariants = products.some((p) => {
    try {
      const arr = variantsFor ? variantsFor(p) : p.product_variants || [];
      return Array.isArray(arr) && arr.length > 0;
    } catch {
      return false;
    }
  });

  if (loading) return null;
  if (!hasProductVariants) return null;
  if (!isVariantFlag && !forceShow) return null;

  return (
    <div className="mt-6">
      <h3 className="font-semibold text-gray-800 mb-3">Variants</h3>

      <div className="space-y-4">
        {products.map((p) => {
          const variants = variantsFor
            ? variantsFor(p)
            : p.product_variants || [];
          if (!variants || variants.length === 0) return null;

          const saved = getSavedVariantFor ? getSavedVariantFor(p.id) : null;

          return (
            <div
              key={p.id || p.product_id || p.code || Math.random()}
              className="border rounded-lg p-4 bg-white flex items-center justify-between"
            >
              <div>
                <p className="font-medium text-gray-900">
                  {p.name || p.title || `Product ${p.id || ""}`}
                </p>
                {saved && (
                  <p className="text-sm text-gray-500">
                    Selected: {saved.name}
                  </p>
                )}
              </div>

              <button
                onClick={() =>
                  onOpenVariantModal &&
                  onOpenVariantModal({ product: p, variants })
                }
                className="px-3 py-2 bg-gray-900 text-white text-sm rounded-md hover:bg-black transition"
                type="button"
              >
                {saved ? `Change` : "Select Variant"}
              </button>
            </div>
          );
        })}
      </div>

      {error && (
        <p className="text-xs text-red-500 mt-2">VariantControls: {error}</p>
      )}
    </div>
  );
}
