"use client";
import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const StepTwoCustomize = ({ selectedBox, setSelectedBox, setTotal, total }) => {
  const [boxes, setBoxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectingId, setSelectingId] = useState(null); // in-flight addhamper for a box

  // ---------- Helpers: tokens + API ----------
  // put near other helpers
  const getBoxKey = () => {
    const hamperId =
      localStorage.getItem("hamperId") ||
      getOrCreateLocal("hamperId", "hamperId", genHamperId);
    return `hamper_box_${hamperId}`;
  };

  const persistSelectedBoxId = (id) => {
    try {
      localStorage.setItem(getBoxKey(), String(id || ""));
    } catch {}
  };

  const readPersistedBoxId = () => {
    try {
      const raw = localStorage.getItem(getBoxKey());
      if (!raw) return null;
      return raw;
    } catch {
      return null;
    }
  };

  const genUserToken = (len = 7) => {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let out = "";
    for (let i = 0; i < len; i++)
      out += chars[Math.floor(Math.random() * chars.length)];
    return out; // e.g., "dsfd789"
  };

  const genHamperId = () => String(Math.floor(1000 + Math.random() * 9000)); // "1234"

  const getOrCreateLocal = (key, label, generator) => {
    let val = localStorage.getItem(key);
    if (!val) {
      val = generator();
      localStorage.setItem(key, val);
      // console.log(`${label} created:`, val);
    } else {
      // console.log(`${label} existing:`, val);
    }
    return val;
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

  const postAddHamperBox = async ({ boxId, qty = 1 }) => {
    const userToken = getOrCreateLocal("userToken", "userToken", genUserToken);
    const hamperId = getOrCreateLocal("hamperId", "hamperId", genHamperId);
    let authToken = await ensureAuthToken();

    const payload = {
      user_token: userToken,
      hamper_id: hamperId,
      type: "box",
      product_id: boxId, // backend expects this field name
      variant_id: "",
      qty,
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
    if (!res.ok)
      throw new Error(`addhamper (box) failed with status ${res.status}`);

    const data = await res.json();
    // console.log("addhamper (box) response:", data);
    return data;
  };

  // Fetch gift boxes (GET, no body) with token + 401 retry
  useEffect(() => {
    const fetchBoxes = async () => {
      try {
        setLoading(true);

        // Try existing token; if absent, login to get one
        let authToken = localStorage.getItem("authToken");
        if (!authToken) {
          const authResponse = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: "admin", password: "Admin@123" }),
          });
          const authData = await authResponse.json();
          if (authData?.status === "success" && authData?.token) {
            authToken = authData.token;
            localStorage.setItem("authToken", authToken);
          } else {
            throw new Error("Authentication failed");
          }
        }

        const doRequest = async () =>
          fetch("/api/giftBox", {
            method: "GET",
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${authToken}`,
            },
          });

        let response = await doRequest();

        // If token expired, clear and retry once
        if (response.status === 401) {
          localStorage.removeItem("authToken");
          const authResponse = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: "admin", password: "Admin@123" }),
          });
          const authData = await authResponse.json();
          if (authData?.status === "success" && authData?.token) {
            authToken = authData.token;
            localStorage.setItem("authToken", authToken);
            response = await doRequest();
          } else {
            throw new Error("Authentication failed (retry)");
          }
        }

        if (!response.ok)
          throw new Error(`Request failed with status ${response.status}`);

        const data = await response.json();
        // console.log("Box data :", data);
        const apiBoxes = Array.isArray(data?.data) ? data.data : [];

        const formatted = apiBoxes.map((b) => ({
          id: b.id,
          name: b.name,
          price: Number.parseFloat(b.price || "0"), // rupees (e.g., "100.00")
          image: b.image
            ? `https://marketplace.yuukke.com/assets/uploads/${b.image}`
            : "/placeholder.jpg",
          dimensions: b.product_dimensions,
          minValue: b.minimum_value,
          status: b.status,
          category: b.category_id,
        }));

        setBoxes(formatted);
      } catch (err) {
        console.error("Error fetching gift boxes:", err);
        setBoxes([]);
      } finally {
        setLoading(false);
      }
    };

    fetchBoxes();
  }, []);

  // after setBoxes(formatted) in fetchBoxes, OR in a separate effect that runs when boxes change:
  useEffect(() => {
    if (!boxes?.length) return;

    const persistedId = readPersistedBoxId();
    if (!persistedId) return;

    const found = boxes.find((b) => String(b.id) === String(persistedId));
    if (!found) return;

    // If UI already has that selection, skip
    if (selectedBox?.id === found.id) return;

    // Adjust total: remove previous box price, add persisted one
    const prevPrice = selectedBox ? Number(selectedBox.price) || 0 : 0;
    const newPrice = Number(found.price) || 0;
    setSelectedBox(found);
    setTotal(total - prevPrice + newPrice);
  }, [boxes]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (selectedBox?.id != null) persistSelectedBoxId(selectedBox.id);
  }, [selectedBox]);

  const handleSelectBox = async (box) => {
    if (selectingId) return;

    const prev = selectedBox;
    const prevPrice = prev ? Number(prev.price) || 0 : 0;
    const newPrice = Number(box.price) || 0;

    // Optimistic UI update
    setSelectedBox(box);
    setTotal(total - prevPrice + newPrice);
    persistSelectedBoxId(box.id);

    try {
      setSelectingId(box.id);

      // If a different box was selected earlier, zero it out server-side
      if (prev && String(prev.id) !== String(box.id)) {
        // qty 0 to remove previous
        await postAddHamperBox({ boxId: String(prev.id), qty: 0 });
      }

      // Ensure the new one is present (absolute = 1)
      await postAddHamperBox({ boxId: String(box.id), qty: 1 });
    } catch (e) {
      console.error("Error adding box to hamper:", e);
      // Optional rollback (commented if you prefer to keep optimistic state):
      // setSelectedBox(prev);
      // setTotal(total);
      // persistSelectedBoxId(prev?.id || "");
    } finally {
      setSelectingId(null);
    }
  };

  // Loading skeleton
  if (loading) {
    return (
      <div>
        <div className="mb-6">
          <div className="h-8 w-56 rounded-md bg-black/5 animate-pulse mb-3" />
          <div className="h-4 w-96 rounded-md bg-black/5 animate-pulse" />
        </div>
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
          Choose Your Box
        </h2>
        <p className="text-black/60 mt-1 italic">
          Select the perfect box style to match your hamper’s vibe.
        </p>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {boxes.map((box) => {
          const isSelected = selectedBox?.id === box.id;
          const isBusy = selectingId === box.id;

          return (
            <motion.button
              key={box.id}
              type="button"
              onClick={() => !isBusy && handleSelectBox(box)}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              disabled={isBusy}
              className={`group text-left bg-white rounded-2xl border shadow-sm overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-black
                ${
                  isSelected
                    ? "border-black shadow-lg"
                    : "border-black/10 hover:shadow-lg"
                }
                ${isBusy ? "opacity-60 cursor-not-allowed" : ""}`}
            >
              {/* Image */}
              <div className="relative w-full h-72 overflow-hidden">
                <motion.img
                  src={box.image}
                  alt={box.name}
                  initial={{ scale: 1.02 }}
                  whileHover={{ scale: 1.08 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" />
                <AnimatePresence>
                  {isSelected && (
                    <motion.span
                      className="absolute inset-0"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                    />
                  )}
                </AnimatePresence>
              </div>

              {/* Info */}
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-black line-clamp-2 capitalize">
                    {box.name}
                  </h3>
                  {/* Radio badge */}
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full border
                      ${
                        isSelected
                          ? "bg-black border-black"
                          : "bg-white border-black/40"
                      }`}
                    aria-hidden
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full transition
                        ${isSelected ? "bg-white" : "bg-black/30"}`}
                    />
                  </span>
                </div>

                <p className="mt-2 text-lg font-semibold text-black tabular-nums">
                  ₹
                  {(Number(box.price) || 0).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>

                {/* {(box.dimensions || box.minValue) && (
                  <p className="mt-1 text-xs text-black/50">
                    {box.dimensions ? `Dimensions: ${box.dimensions}` : ""}{" "}
                    {box.minValue ? `• Min: ${box.minValue}` : ""}
                  </p>
                )} */}

                <AnimatePresence>
                  {isSelected && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="mt-3 inline-flex items-center gap-2 rounded-lg border border-black/15 bg-black/5 px-3 py-1.5 text-sm font-medium text-black"
                    >
                      <span className="inline-block h-2 w-2 rounded-full bg-black" />
                      {isBusy ? "Updating…" : "Selected"}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

export default StepTwoCustomize;
