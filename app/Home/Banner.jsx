"use client";

import { Star, FileText, PackageSearch } from "lucide-react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import BulkBookingBadge from "../components/BulkBookingBadge";

// Lazy load PopupForm with no SSR (client-side only)
const PopupForm = dynamic(() => import("../components/PopupForm"), {
  ssr: false,
});

// ------------------------------
// ❄️ Snowfall Utility
// ------------------------------
const SNOW_COUNT = 55;

function generateFlakes() {
  return Array.from({ length: SNOW_COUNT }).map((_, i) => {
    const size = 8 + Math.random() * 12; // bigger = more visible
    const left = Math.random() * 100;
    const duration = 7 + Math.random() * 9;
    const delay = Math.random() * 8;
    const drift = -12 + Math.random() * 24;
    const opacity = 0.6 + Math.random() * 0.35; // more visible

    return { id: i, size, left, duration, delay, drift, opacity };
  });
}

function Snowfall() {
  const [flakes, setFlakes] = useState([]);

  useEffect(() => {
    setFlakes(generateFlakes());
  }, []);

  if (!flakes.length) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-0">
      {flakes.map((flake) => (
        <motion.div
          key={flake.id}
          initial={{ y: "-10vh", x: `${flake.left}vw`, opacity: 0 }}
          animate={{
            y: "110vh",
            x: [`${flake.left}vw`, `${flake.left + flake.drift}vw`],
            opacity: [0, flake.opacity, flake.opacity, 0],
          }}
          transition={{
            duration: flake.duration,
            delay: flake.delay,
            repeat: Infinity,
            repeatType: "loop",
            ease: "linear",
          }}
          className="absolute"
          style={{
            left: `${flake.left}vw`,
            width: flake.size,
            height: flake.size,
          }}
        >
          {/* stack glow + flake */}
          <div className="relative w-full h-full">
            <img
              src="/snow-drop.svg"
              alt=""
              draggable="false"
              className="absolute inset-0 w-full h-full"
            />
            <img
              src="/snowflake.svg"
              alt=""
              draggable="false"
              className="absolute inset-0 w-full h-full"
            />
          </div>
        </motion.div>
      ))}
    </div>
  );
}

// ------------------------------
// MAIN COMPONENT
// ------------------------------
export default function CorporateGiftingBanner() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [formMode, setFormMode] = useState("quotation");

  return (
    <section className="relative overflow-hidden font-gift">
      {/* 🌄 Background Image */}
      <div className="absolute inset-0 -z-20">
        <Image
          src="/test1.png"
          alt="Hero Gifting"
          fill
          className="object-fill"
          priority
        />
      </div>

      {/* ❄️ Snowfall Layer (behind content, above background) */}
      <Snowfall />

      {/* Main Content */}
      <div className="relative z-10 mx-auto max-w-7xl px-6 py-8 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          {/* Top pill badge */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="hidden sm:inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md px-6 py-3 text-sm font-medium text-white mb-6 border border-white/20 shadow-sm"
          >
            <Star className="h-6 w-6 fill-[hsl(51,100%,67%)] text-transparent" />
            Yuukke Marketplace
          </motion.div>

          {/* Heading – upgraded Pixflow-ish */}
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="mb-10 leading-[0.95]"
          >
            {/* FIRST LINE — solid, slightly smaller */}
            <h1
              className="
                text-4xl sm:text-5xl lg:text-6xl
                font-extrabold
                uppercase
                text-white
                tracking-[0.12em]
                drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]
              "
            >
              FESTIVE CORPORATE
            </h1>

            {/* SECOND LINE — big, outlined */}
            <h2
              className="
                text-5xl sm:text-6xl lg:text-8xl
                font-extrabold
                uppercase
                mt-3
                text-transparent
              "
              style={{
                WebkitTextStroke: "5px white",
                textShadow: "0 0 30px rgba(0,0,0,0.9)",
              }}
            >
              GIFTING
            </h2>

            {/* THIRD LINE — accent gold text */}
            <p className="mt-4 text-lg sm:text-xl font-semibold text-[hsl(51,100%,80%)] tracking-[0.28em]">
              REIMAGINED
            </p>
          </motion.div>

          {/* Description */}
          <p className="mx-auto mt-2 md:mt-4 max-w-3xl text-xl md:text-2xl leading-relaxed text-white">
            Create meaningful connections with gifts that are thoughtful,
            sustainable, and unforgettable – leaving a lasting impact on{" "}
            <br className="hidden lg:block" /> your business relationships.
          </p>
        </div>

        <div className="flex justify-center items-center mt-10 flex-col gap-4">
          {/* Top badge */}
          <div className="inline-flex items-center gap-2 rounded-full bg-[hsl(51,100%,67%)] px-8 py-4 text-sm font-medium text-[hsl(30,10%,20%)] border border-white/20 shadow-sm">
            <span className="text-2xl font-bold">10% OFF</span>
            On Bulk Booking
          </div>

          {/* Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 mt-4">
            <PopupForm
              isOpen={isOpen}
              onClose={() => setIsOpen(false)}
              mode={formMode}
            />

            {/* Get a Quote Button */}
            <button
              onClick={() => {
                setFormMode("quotation");
                setIsOpen(true);
              }}
              className="flex items-center justify-center px-8 py-4 rounded-md text-black text-md font-semibold bg-white hover:bg-[linear-gradient(105deg,hsl(51,100%,67%),hsl(40,70%,45%),#333333)] hover:text-white transition-all duration-300 w-full sm:w-auto group shadow-md hover:shadow-lg"
            >
              Get a Quote
              <FileText className="h-4 w-4 ml-1 text-black group-hover:text-white transition-colors duration-300" />
            </button>

            <BulkBookingBadge />

            {/* Customize Your Own Hamper Button */}
            <button
              onClick={() => {
                router.push("/own-hamper");
              }}
              className="flex items-center justify-center px-8 py-4 rounded-md text-black text-md font-semibold bg-white hover:bg-[linear-gradient(105deg,hsl(51,100%,67%),hsl(40,70%,45%),#333333)] hover:text-white transition-all duration-300 w-full sm:w-auto group shadow-md hover:shadow-lg"
            >
              Customize Your Hamper
              <PackageSearch className="h-4 w-4 ml-1 text-black group-hover:text-white transition-colors duration-300" />
            </button>
          </div>

          {/* Stats */}
          <div className="flex flex-col items-center text-center text-black">
            <div className="flex flex-col sm:flex-row gap-10 justify-center items-center">
              <div className="flex gap-10">
                <div>
                  <p className="text-2xl font-extrabold">1000+</p>
                  <p className="text-sm text-black">Happy Customers</p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold">20K+</p>
                  <p className="text-sm text-black">Gifts Delivered</p>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-2xl font-extrabold">95%</p>
              <p className="text-sm text-black">Satisfaction Rate</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
