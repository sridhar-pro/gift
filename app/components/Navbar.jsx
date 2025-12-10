"use client";
import {
  BriefcaseBusiness,
  ChevronDown,
  Gift,
  Heart,
  Menu,
  PackagePlus,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { IoMdArrowRoundForward, IoMdArrowRoundBack } from "react-icons/io";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import SearchBar from "./SearchBar";
import { useRouter } from "next/navigation";
import { useSession } from "../context/SessionContext";
import { usePathname } from "next/navigation";
import LogoutButton from "./Logout";
import { useAuth } from "../utills/AuthContext";

const messages = [
  "🎁 Talk to us for gifting consultation — Call or WhatsApp +91 7305888112",
];

export default function Navbar({}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pathname = usePathname();

  const { getValidToken, isAuthReady } = useAuth();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const modalRef = useRef(null);

  const dropdownRef = useRef(null);
  const { isLoggedIn } = useSession();
  const [open, setOpen] = useState(false);
  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [isSearchExpanded, setIsSearchExpanded] = useState(false);

  const [productsOpen, setProductsOpen] = useState(false);
  const [productCategories, setProductCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isProductsOpen, setIsProductsOpen] = useState(false);
  const [isOdopOpen, setIsOdopOpen] = useState(false);

  const router = useRouter();

  useEffect(() => {
    if (!isAuthReady) return;

    const wait = (ms) => new Promise((res) => setTimeout(res, ms));

    const getTokenWithRetry = async (maxAttempts = 10, delay = 500) => {
      let attempt = 0;
      while (attempt < maxAttempts) {
        const token = await getValidToken();

        if (token && typeof token === "string" && token.length > 10) {
          return token;
        }

        if (attempt === 5) {
          localStorage.removeItem("authToken"); // force refresh if token exists but is trash
        }

        await wait(delay);
        attempt++;
      }

      throw new Error("❌ Auth token unavailable after multiple retries.");
    };

    const fetchWithAuth = async (url, retry = false) => {
      try {
        const token = await getTokenWithRetry();

        const res = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (res.status === 401 && !retry) {
          // console.warn("⚠️ Got 401. Clearing token and retrying once...");
          localStorage.removeItem("authToken");
          return await fetchWithAuth(url, true);
        }

        if (!res.ok) {
          const errText = await res.text();
          console.error(`❌ HTTP ${res.status}:`, errText);
          return null;
        }

        return await res.json();
      } catch (err) {
        console.error("🔥 fetchWithAuth failed:", err.message);
        return null;
      }
    };

    const fetchCategories = async () => {
      try {
        const data = await fetchWithAuth("/api/homeCategory");
        if (!data) return;

        const mapped = data.map((cat) => ({
          name: cat.name,
          image: `https://marketplace.yuukke.com/assets/uploads/thumbs/${cat.image}`,
          slug: cat.slug,
          subcategories: cat.subcategories || [],
        }));

        setProductCategories(mapped);
      } catch (error) {
        console.error("❌ Error processing categories:", error);
      }
    };

    fetchCategories();
  }, [getValidToken, isAuthReady]);

  // Marquee navigation handlers
  const handleNext = () => {
    setDirection(1);
    setIndex((prev) => (prev + 1) % messages.length);
  };

  const handlePrev = () => {
    setDirection(-1);
    setIndex((prev) => (prev - 1 + messages.length) % messages.length);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      handleNext();
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      {/* Top Marquee */}
      <div className="bg-black text-white text-xs md:text-sm lg:text-base h-10 flex items-center justify-center font-serif relative overflow-hidden font-gift">
        <button onClick={handlePrev} className="absolute left-5 md:left-48">
          <IoMdArrowRoundBack className="w-4 h-4 text-white opacity-90" />
        </button>

        <div className="relative w-full max-w-[300px] md:max-w-full flex justify-center items-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={index}
              initial={{ x: direction === 1 ? 100 : -100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: direction === 1 ? -100 : 100, opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute text-center px-4"
            >
              {messages[index]}
            </motion.div>
          </AnimatePresence>
        </div>

        <button onClick={handleNext} className="absolute right-5 md:right-48">
          <IoMdArrowRoundForward className="w-4 h-4 text-white opacity-90" />
        </button>
      </div>

      {/* Main Navbar */}
      <nav className="bg-[#f9f9f959] shadow-sm px-6 md:px-12  py-3 md:py-8 top-0 z-[100] font-gift">
        <div className="flex justify-between items-center w-full ">
          {/* Logo */}
          <Link href="https://shop.yuukke.com/" className="flex items-center">
            <div className="relative w-[150px] h-[50px] lg:w-[170px] lg:h-[45px]">
              <Image
                src="/logo.png"
                alt="MyGiftBox Logo"
                fill
                priority
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                className="object-contain"
              />
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center justify-center flex-1">
            <div className="flex items-center gap-12 text-base font-medium text-neutral-700 tracking-wide">
              {/* Personalized Gifts */}
              <Link
                href="https://shop.yuukke.com/products/festival-gifting"
                className="flex items-center gap-2 hover:text-[#A00300]  transition-all group"
              >
                <Gift
                  className="w-5 h-5 text-neutral-500 group-hover:text-[#A00300]  transition-colors"
                  strokeWidth={1.8}
                />
                <span>Personalized Gifting</span>
              </Link>

              {/* Divider dot */}
              {/* <div className="w-1 h-1 bg-neutral-400 rounded-full"></div> */}

              {/* Corporate Gifting */}
              <Link
                href="/#featured-products"
                className="flex items-center gap-2 hover:text-[#A00300]  transition-all group"
              >
                <BriefcaseBusiness
                  className="w-5 h-5 text-neutral-500 group-hover:text-[#A00300]  transition-colors"
                  strokeWidth={1.8}
                />
                <span>Corporate Gifting</span>
              </Link>

              <Link
                href="/own-hamper"
                className="flex items-center gap-2 hover:text-[#A00300]  transition-all group"
              >
                <PackagePlus
                  className="w-5 h-5 text-neutral-500 group-hover:text-[#A00300]  transition-colors"
                  strokeWidth={1.8}
                />
                <span>Customize Your Own Hamper</span>
              </Link>
            </div>
          </div>

          {/* Right Side Icons */}
          <div className="hidden md:flex items-center space-x-6 flex-shrink-0">
            <SearchBar />
            <div className="relative" ref={dropdownRef}>
              {!isLoggedIn ? (
                <Link
                  href={
                    pathname && pathname !== "/login"
                      ? `/login?from=${encodeURIComponent(pathname)}`
                      : "/login"
                  }
                  aria-label="Profile"
                  className="rounded-full transition flex items-center justify-center w-full h-full"
                >
                  <User className="w-5 h-5 text-black cursor-pointer" />
                </Link>
              ) : (
                <div className="relative flex items-center gap-2">
                  {/* Regular Profile Icon */}
                  <div className="relative">
                    <button
                      onClick={() => setOpen((prev) => !prev)}
                      className="w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center shadow-md hover:bg-gray-300 transition"
                    >
                      <User className="w-5 h-5 text-gray-600" />
                    </button>

                    {open && (
                      <div className="absolute right-0 mt-2 w-36 bg-white border rounded-lg shadow-lg z-50">
                        <div className="px-0 py-2 hover:bg-gray-100 transition">
                          <LogoutButton />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Dashboard Icon for group_id 4 */}
                  {Number(localStorage.getItem("group_id")) === 4 && (
                    <button
                      onClick={() => {
                        const token = localStorage.getItem("access_token");
                        if (token) {
                          window.location.href = `https://marketplace.yuukke.com/Oauth/tLogin/${token}`;
                        } else {
                          alert("Access token missing. Please login again.");
                        }
                      }}
                      aria-label="Dashboard"
                      className="w-9 h-9 rounded-full bg-green-500 flex items-center justify-center shadow-md hover:bg-green-600 transition"
                    >
                      <LayoutDashboard className="w-5 h-5 text-white" />
                    </button>
                  )}
                </div>
              )}
            </div>
            {/* <Link
              href="/login"
              aria-label="Favorites"
              className="flex items-center justify-center"
            >
              <Heart className="w-5 h-5 text-black cursor-pointer" />
            </Link> */}
            {/* <button
              onClick={() => router.push("/checkout")}
              aria-label="Cart"
              className="relative flex items-center justify-center hover:scale-105 transition-transform"
            >
              <ShoppingCart className="w-5 h-5 text-black" />
            </button> */}
          </div>

          {/* Mobile Hamburger Button */}
          <div className="md:hidden flex items-center gap-3">
            {/* Search on Mobile */}
            {/* <SearchBar /> */}

            {/* Mobile Cart */}
            {/* <button
              onClick={() => router.push("/checkout")}
              aria-label="Cart"
              className="relative flex items-center justify-center hover:scale-105 transition-transform"
            >
              <ShoppingCart className="w-5 h-5 text-black" />
            </button> */}

            <div className="flex items-center">
              {!isLoggedIn ? (
                // 👤 User icon when not logged in → redirect to login
                <Link
                  href="/login"
                  aria-label="Login"
                  className="flex items-center justify-center w-9 h-9 rounded-full  bg-white hover:bg-gray-300 transition"
                >
                  <User className="w-5 h-5 text-gray-900" />
                </Link>
              ) : (
                // 🚪 Logout button when logged in
                <LogoutButton />
              )}
            </div>

            {/* Mobile Menu Toggler */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
              className="flex items-center justify-center"
            >
              {mobileMenuOpen ? (
                <X className="w-7 h-7 text-gray-900" />
              ) : (
                <Menu className="w-7 h-7 text-gray-900" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 px-4 space-y-3 text-lg text-gray-700 font-gift">
            {/* Products */}
            {/* <button
              onClick={() => setIsProductsOpen(!isProductsOpen)}
              className="w-full text-left font-medium hover:text-black transition"
            >
              Products {isProductsOpen ? "▲" : "▼"}
            </button>
            {isProductsOpen && (
              <div className="ml-4 mt-2 space-y-1 text-gray-600">
                {productCategories.map((category) => (
                  <a
                    key={category.id}
                    href={`https://shop.yuukke.com/products/category/${category.slug}`}
                    className="block px-4 py-2 hover:bg-gray-100 text-gray-800 text-sm rounded"
                  >
                    {category.name}
                  </a>
                ))}
              </div>
            )}

            <div className="block py-1">
              <button
                onClick={() => setIsOdopOpen(!isOdopOpen)}
                className="w-full text-left hover:text-black transition"
              >
                ODOP
                {isOdopOpen ? "▲" : "▼"}
              </button>
              {isOdopOpen && (
                <div className="ml-4 mt-2 space-y-1 text-gray-600">
                  <Link
                    href="https://shop.yuukke.com/odop-registration"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-4 py-2.5 hover:bg-gray-50 text-gray-800 text-md rounded-lg transition-all duration-200 flex items-center gap-2 mt-1"
                  >
                    ODOP Registration
                  </Link>
                  <a
                    href="https://marketplace.yuukke.com/odop/uttar-pradesh"
                    className="block px-4 py-2 hover:bg-gray-100 text-gray-800 text-md rounded"
                  >
                    Uttar Pradesh
                  </a>
                </div>
              )}
            </div> */}

            {/* Offers & Gifts */}
            {/* <a
              href="https://shop.yuukke.com/products/offers"
              className="block py-1 hover:text-black transition"
            >
              Offers
            </a> */}
            <Link
              href="https://shop.yuukke.com/products/festival-gifting"
              className="flex items-center gap-2 hover:text-black transition-all group"
            >
              <Gift
                className="w-5 h-5 text-neutral-500 group-hover:text-black transition-colors"
                strokeWidth={1.8}
              />
              <span>Personalized Gifting</span>
            </Link>

            {/* Corporate Gifting */}
            <Link
              href="/#featured-products"
              className="flex items-center gap-2 hover:text-black transition-all group"
            >
              <BriefcaseBusiness
                className="w-5 h-5 text-neutral-500 group-hover:text-black transition-colors"
                strokeWidth={1.8}
              />
              <span>Corporate Gifting</span>
            </Link>

            <Link
              href="/own-hamper"
              className="flex items-center gap-2 hover:text-[#A00300]  transition-all group"
            >
              <PackagePlus
                className="w-5 h-5 text-neutral-500 group-hover:text-[#A00300]  transition-colors"
                strokeWidth={1.8}
              />
              <span>Customize Your Own Hamper</span>
            </Link>
          </div>
        )}
      </nav>
    </>
  );
}
