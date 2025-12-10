"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";

// 👉 util to make clean slugs
const slugify = (text) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // spaces → dashes
    .replace(/[^\w\-]+/g, "") // remove special chars
    .replace(/\-\-+/g, "-"); // collapse multiple dashes

export default function RelatedCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const router = useRouter();
  const currentCategorySlug =
    typeof window !== "undefined"
      ? localStorage.getItem("selectedCategorySlug")
      : null;

  useEffect(() => {
    const fetchCategories = async () => {
      // console.group(
      //   "%c🚀 Related Categories Fetch Started",
      //   "color:#6A5ACD;font-weight:bold;"
      // );

      try {
        setLoading(true);
        // console.info("⏳ Fetch initiated…");

        // ---------------------------
        // TOKEN FETCH
        // ---------------------------
        let authToken = localStorage.getItem("authToken");
        // console.log("🔐 Existing authToken:", authToken || "❌ No token found");

        if (!authToken) {
          console.warn("⚠️ No token found → Requesting new token…");

          const authResponse = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: "admin", password: "Admin@123" }),
          });

          // console.log("📥 Token response status:", authResponse.status);

          const authData = await authResponse.json();
          // console.log("📦 Token response data:", authData);

          if (authData.status === "success") {
            authToken = authData.token;
            localStorage.setItem("authToken", authToken);
            console.info("✅ New authToken saved");
          } else {
            throw new Error("Authentication failed");
          }
        } else {
          // console.info("🔑 Token already available. Proceeding with fetch…");
        }

        // ---------------------------
        // MAIN API CALL
        // ---------------------------
        // console.log("🌐 Sending request to /api/gethampers with token…");

        const response = await fetch(`/api/gethampers`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${authToken}`,
          },
        });

        // console.log("📡 API Status:", response.status);

        if (!response.ok) {
          if (response.status === 401) {
            console.error("🛑 401 Unauthorized → Token expired. Retrying…");
            localStorage.removeItem("authToken");
            return fetchCategories();
          }
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json();
        // console.log("📦 Raw Hampers Response:", data);

        // ---------------------------
        // FILTER OUT CURRENT CATEGORY
        // ---------------------------
        // console.log("🔍 Current Category Slug:", currentCategorySlug);

        const filtered = (Array.isArray(data?.data) ? data.data : []).filter(
          (cat) => slugify(cat.name) !== currentCategorySlug
        );

        // console.log("✨ After Filtering:", filtered);

        // ---------------------------
        // REORDER LOGIC
        // ---------------------------
        const reordered = [...filtered];
        if (reordered.length > 1) {
          const last = reordered.pop();
          reordered.splice(1, 0, last);
        }

        // console.log("🔄 After Reordering:", reordered);

        setCategories(reordered);
        // console.info("🎉 Categories updated successfully!");
      } catch (err) {
        console.error("💥 Error fetching related categories:", err);
        setError(err.message || "Something went wrong");
      } finally {
        setLoading(false);
        console.groupEnd();
        // console.log(
        //   "%c🏁 Fetch operation completed\n",
        //   "color:green;font-weight:bold;"
        // );
      }
    };

    fetchCategories();
  }, [currentCategorySlug]);

  const handleCategoryClick = (cat) => {
    const slug = slugify(cat.name); // 🟩 proper slug

    // 🟩 STRICTLY SAVE SLUG — no more ID murder
    localStorage.setItem("selectedCategorySlug", slug);

    router.push(`/product-list/${slug}`);
  };

  const scrollRef = (direction) => {
    const container = document.getElementById("related-category-slider");
    if (container) {
      container.scrollBy({
        left: direction === "left" ? -300 : 300,
        behavior: "smooth",
      });
    }
  };

  if (loading)
    return (
      <div className="w-8 h-8 border-4 border-[#b3b1b1] border-t-transparent rounded-full animate-spin"></div>
    );
  if (error) return <p className="text-red-500">{error}</p>;
  if (categories.length === 0) return null;

  return (
    <div className="relative px-4 md:px-8 py-6">
      {/* Navigation buttons */}
      {categories.length > 1 && (
        <>
          <button
            onClick={() => scrollRef("left")}
            className="absolute -left-2 top-1/2 -translate-y-1/2 z-10 p-2 rounded-full bg-white shadow-lg hover:bg-gray-50 transition "
          >
            <ChevronLeft className="h-5 w-5 text-gray-700" />
          </button>
          <button
            onClick={() => scrollRef("right")}
            className="absolute -right-2 top-1/2 -translate-y-1/2 z-10 p-2 rounded-full bg-white shadow-lg hover:bg-gray-50 transition "
          >
            <ChevronRight className="h-5 w-5 text-gray-700" />
          </button>
        </>
      )}

      {/* Slider */}
      <div
        id="related-category-slider"
        className="flex overflow-x-auto gap-6 scroll-smooth scrollbar-hide pb-4"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {categories.map((cat) => (
          <motion.div
            key={cat.id}
            whileHover={{ y: -5 }}
            transition={{ duration: 0.2 }}
            className="flex-shrink-0 w-48 sm:w-52 md:w-48 lg:w-52 bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 border border-gray-100 cursor-pointer"
            onClick={() => handleCategoryClick(cat)}
          >
            <div className="flex flex-col h-full">
              <div className="relative w-full aspect-square bg-gradient-to-br from-gray-50 to-gray-100 overflow-hidden">
                <Image
                  src={
                    cat.image
                      ? `https://marketplace.yuukke.com/assets/uploads/${cat.image}`
                      : "/gray.jpeg"
                  }
                  alt={cat.name}
                  width={240}
                  height={240}
                  className="object-contain w-full h-full transition-transform duration-500 hover:scale-105"
                />
              </div>
              <div className="p-5 flex flex-col flex-grow">
                <h3 className="text-lg font-bold text-gray-900 line-clamp-1 mb-2">
                  {cat.name}
                </h3>
                <p className="text-sm text-gray-600 line-clamp-2 flex-grow">
                  {cat.desc ||
                    "Discover our exclusive collection of festive hampers."}
                </p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
