"use client";
import { useState } from "react";
import { X, Gift, Handshake } from "lucide-react";
import toast from "react-hot-toast";

export default function BulkBookingBadge() {
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
  });

  const getSQLTimestamp = () => {
    const now = new Date();
    return now.toISOString().slice(0, 19).replace("T", " ");
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const authToken = localStorage.getItem("authToken");

      const requestBody = {
        full_name: formData.name,
        phone_number: formData.phone,
        email: formData.email,
        prebookingType: "bulk_booking",
        created_at: getSQLTimestamp(),
      };

      const response = await fetch("/api/save_prebook_gift", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) throw new Error("Request failed");

      toast.success("Bulk booking request submitted successfully 🎉", {
        style: { fontSize: "14px" },
      });

      // Close modal
      setShowForm(false);
      setFormData({ name: "", phone: "", email: "" });

      // Auto-download PDF
      const link = document.createElement("a");
      link.href = "/Yuukke-Corporate-Gifting-Solution.pdf";
      link.download = "Yuukke-Corporate-Gifting-Solution.pdf";
      link.click();
    } catch (error) {
      toast.error("Something went wrong. Please try again.", {
        style: { fontSize: "14px" },
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Badge Button */}
      <div
        onClick={() => setShowForm(true)}
        className="flex items-center justify-center gap-2 px-8 py-4 rounded-md text-white text-md font-semibold bg-[linear-gradient(135deg,hsl(0,50%,30%),hsl(345,70%,40%),hsl(0,60%,50%))] hover:opacity-90 hover:scale-105 transform transition-all duration-300 w-full sm:w-auto cursor-pointer"
      >
        {/* <Gift className="w-5 h-5" /> */}
        <span className="text-xl font-extrabold">Explore Catalogue</span>
        {/* on Bulk Orders */}
      </div>

      {/* Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100]">
          <div className="bg-white p-8 rounded-2xl shadow-xl w-[95%] max-w-lg relative scale-100">
            {/* Close Button */}
            <button
              className="absolute top-2 right-4 text-gray-600 hover:text-gray-800"
              onClick={() => setShowForm(false)}
            >
              <X className="w-6 h-6" />
            </button>

            <h2 className="flex items-center justify-center gap-2 text-2xl font-bold text-black uppercase text-center mb-2">
              <Handshake className="w-7 h-7 text-[#960B39]" />
              Bulk Booking Inquiry
            </h2>

            <p className="text-gray-600 text-center text-base mb-6">
              Please share your details so our corporate gifting team can assist
              you.
            </p>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#960B39] outline-none transition"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phone"
                  required
                  value={formData.phone}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, "");
                    if (value.length <= 10) {
                      handleChange({ target: { name: "phone", value } });
                    }
                  }}
                  placeholder="10-digit mobile number"
                  minLength={10}
                  maxLength={10}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#960B39] outline-none transition"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email (optional)
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Business email"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#960B39] outline-none transition"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-[#8f0a34] via-[#b3124d] to-[#8f0a34] text-white py-3 rounded-lg font-semibold text-md hover:opacity-90 transition-all duration-300 disabled:opacity-50"
              >
                {loading ? "Submitting..." : "Submit Request"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
