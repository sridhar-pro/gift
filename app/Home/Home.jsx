"use client";

import dynamic from "next/dynamic";

const CorporateGiftingBanner = dynamic(() => import("./Banner"));
const WhyChooseYuukke = dynamic(() => import("./WhyChoose"));
const Prebook = dynamic(() => import("./Prebook"));
const CategoryCr = dynamic(() => import("./Category_cr"));

export default function Home() {
  return (
    <div>
      <CorporateGiftingBanner />
      <CategoryCr />
      <WhyChooseYuukke />
      <Prebook />
    </div>
  );
}
