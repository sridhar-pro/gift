"use client";
import { useState, useEffect, useRef } from "react";
import { X, CheckCircle, Wallet2 } from "lucide-react";
import toast, { Toaster } from "react-hot-toast";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useSession } from "../context/SessionContext";
import ShippingSummaryPage from "../checkout/ShippingSummaryPage";
import { useAuth } from "../utills/AuthContext";

const PopupForm = ({
  isOpen = false,
  onClose,
  product,
  category,
  categoryContent,
  inline = false,
  defaultCatalogue,
  apiAddress,
  // NEW props from parent
  unitPrice: unitPriceProp, // rupees number (optional)
  quantity: quantityProp, // number (optional)
  totalPricePaisa: totalPricePaisaProp, // paisa number (optional)
  selectedVariants: selectedVariantsProp, // optional object { "<productId>": { id, name, ... } or id }
  variantIds: variantIdsProp, // optional object { "<productId>": <variantId> }
}) => {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const { isLoggedIn } = useSession();

  const useApiAddress = !!apiAddress;

  const { getValidToken } = useAuth();

  const fetchWithAuth = async (url, options = {}, retry = false) => {
    const token = await getValidToken();
    const res = await fetch(url, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (res.status === 401 && !retry) {
      localStorage.removeItem("authToken");
      return fetchWithAuth(url, options, true);
    }

    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  };

  function useHistorySaver(
    { name = "", email = "", phone = "" },
    opts = { logging: true }
  ) {
    const lastSentRef = useRef({ name: null, email: null, phone: null });
    const nameTimerRef = useRef(null);
    const emailTimerRef = useRef(null);
    const sendSeqRef = useRef(0);

    const latestNameRef = useRef((name || "").toString());

    useEffect(() => {
      latestNameRef.current = (name || "").toString();
    }, [name]);

    const log = (...args) =>
      opts.logging && console.log("[history-save]", ...args);

    // digits only
    const digitsOnly = (s) => (s || "").toString().replace(/\D/g, "");

    // email validation
    const isValidEmail = (s) =>
      typeof s === "string" &&
      s.length > 3 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

    // send function
    const sendHistory = async (payload) => {
      const body = {
        name: payload.name || "",
        email: payload.email || "",
        phone: payload.phone || "",
      };

      const seq = ++sendSeqRef.current;
      // log(`#${seq} → preparing to send`, body);

      const authFetch =
        typeof fetchWithAuth === "function"
          ? fetchWithAuth
          : typeof fetchWithAuth === "function"
          ? fetchWithAuth
          : null;

      if (authFetch) {
        try {
          const res = await authFetch("/api/history_save", {
            method: "POST",
            body,
          });
          // log(`#${seq} ✓ saved successfully (authFetch)`, res);
          return;
        } catch (err) {
          // log(`#${seq} ✖ authFetch failed:`, err);
        }
      } else {
        // log(`#${seq} → no auth wrapper found; attempting direct fetch`);
      }

      try {
        const res = await fetch("/api/history_save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          keepalive: true,
        });

        if (!res.ok) {
          const text = await res.text().catch(() => null);
          throw new Error(`HTTP ${res.status}: ${text}`);
        }

        const json = await res.json().catch(() => null);
        // log(`#${seq} ✓ saved successfully (unauthenticated)`, json);
        return;
      } catch (err2) {
        // log(`#${seq} ✖ unauthenticated fetch failed:`, err2);
      }

      try {
        if (typeof navigator !== "undefined" && navigator.sendBeacon) {
          const blob = new Blob([JSON.stringify(body)], {
            type: "application/json",
          });
          const ok = navigator.sendBeacon("/api/history_save", blob);
          // log(`#${seq} → sendBeacon invoked, success?`, ok);
          if (ok) return;
        } else {
          // log(`#${seq} → sendBeacon not available`);
        }
      } catch (beErr) {
        // log(`#${seq} ✖ sendBeacon failed:`, beErr);
      }

      // log(`#${seq} ✖ all attempts failed for history_save`);
    };

    // onBlur name handler
    const onNameBlur = () => {
      const currentName = (latestNameRef.current || "").toString();

      if (currentName.length < 3) {
        // log("onNameBlur: name < 3 chars — not sending", currentName);
        return;
      }

      if (lastSentRef.current.name === currentName) {
        // log("onNameBlur: name unchanged (already sent), skipping:", currentName);
        return;
      }

      lastSentRef.current.name = currentName;
      // log("onNameBlur: sending name (>=3 chars) with other field values.");
      sendHistory({ name: currentName, email, phone });
    };

    // EMAIL watcher
    useEffect(() => {
      const currentEmail = (email || "").toString().trim();

      if (!isValidEmail(currentEmail)) {
        // log("email not valid yet:", currentEmail);
        return;
      }

      if (emailTimerRef.current) clearTimeout(emailTimerRef.current);
      emailTimerRef.current = setTimeout(() => {
        if (lastSentRef.current.email === currentEmail) {
          // log("email unchanged (already sent), skipping:", currentEmail);
          return;
        }
        lastSentRef.current.email = currentEmail;
        // log("email validated — sending history payload.");
        sendHistory({ name, email: currentEmail, phone });
      }, 300);

      return () => {
        if (emailTimerRef.current) {
          clearTimeout(emailTimerRef.current);
          emailTimerRef.current = null;
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [email, name, phone]);

    // PHONE watcher
    useEffect(() => {
      const digits = digitsOnly(phone);

      if (digits.length === 10) {
        if (lastSentRef.current.phone === digits) {
          // log("phone unchanged (already sent), skipping:", digits);
          return;
        }
        lastSentRef.current.phone = digits;
        // log("phone reached 10 digits — sending history payload.");
        sendHistory({ name, email, phone: digits });
      } else {
        // log("phone length not 10 yet:", digits.length);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phone, name, email]);

    return { onNameBlur };
  }

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    city: "",
    state: "",
    address: "",
    pincode: "",
    landmark: "",
    giftingFor: "",
    budget: "",
    quantity: "",
    prebookingType: "order",
    catalogue: defaultCatalogue ?? categoryContent?.title ?? "",
  });

  // ⬇⬇⬇ ADD THIS EXACTLY HERE ⬇⬇⬇
  const { onNameBlur } = useHistorySaver(
    {
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
    },
    { logging: true }
  );

  const [loading, setLoading] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [insertedId, setInsertedId] = useState(null);
  const [selectedMethod, setSelectedMethod] = useState("razorpay");
  const [showInfo, setShowInfo] = useState(true);

  // near top of PopupForm component, add state:
  const [selectedCourierId, setSelectedCourierId] = useState(null);
  const [apiGrandTotalPaisa, setApiGrandTotalPaisa] = useState(null);
  const [apiLoading, setApiLoading] = useState(false);

  // Updated fetchHamperSingleCheckout: includes optional courier_id
  const fetchHamperSingleCheckout = async (
    deliveryPincode = 600001,
    courier_id = null
  ) => {
    try {
      const userToken = localStorage.getItem("user_token"); // MUST already exist

      if (!userToken) {
        console.error("❌ No user_token found in localStorage!");
        return null;
      }

      const authToken = localStorage.getItem("authToken");

      const body = {
        user_token: String(userToken),
        delivery_pincode: Number(deliveryPincode), // default 600001
      };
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
        console.warn(
          "⚠️ get_hamper_single_checkout failed with status:",
          resp.status
        );
        return null;
      }

      const data = await resp.json().catch(() => null);

      // console.log("🛒 Checkout API response:", data);

      return data;
    } catch (err) {
      console.error("❌ fetchHamperSingleCheckout error:", err);
      return null;
    }
  };

  // effect: fetch API when popup opens or quantity/pincode/courier changes
  // replace existing effect that fetches checkout with this stricter version
  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!isOpen) return;

      const pin = formData?.pincode || 600001;
      // we will attempt only if pincode length = 6 (keeps behavior consistent)
      if (!pin || String(pin).trim().length !== 6) {
        console.debug("Skipping checkout fetch — invalid pincode:", pin);
        return;
      }

      try {
        setApiLoading(true);
        const data = await fetchHamperSingleCheckout(pin, selectedCourierId);
        if (!mounted) return;

        // === STRICT: use only data.data.grand_total (or data.grand_total fallback) ===
        const grand =
          data?.data?.grand_total !== undefined
            ? data.data.grand_total
            : data?.grand_total !== undefined
            ? data.grand_total
            : null;

        if (typeof grand === "number") {
          // sample uses rupees (e.g., 1418.2) — convert rupees -> paisa
          const grandPaisa = Math.round(grand * 100);
          setApiGrandTotalPaisa(grandPaisa);
          console.debug(
            "✅ apiGrandTotalPaisa set from grand_total (rupees->paisa):",
            grandPaisa
          );
        } else {
          // do not attempt other fields — clear API total so fallback is used
          setApiGrandTotalPaisa(null);
          console.debug(
            "No data.data.grand_total present — using local fallback"
          );
        }
      } catch (e) {
        console.error("Error fetching hamper checkout in PopupForm:", e);
        setApiGrandTotalPaisa(null);
      } finally {
        if (mounted) setApiLoading(false);
      }
    };

    run();
    return () => {
      mounted = false;
    };
    // re-run when these change
  }, [isOpen, quantity, formData.pincode, selectedCourierId]);

  // Determine unit price in paisa:
  // Determine unit price in paisa:
  const unitPricePaisa =
    typeof unitPriceProp === "number"
      ? Math.round(unitPriceProp * 100)
      : categoryContent?.price || 0;

  // If parent provided a totalPricePaisa, prefer that for final total; otherwise compute from unitPricePaisa * quantity (with discount)
  const totalAmountPaisaFromProps =
    typeof totalPricePaisaProp === "number" ? totalPricePaisaProp : null;

  // FINAL total (paisa) — prefer prop, then API, fallback to computed
  const finalTotalPaisa =
    totalAmountPaisaFromProps != null
      ? totalAmountPaisaFromProps
      : apiGrandTotalPaisa != null
      ? apiGrandTotalPaisa
      : (() => {
          const baseRupees = (unitPricePaisa * quantity) / 100;
          const finalItemPriceRupees =
            quantity >= 25 ? baseRupees * 0.9 : baseRupees;
          return Math.round(finalItemPriceRupees * 100);
        })();
  // Read shipping info (if ShippingSummaryPage saved it) and compute shipping in paisa
  let chosenRateFromStore = 0;
  try {
    if (typeof window !== "undefined") {
      const shipStore =
        JSON.parse(localStorage.getItem("checkout-shipping-v2")) || {};
      const method = shipStore.method || Object.keys(shipStore.rates || {})[0];
      chosenRateFromStore =
        shipStore.rates && method ? Number(shipStore.rates[method] || 0) : 0;
    }
  } catch (e) {
    chosenRateFromStore = 0;
  }

  // shipping in paisa (chosenRateFromStore is rupees PER ITEM)
  const shippingPaisa = Math.round(
    (chosenRateFromStore || 0) * 100 * (quantity || 1)
  );

  // canonical final total INCLUDING shipping (paisa)
  const finalTotalWithShippingPaisa = (() => {
    // If caller passed a totalPricePaisaProp, assume it is the full total (includes shipping)
    if (totalAmountPaisaFromProps != null) {
      return totalAmountPaisaFromProps;
    }

    // If API returned a grand total, we used apiGrandTotalPaisa as finalTotalPaisa,
    // and that grand_total already includes shipping — don't add shipping again.
    if (apiGrandTotalPaisa != null) {
      return apiGrandTotalPaisa;
    }

    // Fallback: compute (item total) + shipping (per-item rate from store)
    return (finalTotalPaisa || 0) + shippingPaisa;
  })();

  // When parent gives quantityProp, use it; else local quantity state controls it.
  useEffect(() => {
    if (typeof quantityProp === "number") {
      setQuantity(quantityProp);
    } else {
      // try load from checkoutData as before
      const stored =
        typeof window !== "undefined" && localStorage.getItem("checkoutData");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setQuantity(parsed?.quantity || 1);
        } catch (e) {
          setQuantity(1);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quantityProp]);

  // expose selectedVariants from props into local variable for usage
  const selectedVariants = selectedVariantsProp || {};
  const variantIdsFromProps = variantIdsProp || {};

  const isPincodeValid = formData.pincode?.length === 6;

  useEffect(() => {
    if (paymentSuccess) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [paymentSuccess]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      setFormData((prev) => ({
        ...prev,
        name: "",
        phone: "",
        email: "",
        city: "",
        state: "",
        address: "",
        pincode: "",
        landmark: "",
        giftingFor: "",
        budget: "",
        quantity: "",
        prebookingType: "order",
        catalogue: defaultCatalogue ?? categoryContent?.title ?? "",
      }));
      setPaymentSuccess(false);
      setInsertedId(null);
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, category, defaultCatalogue, categoryContent?.title]);

  // inside PopupForm component (place near other useEffect blocks)

  // inside PopupForm component — replace or extend your existing STORAGE_KEY useEffect
  useEffect(() => {
    const STORAGE_KEY = "checkout-shipping-v2";

    const applyLastApiResponse = (raw) => {
      if (!raw) return;
      try {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;

        // --- existing grand_total handling (unchanged)
        const last = parsed?.lastApiResponse ?? parsed?.lastApiResponse ?? null;
        const grand =
          last?.grand_total ?? last?.grandtotal ?? last?.grandTotal ?? null;
        if (typeof grand === "number") {
          setApiGrandTotalPaisa(Math.round(grand * 100));
          console.debug("PopupForm: setApiGrandTotalPaisa from store:", grand);
        } else {
          setApiGrandTotalPaisa(null);
        }

        // --- NEW: pick up selected courier id (normalized)
        const storedCourierId =
          parsed?.selectedCourierId ??
          parsed?.selectedCourier?.courier_id ??
          parsed?.selectedCourier?.courier_id;
        if (storedCourierId !== undefined && storedCourierId !== null) {
          // normalize to Number when possible
          const num = Number(storedCourierId);
          setSelectedCourierId(Number.isNaN(num) ? storedCourierId : num);
          console.debug(
            "PopupForm: setSelectedCourierId from store:",
            storedCourierId
          );
        }
      } catch (err) {
        console.warn("PopupForm: applyLastApiResponse parse failed", err);
      }
    };

    // read once on mount / when popup opens
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) applyLastApiResponse(raw);
    } catch (e) {
      // ignore parse errors
    }

    // Listen for the custom event your ShippingSummaryPage fires
    const onCustom = (e) => {
      const payload = e?.detail;
      if (!payload) return;

      // If shipping widget sends lastApiResponse, handle grand_total as before
      if (payload.lastApiResponse) {
        const last = payload.lastApiResponse;
        const grand =
          last?.grand_total ?? last?.grandtotal ?? last?.grandTotal ?? null;
        if (typeof grand === "number") {
          setApiGrandTotalPaisa(Math.round(grand * 100));
        } else {
          setApiGrandTotalPaisa(null);
        }
      } else if (payload) {
        applyLastApiResponse(payload);
      }

      // NEW: if payload contains courier selection, update local selectedCourierId
      if (payload.selectedCourierId || payload.selectedCourier) {
        const sc =
          payload.selectedCourierId ??
          (payload.selectedCourier && payload.selectedCourier.courier_id) ??
          null;
        if (sc !== null) {
          const num = Number(sc);
          setSelectedCourierId(Number.isNaN(num) ? sc : num);
          console.debug("PopupForm: selectedCourierId updated from event:", sc);
        }
      }
    };
    window.addEventListener(`${STORAGE_KEY}:updated`, onCustom);

    // Also listen for cross-tab storage events
    const onStorage = (ev) => {
      if (ev.key === STORAGE_KEY) {
        applyLastApiResponse(ev.newValue);
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener(`${STORAGE_KEY}:updated`, onCustom);
      window.removeEventListener("storage", onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleRadioChange = (e) => {
    setSelectedMethod(e.target.value);
    setShowInfo(true);
  };

  const handleToggle = () => {
    if (selectedMethod === "razorpay") {
      setShowInfo((prev) => !prev);
    } else {
      setSelectedMethod("razorpay");
      setShowInfo(true);
    }
  };

  // Lazy load Razorpay
  const loadRazorpayScript = () =>
    new Promise((resolve, reject) => {
      if (document.getElementById("razorpay-script")) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.id = "razorpay-script";
      script.onload = () => resolve(true);
      script.onerror = () => reject(false);
      document.body.appendChild(script);
    });

  // replace your existing initiatePayment with this
  const initiatePayment = async (razorpayOrderId, amountPaisa) => {
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      toast.error("Failed to load payment gateway");
      throw new Error("Razorpay script load failed");
    }

    return new Promise((resolve, reject) => {
      // amountPaisa must be string
      const amountStr = String(amountPaisa || "");

      if (!razorpayOrderId) {
        return reject(new Error("Missing razorpay order id"));
      }

      const options = {
        key: "rzp_live_lclCyKLWqjYCIJ", // Your Razorpay key rzp_test_Gnu8neTnUU656M /rzp_live_lclCyKLWqjYCIJ
        amount: amountStr, // paisa
        currency: "INR",
        name: "Corporate Gifting",
        description: `Pre-booking for ${categoryContent?.name || "Product"}`,
        image:
          "https://marketplace.yuukke.com/themes/default/admin/assets/images/fav.ico",
        order_id: razorpayOrderId, // <<-- IMPORTANT: use server-created order id
        handler: (response) => resolve(response),
        modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
        prefill: {
          name: formData.name,
          email: formData.email,
          contact: formData.phone,
        },
        theme: { color: "#F37254" },
      };

      try {
        const rzp = new window.Razorpay(options);
        rzp.open();
      } catch (err) {
        reject(err);
      }
    });
  };

  // Update payment status
  // Improved updatePaymentStatus with better logging + fallback payloads
  // Sends { id, razorpay_payment_id, razorpay_signature } only.
  const updatePaymentStatus = async (
    prebookingId,
    razorpayPaymentId,
    razorpaySignature
  ) => {
    const debugPrefix = "[Payment Update]";
    try {
      let authToken = localStorage.getItem("authToken");

      // fetch auth token if missing
      if (!authToken) {
        const authResponse = await fetch(
          "https://marketplace.yuukke.com/api/v1/Auth/api_login",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: "admin",
              password: "Admin@123",
            }),
          }
        );
        const authData = await authResponse.json();
        if (authData?.status === "success" && authData.token) {
          authToken = authData.token;
          localStorage.setItem("authToken", authToken);
        } else {
          throw new Error("Authentication failed");
        }
      }

      // build minimal payload exactly as backend expects
      const payload = {
        id: prebookingId,
        razorpay_payment_id: String(razorpayPaymentId || ""),
        razorpay_signature: String(razorpaySignature || ""),
      };

      console.debug(debugPrefix, "Posting payment update:", payload);

      const resp = await fetch("/api/prebook_gifts_payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      // read body for debug (text first, try JSON parse later)
      const respText = await resp.text().catch(() => null);

      if (!resp.ok) {
        // if auth expired, remove token and retry once
        if (resp.status === 401) {
          localStorage.removeItem("authToken");
          console.debug(
            debugPrefix,
            "401 from server — refreshing auth and retrying"
          );
          return updatePaymentStatus(
            prebookingId,
            razorpayPaymentId,
            razorpaySignature
          );
        }

        const msg = `HTTP ${resp.status} ${resp.statusText} — ${
          respText || "no-body"
        }`;
        console.warn(debugPrefix, "Server rejected update:", msg);
        // attach server body to error for caller inspection
        const error = new Error(msg);
        error.serverBody = respText;
        throw error;
      }

      // success — try parse json
      let json = null;
      try {
        json = respText ? JSON.parse(respText) : null;
      } catch (e) {
        json = respText;
      }

      console.debug(debugPrefix, "Payment status updated:", json);
      return json;
    } catch (err) {
      console.error("[Payment Update Error]:", err);
      throw err;
    }
  };

  // Helper to build product_item string (with variant names when available)
  const buildProductItemString = (
    selectedContents = [],
    selectedVariantsLocal = {}
  ) => {
    if (!Array.isArray(selectedContents) || selectedContents.length === 0)
      return "";
    return selectedContents
      .map((c) => {
        // if selectedVariantsLocal has an entry for this item (keyed by item id or name), prefer variant name
        // We try to handle both shapes: selectedVariantsLocal maps productId -> variant object or id.
        // If variant object has name, append it.
        if (
          selectedVariantsLocal &&
          typeof selectedVariantsLocal === "object"
        ) {
          // try to find by numeric id/name - best-effort
          // fallback: if selectedVariantsLocal[c] exists and has name, use it.
          const v =
            selectedVariantsLocal[c] || selectedVariantsLocal[String(c)];
          if (v && typeof v === "object" && v.name) {
            return `${c} (${v.name})`;
          }
        }
        return `${c}`;
      })
      .join(", ");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // require courier selection
    if (!selectedCourierId) {
      setLoading(false);
      toast.error("Please choose a delivery option before proceeding.");
      return;
    }

    // small helper: open Razorpay without server order (legacy flow)
    const initiatePaymentLegacy = async (amountPaisa) => {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error("Failed to load payment gateway");
        throw new Error("Razorpay script load failed");
      }

      return new Promise((resolve, reject) => {
        const options = {
          key: "rzp_live_lclCyKLWqjYCIJ",
          amount: String(amountPaisa || ""),
          currency: "INR",
          name: "Corporate Gifting",
          description: `Pre-booking for ${categoryContent?.name || "Product"}`,
          image:
            "https://marketplace.yuukke.com/themes/default/admin/assets/images/fav.ico",
          handler: (response) => resolve(response),
          modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
          prefill: {
            name: formData.name,
            email: formData.email,
            contact: formData.phone,
          },
          theme: { color: "#F37254" },
        };

        try {
          const rzp = new window.Razorpay(options);
          rzp.open();
        } catch (err) {
          reject(err);
        }
      });
    };

    try {
      let authToken = localStorage.getItem("authToken");

      // 1. Get auth token if not available
      if (!authToken) {
        const authResponse = await fetch(
          "https://marketplace.yuukke.com/api/v1/Auth/api_login",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: "admin",
              password: "Admin@123",
            }),
          }
        );

        const authData = await authResponse.json();
        if (authData.status === "success") {
          authToken = authData.token;
          localStorage.setItem("authToken", authToken);
        } else {
          throw new Error("Authentication failed");
        }
      }

      // Validate if NO apiAddress
      if (!apiAddress) {
        if (
          !formData.name ||
          !formData.phone ||
          !formData.email ||
          !formData.city ||
          !formData.state ||
          !formData.pincode
        ) {
          toast.error("Please fill in all required fields.");
          setLoading(false);
          return;
        }
      }

      // Always fetch from checkoutData first, fallback to localStorage
      const storedCheckout =
        (typeof window !== "undefined" &&
          JSON.parse(localStorage.getItem("checkoutData"))) ||
        {};

      const emailToUse = useApiAddress
        ? localStorage.getItem("email") || ""
        : formData.email;

      // Determine final price in rupees for requestBody.price (match previous behaviour)
      const finalTotalRupees = (finalTotalPaisa || 0) / 100;

      // Build product_item string — try to use storedCheckout.selectedContents or categoryContent content fallback
      const selectedContents =
        storedCheckout.selectedContents ||
        (categoryContent?.content
          ? categoryContent.content
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean)
          : []);
      const product_item = buildProductItemString(
        selectedContents,
        selectedVariants || {}
      );

      let userToken = null;
      try {
        userToken =
          typeof window !== "undefined"
            ? localStorage.getItem("user_token")
            : null;
      } catch (e) {
        userToken = null;
      }

      // Build request body
      const requestBody = {
        user_token: String(userToken || ""),
        full_name: useApiAddress ? apiAddress.line1 : formData.name,
        phone_number: useApiAddress ? apiAddress.phone : formData.phone,
        email: emailToUse,
        city: useApiAddress ? apiAddress.city : formData.city,
        address: useApiAddress
          ? `${apiAddress.line1}, ${apiAddress.line2 || ""}`
          : formData.address,
        state: useApiAddress ? apiAddress.state : formData.state,
        pincode: useApiAddress ? apiAddress.postal_code : formData.pincode,
        landmark: useApiAddress ? apiAddress.landmark : formData.landmark,
        prebookingType: formData.prebookingType,
        catalogue: formData.catalogue,
        price: finalTotalRupees,
        quantity_required: quantity,
        product_item,
      };

      // 3. Call our API proxy
      const response = await fetch("/api/save_prebook_gift", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(requestBody),
      });

      // 4. Handle expired token → retry once
      if (response.status === 401) {
        localStorage.removeItem("authToken");
        return handleSubmit(e);
      }

      if (!response.ok) {
        // surface server error body for debugging
        const txt = await response.text().catch(() => "");
        throw new Error(`HTTP Error! Status: ${response.status} — ${txt}`);
      }

      const result = await response.json();

      if (result.status && result.id) {
        setInsertedId(result.id);

        // Prefer backend-provided Razorpay order (r_data.data)
        const rpOrderId = result?.r_data?.data?.id || null;
        const rpAmount = result?.r_data?.data?.amount || null; // already in paisa

        toast.loading("Redirecting to payment...");

        let paymentResponse = null;

        if (rpOrderId && rpAmount) {
          // server provided order -> use server order id
          paymentResponse = await initiatePayment(rpOrderId, rpAmount);
        } else {
          // fallback -> legacy amount-only checkout
          console.warn(
            "No razorpay order returned from server, falling back to legacy amount checkout."
          );
          paymentResponse = await initiatePaymentLegacy(
            finalTotalWithShippingPaisa
          );
        }

        // Razorpay handler returns: razorpay_payment_id, razorpay_order_id, razorpay_signature
        const paymentId = paymentResponse?.razorpay_payment_id ?? null;
        const signature = paymentResponse?.razorpay_signature ?? null;

        if (!paymentId) {
          throw new Error("Payment failed or was cancelled");
        }

        // Always pass id + payment id + signature (signature may be null for some legacy flows,
        // but backend likely requires it; if missing, server should validate and respond)
        await updatePaymentStatus(result.id, paymentId, signature);

        setPaymentSuccess(true);
        toast.success("Payment successful! Order confirmed.");
      } else {
        throw new Error("Failed to save order");
      }
    } catch (error) {
      console.error("[Form Error]:", error);
      toast.error(error.message || "Payment failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!inline && !isOpen) return null;

  // Display values for UI: unit price (rupees), total (rupees) — prefer props when provided
  const displayUnitPriceRupees =
    typeof unitPriceProp === "number"
      ? unitPriceProp
      : (categoryContent?.price || 0) / 100;
  const displayTotalRupees =
    apiGrandTotalPaisa != null
      ? apiGrandTotalPaisa / 100
      : (finalTotalWithShippingPaisa || 0) / 100;
  return (
    <>
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 4000,
          style: {
            background: "#363636",
            color: "#fff",
          },
          success: {
            duration: 4000,
            iconTheme: {
              primary: "#10B981",
              secondary: "#fff",
            },
          },
          error: {
            duration: 4000,
            iconTheme: {
              primary: "#EF4444",
              secondary: "#fff",
            },
          },
        }}
      />

      <div
        className={
          inline
            ? ""
            : "fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto"
        }
      >
        <div className={`overflow-y-auto ${inline ? "" : ""}`}>
          {!inline && (
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-10 text-gray-500 hover:text-gray-700 transition bg-white rounded-full p-1 shadow-sm"
            >
              <X className="h-5 w-5" />
            </button>
          )}

          <div className="p-0">
            {paymentSuccess ? (
              <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 py-8 bg-gray-50">
                <div className="bg-white shadow-xl rounded-2xl p-8 text-center max-w-md w-full animate-fadeIn">
                  <img
                    src="/Success.gif"
                    alt="Order Successful"
                    className="h-40 w-40 mx-auto"
                  />

                  <h3 className="text-2xl md:text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-green-500 to-teal-400 mb-4">
                    Order Successful!
                  </h3>

                  <p className="text-gray-700 mb-6">
                    Thank you for your order. We'll contact you within 24 hours
                    to confirm your order details.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <button
                      onClick={() => {
                        localStorage.clear();
                        router.push("/");
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="w-full sm:w-auto bg-red-600 text-white py-3 px-8 rounded-lg font-semibold hover:bg-red-700 transition"
                    >
                      Go Home
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {!inline && (
                  <div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2 text-center">
                      Order {product?.name || categoryContent?.name}
                    </h2>
                    <p className="text-gray-600 text-center mb-6">
                      Complete your order with a small deposit
                    </p>
                  </div>
                )}

                {!useApiAddress && (
                  <>
                    <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                      Delivery
                    </h2>
                  </>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {!isLoggedIn && (
                    <>
                      {!useApiAddress && (
                        <>
                          {/* Full Name */}
                          <div>
                            <label
                              htmlFor="name"
                              className="block text-sm font-medium text-gray-700 mb-1"
                            >
                              Full Name
                            </label>
                            <input
                              type="text"
                              id="name"
                              name="name"
                              value={formData.name}
                              onChange={handleChange}
                              onBlur={onNameBlur}
                              required
                              placeholder="Enter your full name"
                              className="input-field"
                            />
                          </div>

                          <div className="flex flex-col md:flex-row gap-4">
                            {/* Business Email */}
                            <div className="flex-1">
                              <label
                                htmlFor="email"
                                className="block text-sm font-medium text-gray-700 mb-1"
                              >
                                Email
                              </label>
                              <input
                                type="email"
                                id="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                required
                                placeholder="Enter your email"
                                className="input-field w-full"
                              />
                            </div>

                            {/* Phone Number */}
                            <div className="flex-1">
                              <label
                                htmlFor="phone"
                                className="block text-sm font-medium text-gray-700 mb-1"
                              >
                                Phone Number
                              </label>
                              <input
                                type="tel"
                                id="phone"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                maxLength={10}
                                required
                                placeholder="Enter your phone number"
                                className="input-field w-full"
                              />
                            </div>
                          </div>

                          {/* Address */}
                          <div>
                            <label
                              htmlFor="address"
                              className="block text-sm font-medium text-gray-700 mb-1"
                            >
                              Address
                            </label>
                            <input
                              type="text"
                              id="address"
                              name="address"
                              value={formData.address}
                              onChange={handleChange}
                              required
                              placeholder="Enter your full address"
                              className="input-field"
                            />
                          </div>

                          {/* City + Landmark */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label
                                htmlFor="city"
                                className="block text-sm font-medium text-gray-700 mb-1"
                              >
                                City
                              </label>
                              <input
                                type="text"
                                id="city"
                                name="city"
                                value={formData.city}
                                onChange={handleChange}
                                required
                                placeholder="Enter your city"
                                className="input-field"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="landmark"
                                className="block text-sm font-medium text-gray-700 mb-1"
                              >
                                Landmark
                              </label>
                              <input
                                type="text"
                                id="landmark"
                                name="landmark"
                                value={formData.landmark}
                                onChange={handleChange}
                                placeholder="Nearby landmark (optional)"
                                className="input-field"
                              />
                            </div>
                          </div>

                          {/* State & Pincode */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label
                                htmlFor="state"
                                className="block text-sm font-medium text-gray-700 mb-1"
                              >
                                State
                              </label>
                              <input
                                type="text"
                                id="state"
                                name="state"
                                value={formData.state}
                                onChange={handleChange}
                                required
                                placeholder="Enter your state"
                                className="input-field"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="pincode"
                                className="block text-sm font-medium text-gray-700 mb-1"
                              >
                                Pincode
                              </label>
                              <input
                                type="text"
                                id="pincode"
                                name="pincode"
                                value={formData.pincode}
                                onChange={(e) => {
                                  const value = e.target.value;
                                  if (/^\d{0,6}$/.test(value)) {
                                    handleChange(e);
                                  }
                                }}
                                inputMode="numeric"
                                pattern="\d{6}"
                                required
                                placeholder="Enter your pincode"
                                className="input-field"
                              />
                            </div>
                          </div>

                          <input
                            type="hidden"
                            name="catalogue"
                            value={formData.catalogue}
                          />
                          <input
                            type="hidden"
                            name="prebookingType"
                            value="order"
                          />

                          {/* Payment Section */}
                          <div className="">
                            <h1 className="text-xl font-[800] tracking-tight">
                              Payment
                            </h1>
                            <p className="text-gray-400 text-xs">
                              All transactions are secure and encrypted.
                            </p>

                            <div className="mt-4 border border-gray-300 rounded-lg p-4 bg-white">
                              <label
                                className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between "
                                onClick={handleToggle}
                              >
                                <div className="flex items-start gap-2 sm:items-center">
                                  <input
                                    type="radio"
                                    name="payment"
                                    value="razorpay"
                                    checked={selectedMethod === "razorpay"}
                                    onChange={handleRadioChange}
                                    className="accent-black w-4 h-4 mt-1 sm:mt-0 cursor-pointer"
                                  />
                                  <span className="text-sm font-medium">
                                    Razorpay Secure
                                    <br className="block sm:hidden" />
                                    <br className="hidden lg:block" />
                                    <span className="text-xs text-gray-600">
                                      (UPI, Cards, Wallets, NetBanking)
                                    </span>
                                  </span>
                                </div>

                                <div className="flex items-center flex-wrap gap-2 justify-end sm:justify-normal">
                                  <img
                                    src="/upi.svg"
                                    alt="UPI"
                                    className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
                                  />
                                  <img
                                    src="/visa.svg"
                                    alt="Visa"
                                    className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
                                  />
                                  <img
                                    src="/master.svg"
                                    alt="Master"
                                    className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
                                  />
                                  <img
                                    src="/rupay.svg"
                                    alt="Rupay"
                                    className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
                                  />
                                </div>
                              </label>

                              <AnimatePresence initial={false}>
                                <motion.div
                                  key={showInfo ? "visible" : "hidden"}
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{
                                    opacity: 1,
                                    height: "auto",
                                    marginBottom: showInfo ? 16 : 0,
                                  }}
                                  exit={{ opacity: 0, height: 0 }}
                                  transition={{ duration: 0.3 }}
                                  className="overflow-hidden"
                                >
                                  {showInfo && (
                                    <div className="border-t pt-4 mt-6 text-center bg-gray-50">
                                      <div className="flex justify-center mb-3">
                                        <Wallet2 className="w-10 h-10 sm:w-12 sm:h-12" />
                                      </div>
                                      <p className="text-sm text-gray-700 font-medium max-w-md mx-auto">
                                        After clicking “Pay now”, you'll be
                                        redirected to Razorpay Payment Gateway
                                        to securely complete your purchase using
                                        UPI, Cards, Wallets or NetBanking.
                                      </p>
                                    </div>
                                  )}
                                </motion.div>
                              </AnimatePresence>
                            </div>
                          </div>
                        </>
                      )}
                    </>
                  )}

                  <div className={isLoggedIn ? "sr-only" : ""}>
                    <ShippingSummaryPage
                      quantity={quantity}
                      totalPrice={finalTotalPaisa} // prefer parent's total price (paisa)
                      priceIsPaisa={true}
                      storageKey="checkout-shipping-v2"
                      compact={false}
                      // parent-driven pincode and courier wiring:
                      pincodeProp={formData.pincode}
                      courierIdProp={selectedCourierId}
                      onCourierChange={(id) => {
                        // normalize id to string/number as you need; using id as-is here
                        setSelectedCourierId(id);
                      }}
                    />
                  </div>
                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading || !selectedCourierId}
                    className="w-full bg-black text-white py-3 rounded-lg font-semibold text-md hover:opacity-90 transition-all duration-300 disabled:opacity-50"
                  >
                    {loading
                      ? "Processing..."
                      : selectedCourierId
                      ? `Pay & Order • ₹${displayTotalRupees.toFixed(2)}`
                      : "Select delivery option to continue"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default PopupForm;
