"use client";
import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import StepIndicator from "./StepIndicator";
import StepOneProducts from "./StepOneProducts";
import StepTwoCustomize from "./StepTwoCustomize";
import StepThreeReview from "./StepThreeReview";
import BlurText from "../components/BlurText";

const CreateHamperPage = () => {
  const router = useRouter();

  const [currentStep, setCurrentStep] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [selectedBox, setSelectedBox] = useState(null);

  const selectedContentsLabels = useMemo(() => {
    const itemNames = (selectedProducts || []).map((p) => p?.name || "Item");
    const boxName = selectedBox?.name ? [`Box: ${selectedBox.name}`] : [];
    return [...boxName, ...itemNames];
  }, [selectedProducts, selectedBox]);

  const handleProductsChange = (products, totalAmount) => {
    setSelectedProducts(products);
    setTotal(totalAmount);
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  // ✅ Gate logic
  const canProceedFromStep1 = (selectedProducts?.length || 0) > 0;
  const canProceedFromStep2 = !!selectedBox;

  // Guarded step change when user clicks the step indicator
  const handleStepChange = (nextStep) => {
    // Disallow jumping forward past requirements
    if (nextStep > currentStep) {
      if (currentStep === 1 && !canProceedFromStep1) {
        scrollToTop();
        return;
      }
      if (
        (currentStep === 1 && nextStep >= 3 && !canProceedFromStep1) ||
        (currentStep === 2 && nextStep >= 3 && !canProceedFromStep2)
      ) {
        scrollToTop();
        return;
      }
      if (nextStep === 3 && !canProceedFromStep2) {
        scrollToTop();
        return;
      }
    }
    setCurrentStep(nextStep);
    scrollToTop();
  };

  const handleNext = () => {
    if (currentStep === 1 && !canProceedFromStep1) {
      scrollToTop();
      return;
    }
    if (currentStep === 2 && !canProceedFromStep2) {
      scrollToTop();
      return;
    }
    if (currentStep < 3) setCurrentStep((s) => s + 1);
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep((s) => s - 1);
  };

  const handleNextAndScroll = () => {
    handleNext();
    scrollToTop();
  };

  const handleBackAndScroll = () => {
    handleBack();
    scrollToTop();
  };

  const handleConfirm = () => {
    const priceInPaise = Math.max(0, Math.round(Number(total) * 100));
    const quantity = 1;
    const shippingRate = 75;

    const ownHamperData = {
      product: null,
      category: null,
      categoryContent: {
        name: "Custom Hamper",
        image: selectedBox?.image || "/custom-hamper.png",
        price: priceInPaise,
      },
      selectedContents: selectedContentsLabels,
      selectedVariants: {},
      quantity,
      shippingRate,
    };

    try {
      localStorage.setItem("checkoutSource", "own-hamper");
      localStorage.setItem("ownHamperCheckout", JSON.stringify(ownHamperData));
      localStorage.setItem(
        "checkoutData",
        JSON.stringify({
          product: ownHamperData.product,
          category: ownHamperData.category,
          categoryContent: ownHamperData.categoryContent,
          selectedVariants: ownHamperData.selectedVariants,
          selectedContents: ownHamperData.selectedContents,
          quantity: ownHamperData.quantity,
        })
      );
      localStorage.setItem(
        "selectedContents",
        JSON.stringify(ownHamperData.selectedContents)
      );
      localStorage.setItem("shippingRate", String(shippingRate));
      localStorage.setItem(
        "shippingType",
        shippingRate === 220 ? "Express" : "Standard"
      );
      localStorage.setItem(
        "ownHamperSelections",
        JSON.stringify({
          products: selectedProducts,
          box: selectedBox,
          totalInInr: total,
        })
      );
    } catch (e) {
      console.error("own-hamper storage error:", e);
    }

    router.push("/checkout");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-red-50 font-gift flex flex-col relative pt-10 pb-28">
      {/* Page Header + Step Indicator */}
      <div className="w-full">
        <div className="max-w-6xl mx-auto px-6 md:px-10 mb-4 flex flex-col justify-center items-center">
          <h1 className="text-xl md:text-3xl font-semibold tracking-wide uppercase text-black flex flex-col items-center gap-1">
            <span>Create your</span>
            <BlurText
              text="Custom Hamper"
              animateBy="words"
              direction="top"
              delay={150}
              className="inline-block text-xl md:text-3xl font-semibold tracking-wide uppercase text-[#A00300]"
            />
          </h1>

          <p className="text-black/60 mt-1 italic">
            Select products, choose a box, then review.
          </p>

          {/* ✅ Minimum qty note */}
          <p className="text-red-600 text-sm font-medium mt-1">
            Minimum order quantity is 25 hampers
          </p>
        </div>

        {/* Step indicator with guard */}
        <StepIndicator
          currentStep={currentStep}
          accentColor="#000"
          onStepChange={handleStepChange}
        />
      </div>

      <div className="flex-1 w-full max-w-6xl mx-auto mt-10 bg-white p-6 md:p-8 rounded-2xl shadow-md overflow-y-auto">
        {currentStep === 1 && (
          <StepOneProducts
            total={total}
            setTotal={setTotal}
            onProductsUpdate={handleProductsChange}
          />
        )}

        {currentStep === 2 && (
          <StepTwoCustomize
            selectedBox={selectedBox}
            setSelectedBox={setSelectedBox}
            total={total}
            setTotal={setTotal}
          />
        )}

        {currentStep === 3 && (
          <StepThreeReview
            selectedProducts={selectedProducts}
            selectedBox={selectedBox}
            addons={[]}
            total={total}
            onConfirm={handleConfirm}
          />
        )}
      </div>

      {/* Bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-black/10 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] z-50">
        <div
          className="mx-auto w-full max-w-6xl px-4 md:px-6"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom))" }}
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 py-4">
            <div className="inline-flex items-baseline gap-2 text-black">
              <span className="text-sm text-black/60">Total</span>
              <span className="text-xl md:text-2xl font-semibold tabular-nums">
                ₹ {Number(total || 0).toLocaleString()}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3">
              {currentStep > 1 && (
                <button
                  onClick={handleBackAndScroll}
                  className="px-5 md:px-6 py-2 rounded-xl border border-black/15 bg-white text-black hover:bg-black/5 active:bg-black/10 transition shadow-sm"
                >
                  Back
                </button>
              )}

              {currentStep < 3 ? (
                <button
                  onClick={handleNextAndScroll}
                  disabled={
                    (currentStep === 1 && !canProceedFromStep1) ||
                    (currentStep === 2 && !canProceedFromStep2)
                  }
                  className={`px-5 md:px-6 py-2 rounded-xl border transition shadow-sm
                  ${
                    (currentStep === 1 && !canProceedFromStep1) ||
                    (currentStep === 2 && !canProceedFromStep2)
                      ? "border-black/20 bg-black/10 text-black/40 cursor-not-allowed"
                      : "border-black bg-black text-white hover:bg-black/90 active:bg-black"
                  }`}
                >
                  Next
                </button>
              ) : (
                <button
                  onClick={handleConfirm}
                  className="px-5 md:px-6 py-2 rounded-xl border border-black bg-black text-white hover:bg-black/90 active:bg-black transition shadow-sm"
                >
                  Confirm
                </button>
              )}
            </div>
          </div>

          {/* Inline hints under the controls */}
          <div className="pb-3">
            {currentStep === 1 && !canProceedFromStep1 && (
              <p className="text-xs text-red-600 text-right">
                Please select{" "}
                <span className="font-semibold">at least one product</span> to
                continue.
              </p>
            )}
            {currentStep === 2 && !canProceedFromStep2 && (
              <p className="text-xs text-red-600 text-right">
                Please select <span className="font-semibold">a box</span> to
                continue.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateHamperPage;
