"use client";
import React from "react";
import { motion } from "framer-motion";

const StepFourBrand = ({
  brandLogo,
  setBrandLogo,
  brandText,
  setBrandText,
}) => {
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) setBrandLogo(file);
  };

  return (
    <div className="bg-white rounded-2xl border border-black/10 shadow-sm p-6 md:p-8">
      <h2 className="text-sm md:text-xl font-semibold tracking-wide uppercase text-black">
        Brand Details
      </h2>
      <p className="text-black/60 mb-6 italic">
        Upload your brand logo and tell us about your hamper theme.
      </p>

      {/* Upload */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-black mb-2">
          Brand Logo
        </label>

        <motion.label
          whileHover={{ scale: 1.02 }}
          className="w-full flex flex-col items-center justify-center p-6 border border-black/15 rounded-xl bg-white cursor-pointer hover:bg-black/5"
        >
          {brandLogo ? (
            <p className="text-black font-medium">
              Logo Selected: {brandLogo.name}
            </p>
          ) : (
            <p className="text-black/60">Click to upload logo</p>
          )}
          <input type="file" className="hidden" onChange={handleFileChange} />
        </motion.label>
      </div>

      {/* Text Area */}
      <div>
        <label className="block text-sm font-medium text-black mb-2">
          Brand Description
        </label>
        <textarea
          value={brandText}
          onChange={(e) => setBrandText(e.target.value)}
          rows="5"
          className="w-full border border-black/15 rounded-xl p-4 text-black bg-white focus:outline-none focus:ring-2 focus:ring-black resize-none"
          placeholder="Describe your brand or special message..."
        />
      </div>
    </div>
  );
};

export default StepFourBrand;
