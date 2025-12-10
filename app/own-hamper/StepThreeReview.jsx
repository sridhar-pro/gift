"use client";
import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";

// ---------- auth helper ----------

const genHamperId = () => String(Math.floor(1000 + Math.random() * 9000));
const keyFor = (id) => String(id);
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

const getLocalUserToken = () => localStorage.getItem("userToken") || null;
const getLocalHamperId = () => localStorage.getItem("hamperId") || null;

const SectionTitle = ({ children, right }) => (
  <div className="flex items-center justify-between px-4 py-2 bg-neutral-50 border-y border-black/10">
    <h3 className="text-sm font-semibold tracking-wide text-black/80 uppercase">
      {children}
    </h3>
    {right}
  </div>
);

const Row = ({ left, center, qty, right }) => (
  <div className="grid grid-cols-1 md:grid-cols-5 items-center gap-3 md:gap-4 px-4 py-3">
    <div className="col-span-2">{left}</div>
    <div className="text-center tabular-nums">{center}</div>
    <div className="text-center tabular-nums">{qty}</div>
    <div className="text-right tabular-nums font-medium text-black">
      {right}
    </div>
  </div>
);

const StepThreeReview = ({ defaultPincode = "600001", onConfirm }) => {
  // API state
  const [hamperSummary, setHamperSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingQty, setSavingQty] = useState(false);

  // map: { [hamperId]: qty }
  const [hamperQtyMap, setHamperQtyMap] = useState({});

  // refresh guard
  const [refreshing, setRefreshing] = useState(false);
  const latestRefreshTokenRef = React.useRef(0);

  // NEW: modal state
  const [showConfirmModal, setShowConfirmModal] = useState(false); // NEW

  const refreshHamperDataOnce = async () => {
    const token = ++latestRefreshTokenRef.current;
    setRefreshing(true);
    try {
      const data = await fetchHamperData(defaultPincode);
      if (token === latestRefreshTokenRef.current) {
        setHamperSummary(data);
        const all = Array.isArray(data?.hampers) ? data.hampers : [];
        setHamperQtyMap((prev) => {
          const next = { ...prev };
          all.forEach((h) => {
            const k = keyFor(h.hamper_id);
            if (!(k in next)) {
              const q = Number(h?.hamper_qty ?? MIN_QTY);
              next[k] = Number.isFinite(q) && q >= MIN_QTY ? q : MIN_QTY;
            }
          });
          return next;
        });
      }
    } finally {
      if (token === latestRefreshTokenRef.current) setRefreshing(false);
    }
  };

  // Quantity control
  const MIN_QTY = 25;
  const [hamperQty, setHamperQty] = useState(MIN_QTY);

  // ---------- shared: safe JSON reader ----------
  const readJsonSafely = async (res, endpoint = "unknown-endpoint") => {
    const raw = await res.text();

    if (!raw) {
      console.warn(`⚠️ [${endpoint}] Empty response body`, {
        status: res.status,
        headers: Object.fromEntries(res.headers.entries()),
      });
      return null;
    }

    try {
      return JSON.parse(raw);
    } catch (e) {
      console.group(`❌ Invalid JSON from ${endpoint}`);
      console.error("Status:", res.status);
      console.error("Headers:", Object.fromEntries(res.headers.entries()));
      console.error("Raw body:", raw.slice(0, 300));
      console.error("Parse error:", e.message);
      console.groupEnd();

      throw new Error(
        `Invalid JSON from ${endpoint}. Check console for details.`
      );
    }
  };

  // ---------- update qty for a specific hamper id ----------
  const updateHamperQtyApiFor = async (hamperId, nextQty) => {
    const userToken = getLocalUserToken();
    if (!userToken || !hamperId) throw new Error("Missing userToken/hamperId");

    let authToken = await ensureAuthToken();

    const doPost = () =>
      fetch("/api/update_hamper_qty", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          user_token: userToken,
          hamper_id: Number(hamperId),
          hamper_qty: Number(nextQty),
        }),
      });

    let res = await doPost();
    if (res.status === 401) {
      localStorage.removeItem("authToken");
      authToken = await ensureAuthToken();
      res = await doPost();
    }
    if (!res.ok) {
      // try to read body once for better error logs
      let msg = "";
      try {
        const t = await res.text();
        msg = t?.slice(0, 200) || "";
      } catch {}
      throw new Error(`update_hamper_qty failed (${res.status}) ${msg}`);
    }

    // Handle 204/empty body gracefully
    return readJsonSafely(res); // may be null if API replies with no body
  };

  const removeHamperApiFor = async (hamperId) => {
    const userToken = getLocalUserToken();
    if (!userToken || !hamperId) throw new Error("Missing userToken/hamperId");

    let authToken = await ensureAuthToken();

    const doPost = () =>
      fetch("/api/removehamper", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          user_token: userToken,
          hamper_id: Number(hamperId),
        }),
      });

    let res = await doPost();
    if (res.status === 401) {
      localStorage.removeItem("authToken");
      authToken = await ensureAuthToken();
      res = await doPost();
    }
    if (!res.ok) {
      let msg = "";
      try {
        const t = await res.text();
        msg = t?.slice(0, 200) || "";
      } catch {}
      throw new Error(`removehamper failed (${res.status}) ${msg}`);
    }

    return readJsonSafely(res, "removehamper"); // handles empty body too
  };

  const handleRemoveHamper = async (hamperId) => {
    if (!hamperId) return;

    // Show loading toast in center
    const loadingId = toast.loading("Removing hamper...", {
      position: "top-right",
    });

    try {
      await removeHamperApiFor(hamperId);

      setHamperQtyMap((prev) => {
        const next = { ...prev };
        delete next[keyFor(hamperId)];
        return next;
      });

      await refreshHamperDataOnce();

      const activeId = Number(getLocalHamperId());
      if (activeId === Number(hamperId)) {
        localStorage.removeItem("hamperId");
      }

      toast.success("Hamper removed!", {
        position: "top-right",
      });
    } catch (error) {
      console.error(error);
      toast.error("Failed to remove hamper.", {
        position: "top-center",
      });
    } finally {
      toast.dismiss(loadingId);
    }
  };

  const formatPrice = (price) => {
    const num = Number(price);
    return isNaN(num) ? "₹ 0.00" : `₹ ${num.toFixed(2)}`;
  };

  // ✅ REPLACE your fetchHamperData with this
  const fetchHamperData = async (pincode) => {
    const userToken = getLocalUserToken();
    if (!userToken) throw new Error("Missing userToken in localStorage");

    let authToken = await ensureAuthToken();

    const body = {
      user_token: String(userToken),
      delivery_pincode:
        String(pincode || "")
          .replace(/\D/g, "")
          .slice(0, 6) || "600001",
    };

    const doPost = () =>
      fetch("/api/hamperdata", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(body),
      });

    let res = await doPost();

    if (res.status === 401) {
      localStorage.removeItem("authToken");
      authToken = await ensureAuthToken();
      res = await doPost();
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.error("❌ hamperdata failed", {
        status: res.status,
        body: txt.slice(0, 300),
      });
      throw new Error(`hamperdata failed (${res.status})`);
    }

    // ✅ Use our safe parser
    const data = await readJsonSafely(res, "hamperdata");

    // console.groupCollapsed("%c📦 Hamper Data Received", "color: green;");
    // console.log(data);
    // console.groupEnd();

    return data;
  };

  const hampers = Array.isArray(hamperSummary?.hampers)
    ? hamperSummary.hampers
    : [];

  const activeHamperId = Number(getLocalHamperId());
  const activeHamper =
    hampers.find((h) => Number(h?.hamper_id) === activeHamperId) ||
    hampers[0] ||
    null;

  const activeItems = Array.isArray(activeHamper?.items)
    ? activeHamper.items
    : [];

  // API: update hamper qty (active)
  const updateHamperQtyApi = async (nextQty) => {
    const userToken = getLocalUserToken();
    const hamperId = getLocalHamperId();
    if (!userToken || !hamperId) {
      throw new Error("Missing userToken or hamperId in localStorage");
    }

    let authToken = await ensureAuthToken();

    const doPost = () =>
      fetch("/api/update_hamper_qty", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          user_token: userToken,
          hamper_id: Number(hamperId),
          hamper_qty: Number(nextQty),
        }),
      });

    let res = await doPost();
    if (res.status === 401) {
      localStorage.removeItem("authToken");
      authToken = await ensureAuthToken();
      res = await doPost();
    }
    if (!res.ok) throw new Error(`update_hamper_qty failed (${res.status})`);
    const data = await res.json();
    return data;
  };

  // ---------- your existing effect (unchanged logic, now resilient) ----------
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const data = await fetchHamperData(defaultPincode);
        if (!mounted) return;

        setHamperSummary(data);

        const all = Array.isArray(data?.hampers) ? data.hampers : [];
        const initialMap = {};
        all.forEach((h) => {
          const q = Number(h?.hamper_qty ?? MIN_QTY);
          initialMap[h.hamper_id] =
            Number.isFinite(q) && q >= MIN_QTY ? q : MIN_QTY;
        });
        setHamperQtyMap(initialMap);

        const toFix = all
          .filter((h) => Number(h?.hamper_qty || 0) < MIN_QTY)
          .map((h) => updateHamperQtyApiFor(h.hamper_id, MIN_QTY));

        if (toFix.length) {
          Promise.all(toFix)
            .then(() => refreshHamperDataOnce())
            .catch((err) => console.error("Auto-fix qty error:", err));
        }

        const activeId = Number(getLocalHamperId());
        const act =
          all.find((h) => Number(h?.hamper_id) === activeId) || all[0];
        const initialQty = Number(initialMap[act?.hamper_id] ?? MIN_QTY);
        setHamperQty(initialQty);
      } catch (e) {
        console.error(e);
        setHamperSummary(null);
        setHamperQty(MIN_QTY);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [defaultPincode]);

  // derive UI
  const apiHamper = hamperSummary?.hampers?.[0] || null;
  const apiItems = Array.isArray(apiHamper?.items) ? apiHamper.items : [];

  const productsFromApi = apiItems.filter(
    (it) => String(it.product_type).toLowerCase() === "product"
  );
  const boxFromApi = apiItems.find(
    (it) => String(it.product_type).toLowerCase() === "box"
  );

  const perHamperSubtotal = useMemo(() => {
    let subtotal = 0;
    activeItems.forEach((it) => {
      const price = Number(it?.price) || 0;
      const qty = Number(it?.quantity) || 1;
      subtotal += price * qty;
    });
    return subtotal;
  }, [activeItems]);

  const grandTotal = useMemo(() => {
    if (Number.isFinite(Number(hamperSummary?.grand_total))) {
      return Number(hamperSummary.grand_total) || 0;
    }
    return perHamperSubtotal * (Number(hamperQty) || 0);
  }, [hamperSummary, perHamperSubtotal, hamperQty]);

  const overallGrandTotal = useMemo(() => {
    if (!Array.isArray(hampers)) return 0;
    return hampers.reduce((sum, ham) => {
      const items = Array.isArray(ham.items) ? ham.items : [];
      const sub = items.reduce((s, it) => {
        const price = Number(it?.price) || 0;
        const qty = Number(it?.quantity) || 1;
        return s + price * qty;
      }, 0);
      const k = keyFor(ham.hamper_id);
      const q = Number(
        (hamperQtyMap && hamperQtyMap[k]) ??
          Math.max(Number(ham?.hamper_qty) || 0, MIN_QTY)
      );
      return sum + sub * q;
    }, 0);
  }, [hampers, hamperQtyMap]);

  // qty handlers
  const applyQtyChangeFor = async (hamperId, nextQty) => {
    if (nextQty < MIN_QTY) return;
    setSavingQty(true);
    try {
      await updateHamperQtyApiFor(hamperId, nextQty);
      const k = keyFor(hamperId);
      setHamperQtyMap((prev) => ({ ...prev, [k]: nextQty }));
      await refreshHamperDataOnce();
    } catch (e) {
      console.error(e);
    } finally {
      setSavingQty(false);
    }
  };

  const handleIncFor = (hamperId) => {
    const k = keyFor(hamperId);
    const curr = Number(hamperQtyMap[k] || MIN_QTY);
    applyQtyChangeFor(hamperId, curr + 1);
  };
  const handleDecFor = (hamperId) => {
    const k = keyFor(hamperId);
    const curr = Number(hamperQtyMap[k] || MIN_QTY);
    if (curr <= MIN_QTY) return;
    applyQtyChangeFor(hamperId, curr - 1);
  };
  const handleDirectInputFor = (hamperId, e) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) return;
    const parsed = Number(raw);
    if (parsed >= MIN_QTY) applyQtyChangeFor(hamperId, parsed);
  };

  const handleAddNewHamper = () => {
    const newId = genHamperId();
    localStorage.setItem("hamperId", newId);
    setHamperQty(MIN_QTY);
    setHamperSummary(null);
    window.location.reload();
  };

  const applyQtyChange = async (nextQty) => {
    if (nextQty < MIN_QTY) return;
    setSavingQty(true);
    try {
      await updateHamperQtyApi(nextQty);
      setHamperQty(nextQty);
      await refreshHamperDataOnce();
    } catch (e) {
      console.error(e);
    } finally {
      setSavingQty(false);
    }
  };

  const handleDec = () => {
    if (hamperQty <= MIN_QTY) return;
    applyQtyChange(hamperQty - 1);
  };

  const handleInc = () => {
    applyQtyChange(hamperQty + 1);
  };

  const handleDirectInput = (e) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (!raw) return;
    const parsed = Number(raw);
    if (parsed >= MIN_QTY) applyQtyChange(parsed);
  };

  // CHANGED: separate "proceed" logic from the button that opens the modal
  const proceedToCheckout = async () => {
    // NEW
    setSavingQty(true);
    try {
      const ops = (Array.isArray(hampers) ? hampers : []).map((h) => {
        const k = keyFor(h.hamper_id);
        const nextQty = Number(
          (hamperQtyMap && hamperQtyMap[k]) ??
            Math.max(Number(h?.hamper_qty) || 0, MIN_QTY)
        );
        return updateHamperQtyApiFor(h.hamper_id, nextQty);
      });

      await Promise.all(ops);
      await refreshHamperDataOnce();
      onConfirm && onConfirm();
    } catch (e) {
      console.error(e);
    } finally {
      setSavingQty(false);
      setShowConfirmModal(false); // NEW: close modal after action
    }
  };

  // CHANGED: main checkout button now opens modal
  const handleCheckout = () => {
    // CHANGED
    setShowConfirmModal(true);
  };

  // ---------- UI ----------
  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-black/10 shadow-sm p-6">
        <div className="h-6 w-56 rounded bg-black/5 animate-pulse mb-2" />
        <div className="h-4 w-80 rounded bg-black/5 animate-pulse mb-6" />
        <div className="h-10 w-full rounded bg-black/5 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-0 md:p-0 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 md:px-8 md:py-6 bg-gradient-to-b from-white to-neutral-50 border-b border-black/10 sticky top-0 z-10 mb-4">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h2 className="text-base md:text-xl font-semibold tracking-wide text-black">
              Your Custom Hamper
            </h2>
            <p className="text-black/60 mt-1">
              Review contents, set quantity, and proceed to checkout.
            </p>
          </div>

          <div className="flex items-end gap-6 w-full md:w-auto justify-between md:justify-end">
            <div className="text-right">
              <div className="text-xs text-black/50">Hampers</div>
              <div className="text-lg font-medium text-black tabular-nums">
                {Array.isArray(hampers) ? hampers.length : 0}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-black/50">Overall Grand Total</div>
              <div className="text-xl md:text-2xl font-semibold text-black tabular-nums">
                {formatPrice(overallGrandTotal)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CONTENT: show all hampers */}
      <div className="space-y-6">
        {hampers.map((h, idx) => {
          const items = Array.isArray(h.items) ? h.items : [];
          const products = items.filter(
            (it) => String(it.product_type).toLowerCase() === "product"
          );
          const box = items.find(
            (it) => String(it.product_type).toLowerCase() === "box"
          );

          const hSubtotal = items.reduce((sum, it) => {
            const price = Number(it?.price) || 0;
            const qty = Number(it?.quantity) || 1;
            return sum + price * qty;
          }, 0);

          const key = keyFor(h.hamper_id);
          const qtyForThis = Number(
            (hamperQtyMap && hamperQtyMap[key]) ??
              Math.max(Number(h?.hamper_qty) || 0, MIN_QTY)
          );
          const hGrand = hSubtotal * qtyForThis;

          const isActive = Number(h?.hamper_id) === activeHamperId;

          return (
            <div
              key={h.hamper_id}
              className="rounded-2xl border border-black/10 overflow-hidden bg-white"
            >
              {/* Header */}
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-2 bg-neutral-50 border-b border-black/10">
                <div className="flex items-center gap-3">
                  <h3 className="text-sm font-semibold tracking-wide text-black/80 uppercase">
                    {`Customized Hamper ${idx + 1}`}
                  </h3>
                  {isActive && (
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full bg-black text-white"
                      title="This is the hamper you’re editing now"
                    >
                      Current
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-3 text-xs text-black/60">
                    <span>Items: {products.length + (box ? 1 : 0)}</span>
                    <span>Qty: {qtyForThis}</span>
                    <span className="font-medium text-black">
                      Per Hamper: {formatPrice(hSubtotal)}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="Remove hamper"
                    title="Remove this hamper"
                    onClick={() => handleRemoveHamper(h.hamper_id)}
                    disabled={savingQty}
                    className="ml-2 p-1.5 rounded-lg border border-red-200/60 text-red-600 hover:bg-red-50 hover:border-red-300 transition disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Per-hamper controls and totals */}
              <div className="px-4 py-3 border-b border-black/10 bg-white/60 flex flex-wrap items-end gap-6 justify-between">
                <div className="flex items-center">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-black/10 px-2 py-1 bg-white">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      className={`h-8 w-8 rounded-lg border border-black/10 flex items-center justify-center transition ${
                        qtyForThis <= MIN_QTY
                          ? "opacity-50 cursor-not-allowed"
                          : "hover:bg-black/5"
                      }`}
                      onClick={() => handleDecFor(h.hamper_id)}
                      disabled={savingQty || qtyForThis <= MIN_QTY}
                      title={`Minimum ${MIN_QTY}`}
                    >
                      −
                    </button>
                    <input
                      inputMode="numeric"
                      pattern="[0-9]*"
                      className="w-14 text-center outline-none bg-transparent tabular-nums"
                      value={qtyForThis}
                      onChange={(e) => handleDirectInputFor(h.hamper_id, e)}
                      disabled={savingQty}
                      aria-label="Hamper quantity"
                    />
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      className="h-8 w-8 rounded-lg border border-black/10 flex items-center justify-center transition hover:bg-black/5"
                      onClick={() => handleIncFor(h.hamper_id)}
                      disabled={savingQty}
                    >
                      +
                    </button>
                  </div>
                  <span className="ml-2 text-xs text-black/50">
                    (min {MIN_QTY})
                  </span>
                </div>

                <div className="flex items-end gap-8">
                  <div className="text-right">
                    <div className="text-xs text-black/50">Per Hamper</div>
                    <div className="text-lg font-medium text-black tabular-nums">
                      {formatPrice(hSubtotal)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-black/50">Quantity</div>
                    <div className="text-lg font-medium text-black tabular-nums">
                      × {qtyForThis}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-black/60">Grand Total</div>
                    <div className="text-xl font-semibold text-black tabular-nums">
                      {formatPrice(hGrand)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Box */}
              {box && (
                <>
                  <SectionTitle>Box</SectionTitle>
                  <div className="px-4 py-3">
                    <Row
                      left={
                        <div>
                          <p className="font-semibold text-black capitalize">
                            {box.name || "Gift Box"}
                          </p>
                          <p className="text-sm text-black/60">Gift Box</p>
                        </div>
                      }
                      center={<span>{formatPrice(box.price)}</span>}
                      qty={
                        <span className="text-black/60">
                          {Number(box.quantity || 1)}
                        </span>
                      }
                      right={
                        <span>
                          {formatPrice(
                            box.subtotal ??
                              Number(box.price || 0) * Number(box.quantity || 1)
                          )}
                        </span>
                      }
                    />
                  </div>
                </>
              )}

              {/* Products */}
              <SectionTitle
                right={
                  <span className="text-xs text-black/50">
                    {products.length} item{products.length !== 1 ? "s" : ""}
                  </span>
                }
              >
                Products
              </SectionTitle>

              <div className="divide-y divide-black/10">
                <AnimatePresence initial={false}>
                  {products.length > 0 ? (
                    products.map((p, idx) => {
                      const price = Number(p?.price) || 0;
                      const qty = Number(p?.quantity) || 1;
                      const line = Number(p?.subtotal ?? price * qty);
                      return (
                        <motion.div
                          key={`${h.hamper_id}-${p?.product_id ?? "p"}-${idx}`}
                          layout
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className="px-4 py-3"
                        >
                          <Row
                            left={
                              <div className="w-full text-center md:text-left">
                                <p className="font-semibold text-black capitalize">
                                  {p?.name || "Product"}
                                </p>
                                <p className="text-sm text-black/60">
                                  Hamper Item
                                </p>
                              </div>
                            }
                            center={<span>{formatPrice(price)}</span>}
                            qty={<span>{qty}</span>}
                            right={<span>{formatPrice(line)}</span>}
                          />
                        </motion.div>
                      );
                    })
                  ) : (
                    <div className="px-4 py-6">
                      <p className="text-center text-black/50 italic">
                        No products in hamper.
                      </p>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>

      {/* FOOTER SUMMARY */}
      <div className="px-6 py-6 md:px-8 border-t border-black/10 bg-white">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="text-sm text-black/60">
            Tax included. Shipping calculated at checkout.
          </div>

          <div className="w-full md:w-auto">
            <div className="flex flex-col md:flex-row md:items-end md:justify-end gap-4 md:gap-8">
              <div className="grid grid-cols-3 gap-4 md:flex md:items-end md:gap-8 w-full md:w-auto">
                <div className="text-center md:text-right">
                  <div className="text-sm text-black/60">Grand Total</div>
                  <div className="text-2xl font-semibold text-black tabular-nums">
                    {formatPrice(grandTotal)}
                  </div>
                </div>
              </div>

              {/* CHANGED: removed "Add New Hamper" button completely */}

              <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                <motion.button
                  onClick={handleCheckout} // CHANGED: opens modal
                  whileTap={{ scale: 0.98 }}
                  disabled={savingQty}
                  className={`w-full sm:w-auto inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-black px-6 py-2.5 font-semibold text-white transition focus:outline-none focus-visible:ring-2 focus-visible:ring-black ${
                    savingQty
                      ? "bg-gray-500 cursor-wait"
                      : "bg-black hover:bg-black/90"
                  }`}
                  title="We’ll save hamper quantity before continuing"
                >
                  {savingQty ? "Saving..." : "Checkout"}
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* NEW: Confirm Modal */}
      <AnimatePresence>
        {showConfirmModal && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setShowConfirmModal(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showConfirmModal && (
          <motion.div
            key="modal"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-4 bottom-72 md:bottom-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full max-w-lg rounded-2xl border border-black/10 bg-white shadow-xl overflow-hidden">
              {/* top ribbon */}
              <div className="relative">
                <div className="absolute inset-0 bg-[radial-gradient(800px_200px_at_90%_-20%,#f3f4f6,transparent)]" />
                <div className="relative px-6 py-4 border-b border-black/10 flex items-center justify-between">
                  <h3 className="text-base md:text-lg font-semibold text-black">
                    Need another pack of hamper?
                  </h3>
                  <button
                    aria-label="Close"
                    className="h-8 w-8 rounded-xl border border-black/10 hover:bg-black/5"
                    onClick={() => setShowConfirmModal(false)}
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="px-6 py-5">
                <p className="text-black/70">
                  You can add one more customized hamper now, or continue to
                  checkout. We’ll save your quantities either way. Your future
                  self will thank you. Probably.
                </p>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleAddNewHamper}
                    className="inline-flex items-center justify-center rounded-xl border border-black px-4 py-2.5 font-semibold bg-white text-black hover:bg-black/5"
                    title="Start a fresh hamper"
                  >
                    Add Another Hamper
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={proceedToCheckout} // NEW: same flow as original checkout
                    disabled={savingQty}
                    className={`inline-flex items-center justify-center rounded-xl border border-black px-4 py-2.5 font-semibold text-white ${
                      savingQty
                        ? "bg-gray-500 cursor-wait"
                        : "bg-black hover:bg-black/90"
                    }`}
                    title="Save and go to checkout"
                  >
                    {savingQty ? "Saving…" : "Proceed to Checkout"}
                  </motion.button>
                </div>
              </div>

              <div className="px-6 py-3 bg-neutral-50 border-t border-black/10 text-xs text-black/60">
                Tip: Minimum quantity stays {MIN_QTY}. We’ve got your back.
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default StepThreeReview;
