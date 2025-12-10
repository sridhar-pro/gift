import React from "react";
import { motion } from "framer-motion";
import { ShoppingBag, Gift, ClipboardCheck, CheckCircle2 } from "lucide-react";

const steps = [
  { id: 1, label: "Select Products", icon: ShoppingBag },
  { id: 2, label: "Select Box", icon: Gift },
  { id: 3, label: "Review", icon: ClipboardCheck },
];

const StepIndicator = ({ currentStep, accentColor = "#000", onStepChange }) => {
  const clamped = Math.min(Math.max(currentStep, 1), steps.length);
  const progressPct =
    steps.length > 1 ? ((clamped - 1) / (steps.length - 1)) * 100 : 0;

  return (
    <div className="w-full max-w-6xl mx-auto px-6 md:px-10 py-6 relative">
      {/* Progress bar */}
      <div className="relative h-1.5 rounded-full bg-black/10 overflow-hidden">
        <motion.div
          className="h-1.5 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
          style={{
            background:
              "linear-gradient(90deg, #000 0%, rgba(0,0,0,0.85) 60%, rgba(255,255,255,0.5) 100%)",
            boxShadow:
              "0 0 20px rgba(0,0,0,0.25), inset 0 0 6px rgba(255,255,255,0.25)",
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/30 to-transparent mix-blend-overlay" />
      </div>

      {/* Steps */}
      <div
        className="mt-6 grid"
        style={{
          gridTemplateColumns: `repeat(${steps.length}, minmax(0,1fr))`,
        }}
      >
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isCompleted = clamped > step.id;
          const isActive = clamped === step.id;
          const canClick = typeof onStepChange === "function";

          return (
            <div
              key={step.id}
              className={`relative flex flex-col items-center ${
                idx === 0
                  ? "justify-start"
                  : idx === steps.length - 1
                  ? "justify-end"
                  : ""
              }`}
            >
              {/* Click target (icon circle) */}
              <button
                type="button"
                onClick={canClick ? () => onStepChange(step.id) : undefined}
                className="relative outline-none rounded-full focus-visible:ring-2 focus-visible:ring-black"
                aria-current={isActive ? "step" : undefined}
                aria-label={step.label}
              >
                <motion.span
                  aria-hidden
                  className="absolute inset-0 -m-1 rounded-full"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{
                    opacity: isActive ? 1 : 0.25,
                    scale: isActive ? 1.1 : 1,
                  }}
                  transition={{ duration: 0.35 }}
                  style={{
                    boxShadow: isActive
                      ? "0 0 0 8px rgba(0,0,0,0.05), 0 0 0 16px rgba(0,0,0,0.025)"
                      : "0 0 0 8px rgba(0,0,0,0.03)",
                  }}
                />
                <motion.div
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-all border
                    ${
                      isCompleted || isActive
                        ? "bg-black text-white border-black"
                        : "bg-white text-black border-black/40"
                    }`}
                  initial={{ scale: 0.95 }}
                  animate={{
                    scale: isActive ? 1.08 : 1,
                    boxShadow: isActive
                      ? "0 10px 30px rgba(0,0,0,0.25), inset 0 2px 0 rgba(255,255,255,0.2)"
                      : "0 6px 18px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.15)",
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 22 }}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-8 h-8" />
                  ) : (
                    <Icon className="w-8 h-8" />
                  )}
                </motion.div>
              </button>

              {/* Label (hidden on mobile) */}
              <motion.span
                className={`mt-4 select-none text-sm md:text-base font-semibold tracking-wide uppercase
                  ${isCompleted || isActive ? "text-black" : "text-black/50"}`}
                initial={{ opacity: 0.7, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
              >
                {/* Make label clickable too on desktop */}
                {canClick ? (
                  <button
                    type="button"
                    onClick={() => onStepChange(step.id)}
                    className="hover:underline decoration-black/30 underline-offset-4"
                  >
                    {step.label}
                  </button>
                ) : (
                  step.label
                )}
              </motion.span>

              <div className="mt-1 h-px w-12">
                <motion.div
                  className="h-px bg-black"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: isActive ? 1 : isCompleted ? 0.5 : 0.15 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  style={{ transformOrigin: "left" }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default StepIndicator;
