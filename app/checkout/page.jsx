"use client";
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import PopupForm from "../components/PopupForm2";
import { useSession } from "../context/SessionContext";
import { useAuth } from "../utills/AuthContext";
import toast from "react-hot-toast";
import {
  Pencil,
  PhoneCallIcon,
  Trash2,
  CheckCircle2,
  Gift,
  Package,
  Box,
  Gem,
  ChevronDown,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import ShippingSummaryPage from "./ShippingSummaryPage";
import { usePathname } from "next/navigation";

// Convert "data:<mime>;base64,<payload>" -> File
const dataUrlToFile = (dataUrl, filename = "logo.png") => {
  const parts = String(dataUrl).split(",");
  if (parts.length < 2) throw new Error("Invalid data URL");
  const header = parts[0];
  const base64 = parts[1];
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = (mimeMatch && mimeMatch[1]) || "application/octet-stream";

  const bin = atob(base64);
  const len = bin.length;
  const u8 = new Uint8Array(len);
  for (let i = 0; i < len; i++) u8[i] = bin.charCodeAt(i);

  return new File([u8], filename, { type: mime });
};

// Convert raw base64 (no data URL header) -> File
const base64ToFile = (b64, filename = "logo.png", mime = "image/png") => {
  const bin = atob(String(b64));
  const len = bin.length;
  const u8 = new Uint8Array(len);
  for (let i = 0; i < len; i++) u8[i] = bin.charCodeAt(i);
  return new File([u8], filename, { type: mime });
};

export default function CheckoutPage() {
  const pathname = usePathname();

  const [checkoutData, setCheckoutData] = useState(null);
  const [selectedContents, setSelectedContents] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const leftSectionRef = useRef(null);
  const router = useRouter();
  const [shippingRate, setShippingRate] = useState(null);

  // ----------------------------------------------------------------------
  // 🚀 MAIN FUNCTION: fetch hamper checkout details
  //    Using ONLY EXISTING user_token saved earlier.
  // ----------------------------------------------------------------------
  const fetchHamperSingleCheckout = async (deliveryPincode = 600001) => {
    try {
      const userToken = localStorage.getItem("user_token"); // MUST already exist

      if (!userToken) {
        console.error("❌ No user_token found in localStorage!");
        return null;
      }

      const authToken = localStorage.getItem("authToken");

      const resp = await fetch("/api/get_hamper_single_checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          user_token: String(userToken),
          delivery_pincode: Number(deliveryPincode), // default 600001
        }),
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

  useEffect(() => {
    if (pathname === "/checkout") {
      fetchHamperSingleCheckout();
    }
  }, [pathname]);
  // reuse the helper you already have in the file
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

  // state to hold API response mapping
  const [checkoutResp, setCheckoutResp] = useState(null);
  const [checkoutHamper, setCheckoutHamper] = useState(null); // single hamper object
  const [checkoutUnitPrice, setCheckoutUnitPrice] = useState(0); // rupees
  const [checkoutQuantity, setCheckoutQuantity] = useState(1); // qty from API
  const [checkoutTotalPaisa, setCheckoutTotalPaisa] = useState(0); // paisa for ShippingSummaryPage

  // call the existing fetchHamperSingleCheckout utility (uses user_token from localStorage)
  useEffect(() => {
    let mounted = true;
    const loadCheckout = async () => {
      const data = await fetchHamperSingleCheckout(); // default pincode 600001
      if (!mounted) return;
      if (!data || !data.data) {
        console.warn("No checkout data from API");
        return;
      }

      setCheckoutResp(data.data);

      // Use first hamper (UI uses one hamper)
      const hamper =
        Array.isArray(data.data.hampers) && data.data.hampers.length > 0
          ? data.data.hampers[0]
          : null;

      if (hamper) {
        setCheckoutHamper(hamper);

        const unit = Number(hamper.price) || 0;
        const qty = Number(hamper.qty) || 1;

        // Prefer using cart_total (items subtotal) from API
        const cartTotal = Number(data.data.cart_total ?? 0);
        // console.log("checkout qty from API:", qty, "cart_total:", cartTotal);

        setCheckoutUnitPrice(unit);
        setCheckoutQuantity(qty);
        setCheckoutTotalPaisa(Math.round(cartTotal * 100));
      } else {
        // fallback defaults
        setCheckoutUnitPrice(0);
        setCheckoutQuantity(1);
        setCheckoutTotalPaisa(0);
      }
    };

    loadCheckout();

    return () => {
      mounted = false;
    };
  }, []);

  const didBootstrap = useRef(false);
  const [userTokenReady, setUserTokenReady] = useState(
    typeof window !== "undefined" && !!localStorage.getItem("userToken")
  );

  // Shipping state
  const [userPincode, setUserPincode] = useState("600001"); // default for first hit
  const [selectedCourierId, setSelectedCourierId] = useState(null);

  // user must fetch rates at least once
  const [hasFetchedRates, setHasFetchedRates] = useState(false);

  // Track which hamper cards are expanded (default: collapsed)
  const [openCards, setOpenCards] = useState({});

  const toggleCard = (id) =>
    setOpenCards((prev) => ({ ...prev, [id]: !prev[id] }));

  // 🧠 Hydrate from localStorage once
  useEffect(() => {
    const savedRate = localStorage.getItem("shippingRate");
    if (savedRate) {
      setShippingRate(Number(savedRate));
    } else {
      setShippingRate(75); // fallback default
    }
  }, []);

  // ⚡ Sync to localStorage only after we have a real value
  useEffect(() => {
    if (shippingRate === null) return; // 🚫 Skip initial null

    localStorage.setItem("shippingRate", String(shippingRate));

    const shippingType =
      shippingRate === 75
        ? "Standard"
        : shippingRate === 220
        ? "Express"
        : "Unknown";

    localStorage.setItem("shippingType", shippingType);
  }, [shippingRate]);

  const [orderSuccess, setOrderSuccess] = useState(false);
  // scroll to top when success shows
  useEffect(() => {
    if (orderSuccess) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [orderSuccess]);
  const [orderMeta, setOrderMeta] = useState({
    saleId: null,
    razorOrderId: null,
    paymentId: null,
    amount: null, // in paise
  });

  // must be above any effects that depend on it
  const [ownHamperMode, setOwnHamperMode] = useState(false);
  const [ownHamperData, setOwnHamperData] = useState(null);

  // 🚀 Default state (null so it won't trigger unwanted sync yet)

  // Delivery form (replace `landmark` with `order_notes`)
  const [ownDelivery, setOwnDelivery] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    order_notes: "", // <- replaces landmark
  });
  const handleOwnDeliveryChange = (e) => {
    const { name, value } = e.target;
    setOwnDelivery((prev) => ({ ...prev, [name]: value }));
  };

  // Brand logo upload (keeps preview + makes Base64 for API)
  const [brandLogo, setBrandLogo] = useState(null); // File
  const [brandLogoPreview, setBrandLogoPreview] = useState(null); // object URL
  const [brandLogoBase64, setBrandLogoBase64] = useState(""); // raw base64 payload

  const handleBrandLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // cleanup previous preview URL if any
    if (brandLogoPreview) URL.revokeObjectURL(brandLogoPreview);

    setBrandLogo(file);
    const url = URL.createObjectURL(file);
    setBrandLogoPreview(url);

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result || "";
      // result is "data:image/png;base64,AAAA..." — you’re storing only the payload
      const base64 = String(result).includes(",")
        ? String(result).split(",")[1]
        : String(result);
      setBrandLogoBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  // placing state
  const [isPlacing, setIsPlacing] = useState(false);

  // Hamper summary
  const [hamperSummary, setHamperSummary] = useState(null);
  const [hamperLoading, setHamperLoading] = useState(false);

  // Auth helper (same pattern as your reference)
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

  // ✅ Fetch hamper summary only when own-hamper mode active

  // Generic API caller (adds pincode and optional courier id)
  const fetchHamperWithShipping = async ({ pincode, courierId = null }) => {
    try {
      setHamperLoading(true);

      const authToken = await ensureAuthToken();
      const userToken = localStorage.getItem("userToken");

      if (!userToken) {
        toast.error("User token missing");
        return null;
      }

      const body = {
        user_token: userToken,
        delivery_pincode: pincode, // <- mandatory now
        ...(courierId ? { selected_courier_id: String(courierId) } : {}),
      };

      const res = await fetch("/api/hamperdata", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      // console.log("Hmaper data :", data);

      if (res.ok && data?.status === "success") {
        setHamperSummary(data);
        // If API echoes the courier name only, try to map it back to an id
        const opts = data?.shipping_options || [];
        if (courierId) {
          setSelectedCourierId(courierId);
        } else if (data?.selected_courier) {
          const found = opts.find(
            (o) => o.courier_name === data.selected_courier
          );
          if (found?.courier_id) setSelectedCourierId(found.courier_id);
        }
        return data;
      } else {
        toast.error(data?.message || "Failed to load hamper data");
        return null;
      }
    } catch (err) {
      console.error("hamperdata fetch error", err);
      toast.error("Failed to load hamper data");
      return null;
    } finally {
      setHamperLoading(false);
    }
  };

  // First hit: default pincode 600001, no courier id
  // keep this so same-tab updates flip the flag too (when you set userToken in code, also call setUserTokenReady(true))
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "userToken" && e.newValue) setUserTokenReady(true);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // ✅ robust first-hit bootstrap
  useEffect(() => {
    if (!ownHamperMode) {
      // not in own-hamper flow
      return;
    }
    if (didBootstrap.current) {
      // already bootstrapped
      return;
    }
    const userToken = localStorage.getItem("userToken");
    if (!userToken || !userTokenReady) {
      console.warn("[hamperdata] userToken not ready; waiting...");
      return;
    }

    (async () => {
      const pin =
        userPincode && userPincode.length === 6 ? userPincode : "600001";
      try {
        didBootstrap.current = true; // optimistic lock
        setUserPincode(pin);
        // console.log("[hamperdata] bootstrap call with pin:", pin);
        await fetchHamperWithShipping({ pincode: pin }); // no courier id on first hit
      } catch (err) {
        console.error("[hamperdata] bootstrap failed, will allow retry:", err);
        didBootstrap.current = false; // allow a retry if needed
      }
    })();
  }, [ownHamperMode, userPincode, userTokenReady]);

  useEffect(() => {
    // Example: auto-enable own-hamper mode from LS or route
    const flag = localStorage.getItem("ownHamperCheckout");
    if (flag === "true") setOwnHamperMode(true);
  }, []);

  const handlePlaceOrder = async () => {
    // Basic validation
    const required = ["name", "email", "phone", "address", "city", "state"];
    const missing = required.filter(
      (k) => !String(ownDelivery[k] || "").trim()
    );
    if (missing.length) return toast.error("Please fill all required fields");

    // Email
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownDelivery.email);
    if (!emailOk) return toast.error("Enter a valid email");

    // Phone
    const phoneDigits = String(ownDelivery.phone).replace(/\D/g, "");
    if (phoneDigits.length !== 10)
      return toast.error("Phone must be 10 digits");

    // Pincode (from either form mirror or summary)
    const pinSource = ownDelivery.pincode || userPincode;
    const pinDigits = String(pinSource || "")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (pinDigits.length !== 6) return toast.error("Pincode must be 6 digits");

    // Require that the user fetched rates at least once
    if (!hasFetchedRates) {
      return toast.error("Please enter delivery pincode and tap Get Rates.");
    }

    // Courier must be selected and rate must be > 0
    const selectedOption = (hamperSummary?.shipping_options || []).find(
      (o) => Number(o.courier_id) === Number(selectedCourierId)
    );
    const selectedCourierName =
      hamperSummary?.selected_courier || selectedOption?.courier_name || "";
    const selectedCourierRate =
      hamperSummary?.selected_courier_rate ??
      selectedOption?.total_rate ??
      selectedOption?.freight_charge ??
      0;

    if (
      !selectedCourierId ||
      !selectedCourierName ||
      !Number(selectedCourierRate)
    ) {
      return toast.error("Please select a courier method to continue.");
    }

    try {
      setIsPlacing(true);

      let authToken;
      try {
        authToken = await ensureAuthToken();
      } catch {
        toast.error("Auth failed. Please re-login.");
        return;
      }

      const userToken = localStorage.getItem("userToken");
      if (!userToken) {
        toast.error("User token missing");
        return;
      }

      const shipping = Number(selectedCourierRate);

      // ---------- Build multipart/form-data payload ----------
      const formData = new FormData();
      formData.append("user_token", userToken);
      formData.append("customer_name", ownDelivery.name);
      formData.append("customer_email", ownDelivery.email);
      formData.append("customer_phone", String(phoneDigits));
      formData.append("shipping_address", ownDelivery.address);
      formData.append("order_notes", ownDelivery.order_notes || "");
      formData.append("shipping", String(shipping));
      formData.append("city", ownDelivery.city);
      formData.append("state", ownDelivery.state);
      formData.append("pincode", String(pinDigits));
      formData.append("selected_courier", String(selectedCourierName));
      formData.append("selected_courier_id", String(selectedCourierId));

      // ---------- PLACE THIS LOGO BLOCK RIGHT HERE ----------
      // Logo handling (prefer File from input; fallback to raw base64 -> File)
      try {
        if (brandLogo) {
          // Best path: you already have a File
          formData.append("logo", brandLogo, brandLogo.name || "logo.png");
        } else if (brandLogoBase64) {
          // Fallback: you stored raw base64 (no header), assume PNG
          const file = base64ToFile(brandLogoBase64, "logo.png", "image/png");
          formData.append("logo", file, file.name || "logo.png");
        }
      } catch (e) {
        console.error("Logo conversion/append failed:", e);
        // Non-fatal: continue without logo
      }

      // ---------- END LOGO BLOCK ----------

      const res = await fetch("/api/place_hamper_order", {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
          // Do NOT set Content-Type; browser sets multipart boundary automatically
        },
        body: formData,
      });

      const data = await res.json();

      if (res.ok && (data?.status === "success" || data?.success)) {
        toast.success(data?.message || "Order placed successfully");
        const razorOrder = data?.r_data?.data;
        if (razorOrder && (razorOrder.id || razorOrder.order_id)) {
          const saleId = data?.order_id;
          await handlePayment(razorOrder, saleId);
        } else {
          toast.error("Payment initialization failed (no order returned).");
        }
      } else {
        toast.error(data?.message || "Failed to place order");
      }
    } catch (err) {
      console.error("place_hamper_order error", err);
      toast.error("Failed to place order");
    } finally {
      setIsPlacing(false);
    }
  };

  // Razorpay handler (place near other top-level helpers)
  const handlePayment = async (paymentInfo, saleId) => {
    const loadRazorpay = () =>
      new Promise((resolve, reject) => {
        if (window.Razorpay) return resolve();
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject("❌ Razorpay SDK failed to load");
        document.body.appendChild(script);
      });

    try {
      await loadRazorpay();

      const options = {
        key: "rzp_live_lclCyKLWqjYCIJ", // use your provided key // rzp_test_Gnu8neTnUU656M // rzp_live_lclCyKLWqjYCIJ
        amount: paymentInfo.amount, // paise
        currency: paymentInfo.currency || "INR",
        name: "Yuukke Gifts",
        description: "Custom Hamper Order",
        order_id: paymentInfo.id, // razorpay order id from API
        prefill: {
          email: ownDelivery.email,
          contact: ownDelivery.phone,
        },

        // SUCCESS handler
        handler: async (response) => {
          // console.log("🎉 Razorpay success:", response);
          toast.success("Payment successful — verifying...");

          try {
            // optional: notify backend to verify & capture payment
            const authToken = await ensureAuthToken();
            const userToken = localStorage.getItem("userToken");
            if (!userToken) {
              toast.error("User token missing");
              return;
            }
            // inside handler: build verify payload using saleId passed from caller
            const verifyBody = {
              sale_id: saleId, // numeric id from place_hamper_order
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              razorpay_order_id: response.razorpay_order_id,
              user_token: userToken,
            };

            // debug
            // console.log("🧾 verifyBody:", verifyBody);

            const verifyRes = await fetch("/api/verifyHamperRazorpayPayment", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify(verifyBody),
            });

            const verifyData = await verifyRes.json();
            // console.log("verify response", verifyData);

            // On verify success -> clear session & redirect
            if (
              verifyRes.ok &&
              (verifyData?.status === "success" || verifyData?.verified)
            ) {
              setOrderMeta({
                saleId,
                razorOrderId: paymentInfo.id,
                paymentId: response.razorpay_payment_id,
                amount: paymentInfo.amount,
              });
              setOrderSuccess(true);
              // clear local session keys
              localStorage.removeItem("userToken");
              localStorage.removeItem("hamperId");
              localStorage.removeItem("checkoutSource");
              localStorage.removeItem("ownHamperCheckout");

              toast.success("Payment verified — order complete");
              // optional redirect
              // router.push("/order-success");
            } else {
              // Show success UI even if server verification isn't 'success' yet
              setOrderMeta({
                saleId,
                razorOrderId: paymentInfo.id,
                paymentId: response.razorpay_payment_id,
                amount: paymentInfo.amount,
              });
              setOrderSuccess(true);

              localStorage.removeItem("userToken");
              localStorage.removeItem("hamperId");
              localStorage.removeItem("checkoutSource");
              localStorage.removeItem("ownHamperCheckout");

              toast.success("Payment completed. Server verification pending.");
            }
          } catch (err) {
            console.error("verify payment error", err);
            // still clear and notify
            localStorage.removeItem("userToken");
            localStorage.removeItem("hamperId");
            localStorage.removeItem("checkoutSource");
            localStorage.removeItem("ownHamperCheckout");
            toast.success("Payment completed (client). Verification failed.");
          }
        },

        // modal: cancelled or closed
        modal: {
          ondismiss: async () => {
            console.warn("⚠️ Payment cancelled/closed by user.");
          },
        },

        theme: { color: "#000F4D" },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("💥 Razorpay init error:", err);
      toast.error("Razorpay SDK failed to load. Please refresh and try again.");
    }
  };

  const handleSuccessHome = () => {
    try {
      // Clear everything related to checkout/hamper
      const keys = [
        "userToken",
        "hamperId",
        "checkoutSource",
        "ownHamperCheckout",
        "checkoutData",
        "selectedContents",
        "shippingRate",
        "shippingType",
        "ownHamperSelections",
      ];
      keys.forEach((k) => localStorage.removeItem(k));
    } catch (e) {
      console.warn("localStorage cleanup warning", e);
    } finally {
      router.push("/");
    }
  };

  // place with other state
  const [showAllCouriers, setShowAllCouriers] = useState(false);

  // tiny bridge so we can reuse your existing handleCourierChange(event)
  const handleCourierRadioChange = (courierId) => {
    if (!courierId) return;
    handleCourierChange({ target: { value: courierId } });
  };

  const { getValidToken } = useAuth();
  const { companyId, isLoggedIn } = useSession();

  const [addresses, setAddresses] = useState([]);
  const [formData, setFormData] = useState({
    line1: "",
    line2: "",
    city: "",
    state: "",
    postal_code: "",
    country: "",
    landmark: "",
    phone: "",
  });
  const [selectedAddress, setSelectedAddress] = useState(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // ✅ Fetch Addresses
  const fetchAddresses = async () => {
    try {
      setLoading(true);
      const token = await getValidToken();

      const res = await fetch("/api/customer_address", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ company_id: companyId }),
      });

      const data = await res.json();
      if (res.ok && data.status) {
        setAddresses(data.data);
      } else {
        toast.error(data.message || "Failed to fetch addresses ❌");
      }
    } catch (error) {
      console.error("Addresses API Error ❌", error);
      toast.error("Something went wrong ❌");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (companyId) fetchAddresses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  // ✅ Input handler
  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  // ✅ Add Address
  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      const token = await getValidToken();
      const res = await fetch("/api/edit_address", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          company_id: companyId,
          ...formData,
          active: 1,
        }),
      });

      const data = await res.json();
      if (res.ok && data.status) {
        toast.success("Address added successfully ✅");
        setIsAddModalOpen(false);
        setFormData({
          line1: "",
          line2: "",
          city: "",
          state: "",
          postal_code: "",
          country: "",
          landmark: "",
          phone: "",
        });
        fetchAddresses();
      } else {
        toast.error(data.message || "Failed to add address ❌");
      }
    } catch (error) {
      console.error("Add Address API Error ❌", error);
      toast.error("Something went wrong ❌");
    }
  };

  // ✅ Update Address
  const handleUpdateAddress = async (e) => {
    e.preventDefault();
    try {
      const token = await getValidToken();
      const res = await fetch("/api/edit_address", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: selectedAddress.id,
          company_id: selectedAddress.company_id,
          ...formData,
          active: 1,
        }),
      });

      const data = await res.json();
      if (res.ok && data.status) {
        toast.success("Address updated successfully ✅");
        setIsEditModalOpen(false);
        fetchAddresses();
      } else {
        toast.error(data.message || "Failed to update address ❌");
      }
    } catch (error) {
      console.error("Update Address API Error ❌", error);
      toast.error("Something went wrong ❌");
    }
  };

  // ✅ Select Address
  const handleSelectAddress = (id) => {
    const address = addresses.find((addr) => addr.id === id);
    if (address) {
      setSelectedAddress(address);
    }
  };

  // ✅ Hydrate normal checkout data
  useEffect(() => {
    const stored = localStorage.getItem("checkoutData");
    if (stored) {
      const parsed = JSON.parse(stored);
      setCheckoutData(parsed);
      setQuantity(parsed.quantity || 1);
    }

    const storedContents = localStorage.getItem("selectedContents");
    if (storedContents) {
      setSelectedContents(JSON.parse(storedContents));
    }

    setLoading(false);
  }, []);

  // ✅ Detect own-hamper source (runs once, does not touch existing flow otherwise)
  useEffect(() => {
    const source = localStorage.getItem("checkoutSource");
    if (source === "own-hamper") {
      const raw = localStorage.getItem("ownHamperCheckout");
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          setOwnHamperData(parsed);
          setOwnHamperMode(true);
          // Keep right-panel math in sync with persisted data
          if (parsed.quantity) setQuantity(Number(parsed.quantity));
          if (parsed.shippingRate != null)
            setShippingRate(Number(parsed.shippingRate));
        } catch (e) {
          console.error("ownHamperCheckout parse error", e);
        }
      }
    }
  }, []);

  // Handle delete address
  const handleDeleteAddress = async (id) => {
    toast.custom((t) => (
      <div className="p-5 bg-white rounded-2xl shadow-xl border border-gray-200 w-80 text-center">
        <div className="w-12 h-12 mx-auto flex items-center justify-center bg-red-100 rounded-full mb-3">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-7 w-7 text-red-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </div>

        <h3 className="text-lg font-semibold text-gray-800 mb-1">
          Delete Address?
        </h3>
        <p className="text-sm text-gray-500 mb-4">
          This action cannot be undone.
        </p>

        <div className="flex justify-center gap-4">
          <button
            onClick={() => toast.dismiss(t.id)}
            className="px-5 py-2 text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
          >
            Cancel
          </button>

          <button
            onClick={async () => {
              try {
                const token = await getValidToken();
                const res = await fetch("/api/delete_address", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                  },
                  body: JSON.stringify({ id }),
                });

                const data = await res.json();
                if (res.ok && data.status) {
                  toast.success("Address deleted successfully", {
                    position: "top-right",
                  });
                  fetchAddresses();
                } else {
                  toast.error(data.message || "Failed to delete ❌");
                }
              } catch (error) {
                console.error("Delete Address API Error ❌", error);
                toast.error("Something went wrong ❌");
              } finally {
                toast.dismiss(t.id);
              }
            }}
            className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-md transition"
          >
            Delete
          </button>
        </div>
      </div>
    ));
  };

  // Scroll-lock logic
  useEffect(() => {
    const handleWheel = (e) => {
      const left = leftSectionRef.current;
      if (!left) return;

      const isScrollable =
        left.scrollHeight > left.clientHeight &&
        left.scrollTop + left.clientHeight < left.scrollHeight;

      if (isScrollable) {
        e.preventDefault();
        left.scrollTop += e.deltaY;
      }
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    return () => window.removeEventListener("wheel", handleWheel);
  }, []);

  const SummarySkeleton = () => (
    <div className="animate-pulse p-6 space-y-6">
      <div className="h-6 w-32 bg-gray-300 rounded"></div>

      <div className="flex flex-col items-center text-center space-y-4">
        <div className="w-40 h-40 bg-gray-200 rounded-xl"></div>
        <div className="h-4 w-28 bg-gray-300 rounded"></div>
        <div className="h-3 w-20 bg-gray-300 rounded"></div>
      </div>

      <div className="space-y-4 mt-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-4 w-full bg-gray-200 rounded"></div>
        ))}
      </div>

      <div className="my-6 border-t border-gray-200" />

      <div className="flex justify-between items-center">
        <div className="h-6 w-24 bg-gray-300 rounded"></div>
        <div className="h-8 w-20 bg-gray-300 rounded"></div>
      </div>
    </div>
  );

  // 🧾 Own-hamper early return — with skeletons
  if (ownHamperMode) {
    const { categoryContent } = ownHamperData || {};

    const qtyFromApi = hamperSummary?.total_items ?? 0;
    const totalFromApi = hamperSummary?.total_amount ?? 0;
    const apiItems = hamperSummary?.hampers?.[0]?.items ?? [];

    const isSummaryLoaded =
      hamperSummary &&
      hamperSummary.total_items != null &&
      hamperSummary.total_amount != null;

    const handleGetRates = async () => {
      const pin = (userPincode || "").replace(/\D/g, "").slice(0, 6);
      if (pin.length !== 6) {
        toast.error("Enter a valid 6-digit pincode");
        return;
      }
      const data = await fetchHamperWithShipping({ pincode: pin });
      const opts = data?.shipping_options || [];

      // user explicitly fetched — mark true
      setHasFetchedRates(true);

      if (opts.length) {
        const cheapest = [...opts].sort(
          (a, b) =>
            Number(a.total_rate ?? a.freight_charge ?? 0) -
            Number(b.total_rate ?? b.freight_charge ?? 0)
        )[0];
        if (cheapest?.courier_id) {
          setSelectedCourierId(cheapest.courier_id);
          await fetchHamperWithShipping({
            pincode: pin,
            courierId: cheapest.courier_id,
          });
        }
      }
    };

    // When user selects a courier, re-hit API with selected_courier_id
    const handleCourierChange = async (e) => {
      const id = Number(e.target.value || 0) || null;
      setSelectedCourierId(id);
      const pin = (userPincode || "").replace(/\D/g, "").slice(0, 6);
      if (pin.length !== 6) {
        toast.error("Enter a valid 6-digit pincode");
        return;
      }
      if (id) {
        await fetchHamperWithShipping({ pincode: pin, courierId: id });
      }
    };

    const productsOnly = apiItems.filter(
      (it) => String(it.product_type).toLowerCase() === "product"
    );
    const productCount = productsOnly.length;

    const hamperQty = hamperSummary?.hampers?.[0]?.hamper_qty || 0;

    return (
      <div className="min-h-screen bg-gray-50 flex justify-center font-gift">
        <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-2 gap-8 p-2 lg:p-12 relative">
          {/* ✅ RIGHT PANEL */}
          <div className="order-1 lg:order-2 mt-2 w-full max-w-md lg:sticky lg:top-8 h-fit self-start">
            <div className="overflow-hidden">
              <div className="p-6">
                <h2 className="text-2xl font-bold text-gray-900 tracking-tight mb-6 text-left">
                  Order Summary
                </h2>

                {/* ✅ Skeleton while data loads — still render Shipping below */}
                {!isSummaryLoaded && <SummarySkeleton />}

                {/* Items list (premium) — render one card per hamper */}
                {isSummaryLoaded &&
                  Array.isArray(hamperSummary?.hampers) &&
                  hamperSummary.hampers.length > 0 && (
                    <div className="space-y-6">
                      {hamperSummary.hampers.map((h, idx) => {
                        const apiItems = Array.isArray(h.items) ? h.items : [];
                        const productsOnly = apiItems.filter(
                          (it) =>
                            String(it.product_type).toLowerCase() === "product"
                        );
                        const productCount = productsOnly.length;
                        const hamperQty = Number(h.hamper_qty || 0);

                        const id = h.hamper_id || `hamper-${idx}`;
                        const isOpen = !!openCards[id];

                        return (
                          <div
                            key={id}
                            className="rounded-2xl border border-neutral-200 bg-white/80 backdrop-blur-sm shadow-[0_10px_30px_rgba(0,0,0,0.06)] overflow-hidden"
                          >
                            {/* Header */}
                            <div className="relative overflow-hidden rounded-t-2xl">
                              <div className="absolute inset-0 bg-[radial-gradient(1000px_300px_at_85%_-10%,#f3f4f6,transparent)]" />
                              <div className="relative px-5 py-4">
                                {/* Title + Toggle */}
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <Gem className="h-5 w-5 text-[#A00300]" />
                                    <h3 className="text-lg font-semibold text-gray-900">
                                      {`Customized Hamper ${idx + 1}`}
                                    </h3>
                                  </div>

                                  {/* Toggle button */}
                                  <button
                                    type="button"
                                    onClick={() => toggleCard(id)}
                                    aria-expanded={isOpen}
                                    aria-controls={`items-${id}`}
                                    className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
                                  >
                                    {isOpen ? "Hide items" : "Show items"}
                                    <ChevronDown
                                      className={`h-4 w-4 transition-transform ${
                                        isOpen ? "rotate-180" : ""
                                      }`}
                                    />
                                  </button>
                                </div>

                                {/* Right-aligned meta */}
                                <div className="mt-2 flex justify-end gap-3">
                                  <span className="rounded-full bg-amber-50 text-[#A00300] text-xs font-medium px-3 py-1">
                                    {productCount} product
                                    {productCount > 1 ? "s" : ""} / hamper
                                  </span>
                                  <span className="rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium px-3 py-1">
                                    Qty: {hamperQty}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Collapsible Items */}
                            <AnimatePresence initial={false}>
                              {isOpen && apiItems.length > 0 && (
                                <motion.div
                                  key={`motion-${id}`}
                                  id={`items-${id}`}
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{
                                    duration: 0.25,
                                    ease: "easeInOut",
                                  }}
                                  style={{ overflow: "hidden" }}
                                >
                                  <ul className="divide-y divide-neutral-200">
                                    {apiItems.map((it, itemIdx) => {
                                      const Icon =
                                        it.product_type === "box"
                                          ? Box
                                          : it.product_type === "product"
                                          ? Gift
                                          : Package;

                                      const lineSubtotal = Number(
                                        it?.subtotal ??
                                          Number(it?.price || 0) *
                                            Number(it?.quantity || 1)
                                      );

                                      return (
                                        <li
                                          key={`${id}-item-${itemIdx}`}
                                          className="px-5 py-3"
                                        >
                                          <div className="flex items-center gap-4">
                                            {/* Icon pill */}
                                            <div className="h-10 w-10 rounded-xl border border-neutral-200 bg-gradient-to-br from-neutral-50 to-white flex items-center justify-center shadow-sm">
                                              <Icon className="h-5 w-5 text-gray-800" />
                                            </div>

                                            {/* Name and meta */}
                                            <div className="flex-1 min-w-0">
                                              <p className="truncate text-sm font-semibold text-gray-900">
                                                {it.name || it.product_type}
                                              </p>
                                              <p className="text-xs text-gray-500">
                                                {it.product_type === "box"
                                                  ? "Gift Box"
                                                  : "Hamper Item"}
                                              </p>
                                            </div>

                                            {/* Qty + amount */}
                                            <div className="flex items-center gap-6">
                                              <span className="text-sm text-gray-600 whitespace-nowrap">
                                                × {Number(it.quantity || 1)}
                                              </span>
                                              <span className="tabular-nums text-sm font-semibold text-gray-900 whitespace-nowrap">
                                                ₹{lineSubtotal.toFixed(2)}
                                              </span>
                                            </div>
                                          </div>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  )}

                {/* Totals — only when we actually have summary */}
                {isSummaryLoaded && (
                  <>
                    <div className="my-6 border-t border-gray-200" />
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Items Total</span>
                        <span className="font-medium text-gray-900">
                          ₹{Number(totalFromApi || 0).toFixed(2)}
                        </span>
                      </div>

                      {/* Shipping line — only after user selected a courier AND non-zero rate */}
                      {selectedCourierId &&
                        hamperSummary?.selected_courier_rate != null &&
                        Number(hamperSummary.selected_courier_rate) > 0 && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">
                              Shipping (
                              {hamperSummary.selected_courier || "Courier"})
                            </span>
                            <span className="font-medium text-gray-900">
                              ₹
                              {Number(
                                hamperSummary.selected_courier_rate
                              ).toFixed(2)}
                            </span>
                          </div>
                        )}

                      <div className="flex justify-between text-base pt-1 border-t border-dashed">
                        <span className="font-semibold text-gray-900">
                          Grand Total
                        </span>
                        <span className="text-2xl font-bold text-[#a00300] tracking-tight">
                          ₹
                          {Number(
                            hamperSummary?.grand_total ?? totalFromApi
                          ).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* ✅ LEFT PANEL */}
          <div
            ref={leftSectionRef}
            className="order-2 lg:order-1 space-y-8 pr-0 lg:pr-8 md:max-h-screen overflow-y-auto scrollbar-hide"
          >
            {orderSuccess ? (
              /* ✅ No skeleton – show success instantly */
              <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <div className="h-1 w-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-emerald-600" />

                <div className="p-6 md:p-8">
                  <div className="flex items-center gap-3">
                    <div className="rounded-full bg-emerald-50 p-2 ring-1 ring-emerald-100">
                      <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900">
                      Payment Successful
                    </h3>
                  </div>

                  <p className="mt-2 text-sm text-gray-600">
                    Your custom hamper order has been placed. A confirmation has
                    been sent to{" "}
                    <span className="font-medium text-gray-900">
                      {ownDelivery.email}
                    </span>
                    .
                  </p>

                  {/* Order details */}
                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                      <p className="text-xs uppercase tracking-wide text-gray-500">
                        Order ID
                      </p>
                      <p className="mt-1 font-medium text-gray-900">
                        #{orderMeta.saleId}
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                      <p className="text-xs uppercase tracking-wide text-gray-500">
                        Razorpay Order
                      </p>
                      <p className="mt-1 font-mono text-sm text-gray-900 break-all">
                        {orderMeta.razorOrderId}
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                      <p className="text-xs uppercase tracking-wide text-gray-500">
                        Payment ID
                      </p>
                      <p className="mt-1 font-mono text-sm text-gray-900 break-all">
                        {orderMeta.paymentId}
                      </p>
                    </div>

                    <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                      <p className="text-xs uppercase tracking-wide text-gray-500">
                        Paid Amount
                      </p>
                      <p className="mt-1 text-gray-900 font-semibold">
                        ₹{((orderMeta.amount || 0) / 100).toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <div className="my-6 h-px w-full bg-gradient-to-r from-transparent via-gray-200 to-transparent" />

                  <ul className="space-y-2 text-sm text-gray-600">
                    <li>
                      • You’ll receive shipping updates on your email/phone.
                    </li>
                    <li>• Brand logo has been attached to this order.</li>
                  </ul>

                  <div className="mt-8 flex justify-end">
                    <button
                      onClick={handleSuccessHome}
                      className="inline-flex items-center justify-center rounded-xl bg-black px-5 py-2.5 text-white transition hover:bg-gray-900"
                      type="button"
                    >
                      Go to Home
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">
                  Delivery
                </h3>

                {/* Form */}
                <div className="space-y-4">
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
                      value={ownDelivery.name}
                      onChange={handleOwnDeliveryChange}
                      required
                      placeholder="Enter your full name"
                      className="input-field w-full"
                    />
                  </div>

                  {/* Email + Phone Number */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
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
                        value={ownDelivery.email}
                        onChange={handleOwnDeliveryChange}
                        required
                        placeholder="Enter your email"
                        className="input-field w-full"
                      />
                    </div>

                    <div>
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
                        value={ownDelivery.phone}
                        onChange={(e) => {
                          const v = e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 10);
                          handleOwnDeliveryChange({
                            target: { name: "phone", value: v },
                          });
                        }}
                        inputMode="numeric"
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
                      value={ownDelivery.address}
                      onChange={handleOwnDeliveryChange}
                      required
                      placeholder="Enter your full address"
                      className="input-field w-full"
                    />
                  </div>

                  {/* City + Order Notes */}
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
                        value={ownDelivery.city}
                        onChange={handleOwnDeliveryChange}
                        required
                        placeholder="Enter your city"
                        className="input-field w-full"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="order_notes"
                        className="block text-sm font-medium text-gray-700 mb-1"
                      >
                        Order Notes
                      </label>
                      <textarea
                        id="order_notes"
                        name="order_notes"
                        value={ownDelivery.order_notes}
                        onChange={handleOwnDeliveryChange}
                        placeholder="Any instructions (optional)"
                        className="input-field w-full"
                        rows={1}
                      />
                    </div>
                  </div>

                  {/* State + Pincode */}
                  {/* State (pincode comes from Order Summary) */}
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
                        value={ownDelivery.state}
                        onChange={handleOwnDeliveryChange}
                        required
                        placeholder="Enter your state"
                        className="input-field w-full"
                      />
                    </div>

                    {/* Read-only echo of the summary pincode (no input) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Pincode (from Order Summary)
                      </label>
                      <div className="w-full rounded-lg border border-gray-200 px-3 py-2 bg-gray-50 text-gray-700">
                        {userPincode || "—"}
                      </div>
                      {/* Hidden input so your submit payload still has pincode */}
                      <input
                        type="hidden"
                        name="pincode"
                        value={userPincode || ""}
                      />
                    </div>
                  </div>

                  {/* Brand Logo upload */}
                  <div>
                    <label
                      htmlFor="brandLogo"
                      className="block text-sm font-medium text-gray-700 mb-1"
                    >
                      Brand Logo
                    </label>
                    <input
                      id="brandLogo"
                      type="file"
                      accept="image/*"
                      onChange={handleBrandLogo}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2"
                    />
                    {brandLogoPreview && (
                      <div className="mt-3">
                        <p className="text-xs text-gray-500 mb-1">Preview:</p>
                        <img
                          src={brandLogoPreview}
                          alt="Logo preview"
                          className="h-16 w-auto rounded border border-gray-200"
                        />
                      </div>
                    )}
                  </div>

                  <div className="my-6 border-t border-gray-200" />

                  {/* SHIPPING — always visible so the first fetch can be triggered */}
                  {!orderSuccess && (
                    <div className="mt-8 bg-white rounded-xl border border-gray-200 p-5">
                      <h3 className="text-lg font-semibold text-gray-900 mb-3">
                        Shipping
                      </h3>

                      {/* Pincode input + button */}
                      <div className="flex items-end gap-3">
                        <div className="flex-1">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Delivery Pincode{" "}
                            <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="Enter 6-digit pincode"
                            value={userPincode}
                            onChange={(e) =>
                              setUserPincode(
                                e.target.value.replace(/\D/g, "").slice(0, 6)
                              )
                            }
                            className="w-full rounded-lg border border-gray-300 px-3 py-2"
                            required
                          />
                        </div>

                        <button
                          onClick={handleGetRates}
                          disabled={
                            hamperLoading || (userPincode || "").length !== 6
                          }
                          className={`px-4 py-2 rounded-lg font-semibold text-white ${
                            hamperLoading || (userPincode || "").length !== 6
                              ? "bg-gray-400 cursor-not-allowed"
                              : "bg-black hover:bg-gray-900"
                          }`}
                          type="button"
                          title="Fetch shipping options for this pincode"
                        >
                          {hamperLoading ? "Fetching..." : "Get Rates"}
                        </button>
                      </div>

                      {/* Courier radio group (only if we have options) */}
                      {Array.isArray(hamperSummary?.shipping_options) &&
                        hamperSummary.shipping_options.length > 0 && (
                          <div className="mt-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Courier Method
                            </label>

                            <div role="radiogroup" className="grid gap-2">
                              {hamperSummary.shipping_options.map((opt) => {
                                const id = `courier-${opt.courier_id}`;
                                const rate = Number(
                                  opt.total_rate ?? opt.freight_charge ?? 0
                                );
                                const isChecked =
                                  String(selectedCourierId || "") ===
                                  String(opt.courier_id);

                                return (
                                  <label
                                    key={opt.courier_id}
                                    htmlFor={id}
                                    className={`flex items-center justify-between rounded-lg border px-3 py-2 cursor-pointer transition
                ${
                  isChecked
                    ? "border-black bg-black/5"
                    : "border-gray-300 hover:border-gray-400"
                }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <input
                                        id={id}
                                        type="radio"
                                        name="courier"
                                        value={opt.courier_id}
                                        checked={isChecked}
                                        onChange={handleCourierChange}
                                        className="h-4 w-4 accent-black"
                                      />
                                      <div>
                                        <div className="text-sm font-medium text-gray-900">
                                          {opt.courier_name} •{" "}
                                          {opt.delivery_type}
                                        </div>
                                        <div className="text-xs text-gray-600">
                                          ETA {opt.estimated_delivery_days} day
                                          {String(
                                            opt.estimated_delivery_days
                                          ) === "1"
                                            ? ""
                                            : "s"}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="text-sm font-semibold text-gray-900">
                                      ₹{rate.toFixed(2)}
                                    </div>
                                  </label>
                                );
                              })}
                            </div>

                            {/* Selected courier details — show only after a real selection and non-zero rate */}
                            {selectedCourierId &&
                              hamperSummary?.selected_courier_rate != null &&
                              Number(hamperSummary.selected_courier_rate) >
                                0 && (
                                <div className="mt-3 text-sm text-gray-700">
                                  {hamperSummary?.selected_courier && (
                                    <div>
                                      Selected:{" "}
                                      <span className="font-medium">
                                        {hamperSummary.selected_courier}
                                      </span>
                                    </div>
                                  )}
                                  <div>
                                    Shipping:{" "}
                                    <span className="font-medium">
                                      ₹
                                      {Number(
                                        hamperSummary.selected_courier_rate
                                      ).toFixed(2)}
                                    </span>
                                  </div>
                                </div>
                              )}
                          </div>
                        )}
                    </div>
                  )}

                  {/* CTA */}
                  <div className="mt-6 border-t pt-4 flex items-center justify-end">
                    <button
                      onClick={handlePlaceOrder}
                      disabled={isPlacing || hamperLoading}
                      className={`w-full text-white py-3 rounded-lg font-semibold text-md hover:opacity-90 transition-all duration-300  ${
                        isPlacing || hamperLoading
                          ? "bg-gray-400 cursor-not-allowed"
                          : "bg-black hover:bg-gray-900"
                      }`}
                      type="button"
                    >
                      {isPlacing ? "Placing..." : "Pay Now"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="hidden lg:block absolute left-1/2 top-0 bottom-0 w-px bg-gray-200" />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[85vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-gray-200 border-t-[#a00300] rounded-full animate-spin"></div>
      </div>
    );
  }

  // ✅ Empty Checkout Fallback
  if (!checkoutData || !checkoutData.categoryContent) {
    return (
      <div className="min-h-[85vh] flex flex-col items-center justify-center bg-gray-50 px-6 text-center font-gift">
        <Image
          src="/empty-cart.png"
          alt="No hamper"
          width={220}
          height={220}
          className="mb-6 opacity-80"
        />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          No Hamper Selected
        </h2>
        <p className="text-gray-600 mb-6">
          Looks like you haven’t picked any hampers yet. Start building your
          perfect gift box 🎁
        </p>
        <Link
          href="/#featured-products"
          className="px-6 py-3 rounded-lg bg-[#A00300] text-white font-medium shadow-md hover:bg-[#800200] transition"
        >
          Browse Hampers
        </Link>
      </div>
    );
  }

  // ✅ Normal Checkout Flow (unchanged)
  const { product, category, categoryContent } = checkoutData;

  const unitPrice = categoryContent?.price
    ? categoryContent.price / 100
    : product?.price
    ? product.price / 100
    : 0;

  const totalPrice = (unitPrice * quantity).toFixed(2);

  // ✅ Fetch checkout data with clear variable names
  const checkoutInfo = JSON.parse(localStorage.getItem("checkoutData")) || {};
  const packageVariants = checkoutInfo?.selectedVariants || {};
  const packageContents = checkoutInfo?.selectedContents || [];

  // ✅ Special case for Signature Conscious hamper
  const isSignaturePackage =
    checkoutInfo?.categoryContent?.name === "Signature Consicious";
  const unitPricePaisa = categoryContent?.price || 0;
  const totalAmountPaisa = unitPricePaisa * quantity;

  return (
    <div className="min-h-screen bg-gray-50 flex justify-center font-gift">
      <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-2 gap-8 p-6 lg:p-12 relative">
        {/* Right Section (Order Summary) */}
        <div className="order-1 lg:order-2 mt-2 w-full max-w-md lg:sticky lg:top-8 h-fit self-start">
          <div className="overflow-hidden">
            <div className="p-6">
              <h2 className="text-2xl font-bold text-gray-900 tracking-tight mb-6 text-left">
                Order Summary
              </h2>

              <div className="flex flex-col items-center text-center">
                <Image
                  src={
                    checkoutHamper?.image
                      ? ensureImageUrl(checkoutHamper.image) // API image
                      : categoryContent?.image
                      ? categoryContent.image.startsWith("/")
                        ? categoryContent.image
                        : `https://marketplace.yuukke.com/assets/uploads/${categoryContent.image}`
                      : product?.image || "/product.png"
                  }
                  alt={
                    checkoutHamper?.name ||
                    categoryContent?.name ||
                    product?.name ||
                    "Product"
                  }
                  width={180}
                  height={180}
                  className="rounded-2xl border border-gray-200 shadow-lg mb-4 object-cover"
                />

                <p className="text-lg font-semibold text-gray-900">
                  {checkoutHamper?.name ||
                    categoryContent?.name ||
                    product?.name ||
                    "Product"}
                </p>

                <p className="text-sm text-gray-600 mt-1">
                  Quantity:{" "}
                  <span className="font-semibold">{checkoutQuantity}</span>
                </p>

                <p className="text-xs text-gray-400 mt-1">
                  Price per item: ₹{checkoutUnitPrice.toFixed(2)}
                </p>
              </div>

              {/* Package Contents */}
              {checkoutHamper?.items && checkoutHamper.items.length > 0 && (
                <div className="bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-100 shadow-inner p-5 mt-8">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 text-center">
                    This package consists of:
                  </h3>
                  <ul className="space-y-3">
                    {checkoutHamper.items.map((item, idx) => {
                      const hasVariant =
                        item.variant && item.variant.variant_name;

                      return (
                        <li
                          key={idx}
                          className="flex items-center space-x-3 text-gray-700 hover:text-[#a00300] transition-colors duration-300"
                        >
                          <span className="w-2.5 h-2.5 bg-[#a00300] rounded-full"></span>

                          <span className="text-sm leading-tight">
                            {item.name}

                            {/* If variant exists → append (Variant Name) */}
                            {hasVariant && (
                              <span className="text-gray-600 font-medium">
                                {" "}
                                ({item.variant.variant_name})
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="my-6 border-t border-gray-200" />

              {checkoutQuantity >= 26 && (
                <p className="text-sm text-green-600 font-medium mt-1">
                  10% bulk discount applied!
                </p>
              )}

              <ShippingSummaryPage
                quantity={checkoutQuantity}
                totalPrice={checkoutTotalPaisa} // paisa value
                priceIsPaisa={true}
                storageKey="checkout-shipping-v2"
                compact={true}
              />
            </div>
          </div>
        </div>

        <div
          ref={leftSectionRef}
          className="order-2 lg:order-1 space-y-8 pr-0 lg:pr-8 md:max-h-screen overflow-y-auto scrollbar-hide"
        >
          {/* 🚚 Customer Address (Only for logged-in users) */}
          {isLoggedIn ? (
            <>
              <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 mb-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Delivery Address
                  </h3>
                </div>

                {loading ? (
                  <p>Loading addresses…</p>
                ) : (
                  <>
                    {addresses && addresses.length > 0 ? (
                      // ✅ Sort addresses: selectedAddress first
                      [...addresses]
                        .sort((a, b) => {
                          if (selectedAddress?.id === a.id) return -1;
                          if (selectedAddress?.id === b.id) return 1;
                          return 0;
                        })
                        .map((address) => (
                          <div
                            key={address.id}
                            className={`border rounded-lg p-4 bg-gray-50 shadow-sm mb-3 flex justify-between items-start cursor-pointer transition ${
                              selectedAddress?.id === address.id
                                ? "border-green-500 bg-green-50"
                                : ""
                            }`}
                            onClick={() => handleSelectAddress(address.id)}
                          >
                            {/* Left: Radio + Address Info */}
                            <div className="flex items-start gap-3">
                              <input
                                type="radio"
                                name="selectedAddress"
                                checked={selectedAddress?.id === address.id}
                                onChange={() => handleSelectAddress(address.id)}
                                className="mt-1 w-4 h-4 text-green-600 border-gray-300 focus:ring-green-500 cursor-pointer"
                              />
                              <div>
                                <p className="font-semibold text-gray-900">
                                  Delivery to {address.line1}
                                </p>
                                <p className="text-sm text-gray-600">
                                  {address.line2}, {address.city} -{" "}
                                  {address.postal_code}
                                </p>
                                <p className="text-sm text-gray-600">
                                  {address.state}, {address.country}
                                  {address.landmark &&
                                    `, Landmark: ${address.landmark}`}
                                </p>
                                <p className="text-sm text-gray-600 flex items-center gap-1">
                                  <PhoneCallIcon className="w-4 h-4" />
                                  {address.phone}
                                </p>
                              </div>
                            </div>

                            {/* Right: Edit/Delete Buttons */}
                            <div className="flex gap-3">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedAddress(address);
                                  setFormData({
                                    line1: address.line1 || "",
                                    line2: address.line2 || "",
                                    city: address.city || "",
                                    state: address.state || "",
                                    postal_code: address.postal_code || "",
                                    country: address.country || "",
                                    landmark: address.landmark || "",
                                    phone: address.phone || "",
                                  });
                                  setIsEditModalOpen(true);
                                }}
                                className="text-blue-600 hover:text-blue-800"
                                aria-label="Edit address"
                              >
                                <Pencil className="w-5 h-5" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteAddress(address.id);
                                }}
                                className="text-red-600 hover:text-red-800"
                                aria-label="Delete address"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        ))
                    ) : (
                      <p className="text-gray-500 text-sm">
                        No addresses found.
                      </p>
                    )}

                    {/* Buttons Row */}
                    <div className="flex justify-end items-center gap-4 mt-2">
                      <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="text-sm font-medium underline text-green-600 hover:text-green-800 transition-colors"
                      >
                        + Add Address
                      </button>
                    </div>

                    <ShippingSummaryPage
                      quantity={quantity}
                      totalPrice={totalAmountPaisa}
                      priceIsPaisa={true}
                      storageKey="checkout-shipping-v2"
                      compact={false}
                      pincode={selectedAddress?.postal_code || ""}
                    />
                  </>
                )}
              </div>

              {/* ➕ Add Address Modal */}
              {isAddModalOpen && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
                  <div className="bg-white p-6 rounded-xl shadow-lg w-full max-w-lg">
                    <h2 className="text-lg font-semibold mb-4 text-gray-800">
                      Add New Address
                    </h2>
                    <form onSubmit={handleAddAddress} className="space-y-3">
                      {Object.keys(formData).map((field) => (
                        <input
                          key={field}
                          type="text"
                          name={field}
                          placeholder={field.replace("_", " ").toUpperCase()}
                          value={formData[field]}
                          onChange={handleChange}
                          className="w-full border p-2 rounded-lg"
                        />
                      ))}
                      <div className="flex justify-end space-x-3 mt-4">
                        <button
                          type="button"
                          onClick={() => setIsAddModalOpen(false)}
                          className="px-4 py-2 border rounded-lg text-gray-600 hover:bg-gray-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                        >
                          Add
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* ✏️ Edit Address Modal */}
              {isEditModalOpen && selectedAddress && (
                <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-[100]">
                  <div className="bg-white p-6 rounded-xl shadow-lg w-full max-w-lg">
                    <h2 className="text-lg font-semibold mb-4 text-gray-800">
                      Edit Address
                    </h2>
                    <form onSubmit={handleUpdateAddress} className="space-y-3">
                      {Object.keys(formData).map((field) => (
                        <input
                          key={field}
                          type="text"
                          name={field}
                          placeholder={field.replace("_", " ").toUpperCase()}
                          value={formData[field]}
                          onChange={handleChange}
                          className="w-full border p-2 rounded-lg"
                        />
                      ))}
                      <div className="flex justify-end space-x-3 mt-4">
                        <button
                          type="button"
                          onClick={() => setIsEditModalOpen(false)}
                          className="px-4 py-2 border rounded-lg text-gray-600 hover:bg-gray-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* ✅ Hidden PopupForm but with API-selected address */}
              <div>
                <PopupForm
                  inline={true}
                  product={product}
                  category={category}
                  categoryContent={categoryContent}
                  apiAddress={selectedAddress} // 👈 pass selected address
                  unitPrice={checkoutUnitPrice} // new: unit price in rupees (number)
                  quantity={checkoutQuantity} // new: selected quantity (number)
                  totalPricePaisa={checkoutTotalPaisa} // new: grand total in paisa (number)
                />
              </div>
            </>
          ) : (
            // 🟢 Guest users → Normal PopupForm
            <PopupForm
              inline={true}
              product={product}
              category={category}
              categoryContent={categoryContent}
              unitPrice={checkoutUnitPrice}
              quantity={checkoutQuantity}
              totalPricePaisa={checkoutTotalPaisa}
            />
          )}
        </div>

        <div className="hidden lg:block absolute left-1/2 top-0 bottom-0 w-px bg-gray-200" />
      </div>
    </div>
  );
}
