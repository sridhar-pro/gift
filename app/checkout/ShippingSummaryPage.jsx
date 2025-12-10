"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { usePathname } from "next/navigation";

export default function ShippingSummaryPage({
  quantity = 1,
  totalPrice = 0,
  priceIsPaisa = true,
  storageKey = "checkout-shipping-v2",
  compact = false,
  pincode = "",
  // new:
  pincodeProp = null,
  courierIdProp = null,
  onCourierChange = null,
}) {
  const PIN_MAP_KEY = `${storageKey}-pinmap`;
  const bcRef = useRef(null);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  const [courierOptions, setCourierOptions] = useState([]);
  const [selectedCourierId, setSelectedCourierId] = useState(null);
  const [selectedCourier, setSelectedCourier] = useState(null);
  const [loadingApi, setLoadingApi] = useState(false);
  const [selecting, setSelecting] = useState(false);

  // <-- NEW: control whether to show all courier options or only the first N
  const VISIBLE_COUNT = 3;
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    // 🧠 Run whenever we land on /checkout
    if (pathname === "/checkout") {
      const pin = effectivePincode;
      if (pin && pin.length === 6) {
        fetchCourierOptions(pin, courierIdProp || null);
      }
    }
  }, [pathname]);

  const effectivePincode = String(pincodeProp ?? pincode ?? "").trim();

  // NEW: Force-refresh totals whenever landing on /checkout
  useEffect(() => {
    if (pathname === "/checkout") {
      const pin = effectivePincode;
      if (pin && pin.length === 6) {
        // Hit API instantly on load — no courier preselect
        fetchCourierOptions(pin).then(() => {
          const saved = readStore();
          // Re-trigger state update for totals
          if (saved?.lastApiResponse) {
            // Just touch selectedCourier to force recalculation
            setSelectedCourier(saved.selectedCourier ?? null);
          }
        });
      }
    }
  }, [pathname, effectivePincode]);

  const readStore = () => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const writeStore = (payload, notify = true) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {}
    if (notify) {
      window.dispatchEvent(
        new CustomEvent(`${storageKey}:updated`, { detail: payload })
      );
      try {
        bcRef.current?.postMessage(payload);
      } catch {}
    }
  };

  const readPinMap = () => {
    try {
      const raw = localStorage.getItem(PIN_MAP_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };
  const writePinMap = (map) => {
    try {
      localStorage.setItem(PIN_MAP_KEY, JSON.stringify(map));
    } catch {}
  };

  // Fallback conversion helper: convert paisa -> rupees if priceIsPaisa true
  const toRupees = (v) => Number((v / 100).toFixed(2));
  const asRupees = priceIsPaisa
    ? toRupees(Number(totalPrice || 0))
    : Number(totalPrice || 0);

  // local fallback items subtotal (rupees) if API not present
  const localItemsSubtotal = useMemo(() => {
    const base = asRupees;
    const discounted = quantity >= 25 ? base * 0.9 : base;
    return Number(discounted.toFixed(2));
  }, [asRupees, quantity]);

  // add this inside ShippingSummaryPage (after asRupees/localItemsSubtotal, and after mounted is set)
  useEffect(() => {
    // only run after initial mount/restore is done
    if (!mounted) return;

    // When parent changes quantity/totalPrice, update local UI immediately
    // Clear selected courier (new hamper may need a fresh pick), clear courier options
    setSelectedCourier(null);
    setSelectedCourierId(null);
    setCourierOptions([]);

    // Compose a minimal API-like payload using the props (rupees)
    const minimalApi = {
      // cart_total is items subtotal in rupees (asRupees already converted)
      cart_total: Number(asRupees),
      // shipping_rate unknown until API runs; remain null so fallbackShippingTotal uses selectedCourier (0) * qty
      shipping_rate: null,
      // grand_total equals items subtotal for now — taxes/shipping not included until API responds
      grand_total: Number(asRupees),
    };

    // Update storage so component reads the new totals immediately
    try {
      const prev = readStore() || {};
      writeStore(
        {
          ...prev,
          // keep any saved courierOptions (but we cleared in-memory above)
          courierOptions: prev?.courierOptions || [],
          selectedCourier: null,
          selectedCourierId: null,
          method: prev?.method || "selected",
          rates: prev?.rates || { selected: 0 },
          lastApiResponse: minimalApi,
        },
        true // notify listeners
      );
    } catch (err) {
      console.warn("failed to write minimal checkout snapshot:", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quantity, totalPrice, priceIsPaisa, pincodeProp, mounted]);

  useEffect(() => {
    setMounted(true);
    try {
      bcRef.current = new BroadcastChannel(storageKey);
      bcRef.current.onmessage = (e) => {
        const payload = e?.data;
        if (!payload) return;
        if (payload.selectedCourier) {
          setSelectedCourier(payload.selectedCourier);
          setSelectedCourierId(payload.selectedCourier.courier_id);
        }
        if (payload.courierOptions) setCourierOptions(payload.courierOptions);
      };
    } catch {
      bcRef.current = null;
    }

    const onLocal = (e) => {
      const payload = e?.detail;
      if (!payload) return;
      if (payload.selectedCourier) {
        setSelectedCourier(payload.selectedCourier);
        setSelectedCourierId(payload.selectedCourier.courier_id);
      }
      if (payload.courierOptions) setCourierOptions(payload.courierOptions);
    };
    window.addEventListener(`${storageKey}:updated`, onLocal);

    const saved = readStore();
    if (saved?.selectedCourier) {
      const sc = saved.selectedCourier;
      setSelectedCourier(sc);
      setSelectedCourierId(sc.courier_id);
      // IMPORTANT: notify parent when restoring a saved selection
      if (typeof onCourierChange === "function") {
        try {
          onCourierChange(String(sc.courier_id));
        } catch (err) {
          console.warn("onCourierChange (restore) failed:", err);
        }
      }
    }
    if (Array.isArray(saved?.courierOptions))
      setCourierOptions(saved.courierOptions);

    return () => {
      window.removeEventListener(`${storageKey}:updated`, onLocal);
      try {
        bcRef.current?.close();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchCourierOptions = async (pin, courier_id = null) => {
    if (!pin || String(pin).trim().length !== 6) return null;
    setLoadingApi(true);
    try {
      const userToken =
        localStorage.getItem("user_token") ||
        localStorage.getItem("userToken") ||
        "";
      const authToken = localStorage.getItem("authToken") || null;

      const body = {
        user_token: userToken,
        delivery_pincode: Number(pin),
      };

      // if parent requests a specific courier preview, pass that too
      if (courier_id) body.courier_id = courier_id;

      const resp = await fetch("/api/get_hamper_single_checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(body),
      });

      if (!resp.ok) {
        console.warn("get_hamper_single_checkout failed:", resp.status);
        setLoadingApi(false);
        return null;
      }

      const json = await resp.json();
      if (!json || !json.data) {
        setLoadingApi(false);
        return null;
      }

      const couriers = Array.isArray(json.data.courier_options)
        ? json.data.courier_options
        : [];

      const normalized = couriers.map((c) => ({
        ...c,
        total_rate: c.total_rate
          ? Number(Number(c.total_rate).toFixed(2))
          : Number(Number(c.freight_charge ?? 0).toFixed(2)),
      }));

      const pinMap = readPinMap();
      pinMap[String(pin)] = normalized;
      writePinMap(pinMap);

      setCourierOptions(normalized);

      const prev = readStore();
      const payload = {
        ...prev,
        courierOptions: normalized,
        // preserve selectedCourier only if still present
        selectedCourier:
          prev?.selectedCourier &&
          normalized.some(
            (n) =>
              String(n.courier_id) === String(prev.selectedCourier.courier_id)
          )
            ? prev.selectedCourier
            : null,
        method: prev?.method || "selected",
        rates: prev?.rates || { selected: 0 },
        lastApiResponse: json.data ?? prev?.lastApiResponse ?? null,
      };
      writeStore(payload);

      // If parent asked to preselect courierIdProp, pick it if present
      if (courier_id) {
        const match = normalized.find(
          (n) => String(n.courier_id) === String(courier_id)
        );
        if (match) {
          setSelectedCourier(match);
          setSelectedCourierId(match.courier_id);
          // also persist selection
          writeStore({
            ...payload,
            selectedCourier: match,
            selectedCourierId: match.courier_id,
            method: "selected",
            rates: { selected: match.total_rate ?? match.freight_charge ?? 0 },
          });
        }
      }

      setLoadingApi(false);
      return normalized;
    } catch (err) {
      console.error("fetchCourierOptions error:", err);
      setLoadingApi(false);
      return null;
    }
  };

  useEffect(() => {
    if (!mounted) return;
    const pin = effectivePincode;
    if (pin.length !== 6) return;

    let cancelled = false;

    (async () => {
      const pinMap = readPinMap();
      if (pinMap[pin]) {
        const saved = pinMap[pin];
        setCourierOptions(saved);
        const prev = readStore();
        writeStore({
          ...prev,
          courierOptions: saved,
          method: prev?.method || "selected",
          rates: prev?.rates || { selected: 0 },
        });

        // if parent passed courierIdProp, attempt to select it
        if (courierIdProp) {
          const match = saved.find(
            (c) => String(c.courier_id) === String(courierIdProp)
          );
          if (match) {
            setSelectedCourier(match);
            setSelectedCourierId(match.courier_id);
            writeStore({
              ...prev,
              courierOptions: saved,
              selectedCourier: match,
              selectedCourierId: match.courier_id,
              method: "selected",
              rates: {
                selected: match.total_rate ?? match.freight_charge ?? 0,
              },
            });
          }
        }
        return;
      }

      const res = await fetchCourierOptions(pin, courierIdProp || null);
      if (cancelled) return;
      if (!res || res.length === 0) {
        const prev = readStore();
        if (!prev?.courierOptions || prev.courierOptions.length === 0) {
          writeStore({
            ...prev,
            courierOptions: [],
            selectedCourier: null,
            method: "selected",
            rates: { selected: 0 },
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectivePincode, mounted, courierIdProp]);

  const handleSelectCourier = async (courierId) => {
    const courier = courierOptions.find(
      (c) => String(c.courier_id) === String(courierId)
    );
    if (
      !courier ||
      !courier.courier_id ||
      String(effectivePincode || "").trim().length !== 6
    ) {
      toast.error("Invalid courier selection or missing pincode");
      return;
    }
    setSelecting(true);
    try {
      const userToken =
        localStorage.getItem("user_token") ||
        localStorage.getItem("userToken") ||
        "";
      const authToken = localStorage.getItem("authToken") || null;

      const body = {
        user_token: userToken,
        delivery_pincode: Number(effectivePincode),
        courier_id: courier.courier_id,
      };

      const resp = await fetch("/api/get_hamper_single_checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(body),
      });

      if (!resp.ok) {
        throw new Error(`Courier selection update failed: ${resp.status}`);
      }

      const json = await resp.json();
      const newCouriers = Array.isArray(json?.data?.courier_options)
        ? json.data.courier_options
        : courierOptions;

      const normalized = newCouriers.map((c) => ({
        ...c,
        total_rate: c.total_rate
          ? Number(Number(c.total_rate).toFixed(2))
          : Number(Number(c.freight_charge ?? 0).toFixed(2)),
      }));

      const matched = normalized.find(
        (c) => String(c.courier_id) === String(courier.courier_id)
      ) || {
        ...courier,
        total_rate: courier.total_rate ?? courier.freight_charge ?? 0,
      };

      const pinMap = readPinMap();
      pinMap[String(effectivePincode)] = normalized;
      writePinMap(pinMap);

      setCourierOptions(normalized);
      setSelectedCourier(matched);
      setSelectedCourierId(matched.courier_id);

      const perItemRate = Number(
        Number(matched.total_rate ?? matched.freight_charge ?? 0).toFixed(2)
      );

      const payload = {
        selectedCourier: matched,
        courierOptions: normalized,
        selectedCourierId: matched.courier_id,
        method: "selected",
        rates: { selected: perItemRate },
        lastApiResponse: json?.data ?? null, // <--- store server totals here
      };

      writeStore(payload);
      toast.success(
        `Selected courier: ${matched.courier_name} — ₹${perItemRate} / item`
      );

      if (typeof onCourierChange === "function") {
        try {
          onCourierChange(String(matched.courier_id));
        } catch (err) {
          console.warn("onCourierChange callback failed:", err);
        }
      }
    } catch (err) {
      console.error("handleSelectCourier error:", err);
      toast.error(err.message || "Failed to select courier");
    } finally {
      setSelecting(false);
    }
  };

  // --- Use API totals if present in stored lastApiResponse, otherwise fallback to local calc
  const stored = readStore();
  const api = stored?.lastApiResponse ?? null;

  // API returns values in rupees in your sample (e.g., cart_total: 35994)
  const apiItemsSubtotal =
    api && api.cart_total != null ? Number(api.cart_total) : null;
  const apiShippingTotal =
    api && api.shipping_rate != null ? Number(api.shipping_rate) : null;
  const apiGrandTotal =
    api && (api.grand_total != null ? api.grand_total : api.grandtotal ?? null)
      ? Number(api.grand_total ?? api.grandtotal)
      : null;

  // Fallbacks: use local computed values (rupees)
  const itemsSubtotalToShow =
    apiItemsSubtotal != null
      ? Number(apiItemsSubtotal.toFixed(2))
      : localItemsSubtotal;

  const activeRate = selectedCourier
    ? Number(selectedCourier.total_rate ?? selectedCourier.freight_charge ?? 0)
    : 0;
  const fallbackShippingTotal = Number((activeRate * quantity).toFixed(2));
  const shippingTotalToShow =
    apiShippingTotal != null
      ? Number(apiShippingTotal.toFixed(2))
      : fallbackShippingTotal;

  const grandTotalToShow =
    apiGrandTotal != null
      ? Number(apiGrandTotal.toFixed(2))
      : Number((itemsSubtotalToShow + shippingTotalToShow).toFixed(2));

  if (!mounted) return null;

  return (
    <section className="max-w-2xl mx-auto space-y-4">
      {/* When compact === false => show ONLY courier radio options */}
      {!compact && (
        <div className="rounded-2xl border p-4">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">
            Choose Delivery Option
          </h3>

          {loadingApi && (
            <p className="text-xs text-gray-500 mb-2">
              Looking up courier options for pincode {effectivePincode}…
            </p>
          )}

          {!loadingApi && courierOptions.length === 0 && (
            <div className="text-sm text-gray-600 mb-2">
              No courier options available for this pincode. Please change
              pincode or try again.
            </div>
          )}

          <div className="flex flex-col gap-2 ">
            {/*
              --> ONLY show the first VISIBLE_COUNT items by default.
              --> If showAll is true, show all courierOptions.
            */}
            {(showAll
              ? courierOptions
              : courierOptions.slice(0, VISIBLE_COUNT)
            ).map((c) => {
              const isChecked =
                String(selectedCourierId) === String(c.courier_id);
              return (
                <label
                  key={c.courier_id}
                  className={
                    "flex items-center justify-between gap-3 p-3 rounded-lg border transition " +
                    (isChecked
                      ? "border-[#a00300] bg-[#fff6f6]"
                      : "border-gray-200 hover:bg-gray-50")
                  }
                >
                  <div className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="radio"
                      name="selectedCourier"
                      value={c.courier_id}
                      checked={isChecked}
                      onChange={() => handleSelectCourier(c.courier_id)}
                      disabled={selecting}
                      className="mt-1 w-4 h-4 text-[#a00300] accent-[#a00300] cursor-pointer"
                    />
                    <div className="text-left">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">
                          {c.courier_name}
                        </span>
                        <span className="text-xs text-gray-500 px-2 py-0.5 bg-gray-100 rounded">
                          {c.delivery_type}
                        </span>
                      </div>
                      {c.etd && (
                        <div className="text-xs text-gray-500 mt-1">
                          ETA: {c.etd}
                        </div>
                      )}
                      <div className="text-xs text-gray-500 mt-1">
                        Rating: {c.rating ?? "NA"}
                      </div>
                    </div>
                  </div>

                  <div className="text-right cursor-pointer">
                    <div className="text-lg font-semibold text-gray-900">
                      ₹{(c.total_rate ?? c.freight_charge ?? 0).toFixed(2)}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          {/* <-- NEW: show/hide button to toggle remaining options */}
          {courierOptions.length > VISIBLE_COUNT && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setShowAll((s) => !s)}
                className="text-sm font-medium underline hover:no-underline text-[#a00300]"
              >
                {showAll
                  ? "Show less"
                  : `Show ${courierOptions.length - VISIBLE_COUNT} more`}
              </button>
            </div>
          )}

          {courierOptions.length > 0 && (
            <p className="text-xs text-gray-500 mt-2">
              Pick a courier to see updated shipping & grand total.
            </p>
          )}

          {!selectedCourierId && courierOptions.length > 0 && (
            <p className="text-sm text-yellow-600 mt-2">
              Please select a delivery option to update shipping & proceed to
              pay.
            </p>
          )}
        </div>
      )}

      {/* When compact === true => show ONLY totals (no courier list) */}
      {compact && (
        <>
          <div className="rounded-xl border p-4">
            <div className="flex justify-between items-center mb-2">
              <div>
                <div className="text-sm text-gray-600">Items subtotal</div>
                <div className="text-lg font-semibold">
                  ₹{itemsSubtotalToShow.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-600">Shipping</div>
                <div className="text-lg font-semibold">
                  ₹{shippingTotalToShow.toFixed(2)}
                </div>
              </div>
            </div>
            <div className="border-t pt-3 flex justify-between items-center">
              <div className="text-base font-medium">Grand total</div>
              <div className="text-2xl font-bold text-[#a00300]">
                ₹{grandTotalToShow.toFixed(2)}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
