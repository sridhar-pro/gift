"use client";

import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, X, Send, Bot } from "lucide-react";

const ChatbotWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [userSaved, setUserSaved] = useState(false);
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);
  const [userError, setUserError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);

  const [userForm, setUserForm] = useState({
    name: "",
    email: "",
    mobile: "",
  });

  const [messages, setMessages] = useState([
    { id: 1, from: "bot", text: "Hey there 👋" },
    { id: 2, from: "bot", text: "Got any queries I can help with?" },
  ]);

  const toggleOpen = () => setIsOpen(!isOpen);

  // Check if a chat user is already stored
  useEffect(() => {
    if (typeof window === "undefined") return;

    const stored = window.localStorage.getItem("chatUser");
    if (stored) {
      setUserSaved(true);
    }
  }, []);

  // On open, if we have an id -> load history via GET API
  useEffect(() => {
    if (!isOpen || historyLoaded) return;
    if (typeof window === "undefined") return;

    const raw = window.localStorage.getItem("chatUser");
    if (!raw) return;

    try {
      const stored = JSON.parse(raw);
      const userId = stored?.data?.id; // from /api/saveChatUser response

      if (!userId) return;

      const fetchHistory = async () => {
        try {
          const res = await fetch(
            `https://chatv2.betalearnings.com/api/message/service/0/${userId}`
          );

          if (!res.ok) return;

          const json = await res.json();
          const items = Array.isArray(json?.data) ? json.data : [];

          if (!items.length) return;

          setMessages((prev) => [
            ...prev,
            ...items
              .map((item, index) => {
                const text = item?.message?.text || "";
                if (!text) return null;

                const isUser = item?.senderId === String(userId);

                return {
                  id: item?._id || `history-${index}`,
                  from: isUser ? "user" : "bot",
                  text,
                };
              })
              .filter(Boolean),
          ]);

          setHistoryLoaded(true);
        } catch (err) {
          // silently ignore for UI, can log if needed
          // console.error("Failed to load chat history", err);
        }
      };

      fetchHistory();
    } catch {
      // ignore JSON parse errors
    }
  }, [isOpen, historyLoaded]);

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    setMessageError("");

    if (!input.trim()) return;

    const messageText = input.trim();
    setInput("");

    // Show user message in UI immediately
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), from: "user", text: messageText },
    ]);

    try {
      let storedUser = null;
      if (typeof window !== "undefined") {
        const raw = window.localStorage.getItem("chatUser");
        if (raw) {
          try {
            storedUser = JSON.parse(raw);
          } catch {
            // ignore parse error
          }
        }
      }

      const emailFromStorage = storedUser?.data?.email;
      const email = emailFromStorage || userForm.email;
      const userId = storedUser?.data?.id ? String(storedUser.data.id) : null;

      if (!email) {
        setMessageError(
          "Unable to find user email. Please reopen and re-enter your details."
        );
        return;
      }

      // 1) Save message
      const res = await fetch("/api/saveChatMessage", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          msg: messageText,
          email: email,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to send message. Please try again.");
      }

      const data = await res.json();

      // 2) Use response to get service ID (e.g. 56 in your example)
      const serviceId =
        data?.msg?.data?.service?.serviceRequestId || data?.msg?.data?.senderId;

      if (!serviceId) {
        // No id, nothing more to fetch
        return;
      }

      // 3) Hit GET API to fetch service/admin reply (for this message)
      try {
        const getRes = await fetch(
          `https://chatv2.betalearnings.com/api/message/service/0/${serviceId}`
        );

        if (!getRes.ok) {
          return;
        }

        const getData = await getRes.json();
        const replyItems = Array.isArray(getData?.data) ? getData.data : [];

        if (replyItems.length === 0) return;

        setMessages((prev) => [
          ...prev,
          ...replyItems
            .map((item, index) => {
              const text = item?.message?.text || "";
              if (!text) return null;

              // 🔥 Skip the user's own message so it doesn't appear as a bot reply
              const isUser = userId && item?.senderId === userId;
              if (isUser) return null;

              return {
                id: `${Date.now()}-bot-${index}`,
                from: "bot",
                text,
              };
            })
            .filter(Boolean),
        ]);
      } catch (err) {
        // optional log
        // console.error("Failed to fetch service messages", err);
      }
    } catch (err) {
      setMessageError(
        err.message || "Something went wrong while sending your message."
      );
    }
  };

  const handleUserChange = (e) => {
    const { name, value } = e.target;
    setUserForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    setUserError("");

    if (
      !userForm.name.trim() ||
      !userForm.email.trim() ||
      !userForm.mobile.trim()
    ) {
      setUserError("Please fill all the fields.");
      return;
    }

    try {
      setIsSubmittingUser(true);

      const res = await fetch("/api/saveChatUser", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: userForm.name,
          email: userForm.email,
          mobile: userForm.mobile,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to save user details. Please try again.");
      }

      const data = await res.json();

      if (typeof window !== "undefined") {
        // Save the entire response, including chat_user_id and data.id
        window.localStorage.setItem("chatUser", JSON.stringify(data));
      }

      setUserSaved(true);
      // On first save, allow history to load fresh if needed later
      setHistoryLoaded(false);
    } catch (err) {
      setUserError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsSubmittingUser(false);
    }
  };

  return (
    <div className="fixed bottom-20 left-2 md:left-7 z-50 flex flex-col items-start gap-3 font-gift">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="chat-window"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="w-80 sm:w-96 rounded-2xl shadow-xl border border-white/10 
            bg-gradient-to-b from-black/90 to-neutral-900 backdrop-blur-xl overflow-hidden"
          >
            {/* HEADER */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-neutral-900/80">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center h-9 w-9 rounded-full bg-white/10 border border-white/20">
                  <MessageCircle className="h-5 w-5 text-white" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-white">
                    Chatbot
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    {userSaved ? "Online" : "Let’s start with your details"}
                  </span>
                </div>
              </div>
              <button
                onClick={toggleOpen}
                className="rounded-full p-1.5 hover:bg-white/10 transition"
              >
                <X className="h-4 w-4 text-white/80" />
              </button>
            </div>

            {/* BODY: either user form OR chat */}
            {!userSaved ? (
              // ---------------- USER FORM ----------------
              <form
                onSubmit={handleUserSubmit}
                className="px-4 py-4 space-y-3 text-xs text-neutral-100"
              >
                <p className="text-[11px] text-neutral-300 mb-1">
                  Just a few details so we know who&apos;s chatting. No spam,
                  promise 🤝
                </p>

                <div className="space-y-1">
                  <label className="block text-[11px] text-neutral-400">
                    Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={userForm.name}
                    onChange={handleUserChange}
                    className="w-full bg-neutral-800 text-neutral-100 placeholder:text-neutral-500 
                      rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-white/20 border border-neutral-700"
                    placeholder="John Doe"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] text-neutral-400">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={userForm.email}
                    onChange={handleUserChange}
                    className="w-full bg-neutral-800 text-neutral-100 placeholder:text-neutral-500 
                      rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-white/20 border border-neutral-700"
                    placeholder="john@example.com"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] text-neutral-400">
                    Mobile
                  </label>
                  <input
                    type="tel"
                    name="mobile"
                    value={userForm.mobile}
                    onChange={handleUserChange}
                    className="w-full bg-neutral-800 text-neutral-100 placeholder:text-neutral-500 
                      rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-white/20 border border-neutral-700"
                    placeholder="9876543210"
                  />
                </div>

                {userError && (
                  <p className="text-[11px] text-red-400 mt-1">{userError}</p>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingUser}
                  className="mt-2 w-full inline-flex items-center justify-center rounded-xl 
                    bg-white text-black text-xs font-medium py-2.5 shadow 
                    hover:scale-[1.02] active:scale-[0.98] transition 
                    disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmittingUser ? "Saving..." : "Continue to chat"}
                </button>
              </form>
            ) : (
              <>
                {/* ---------------- MESSAGES ---------------- */}
                <div className="max-h-80 min-h-[200px] px-4 py-3 space-y-3 overflow-y-auto scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent">
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, x: msg.from === "bot" ? -10 : 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`flex ${
                        msg.from === "bot" ? "justify-start" : "justify-end"
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-3 py-2 text-xs shadow-sm ${
                          msg.from === "bot"
                            ? "bg-neutral-800 text-neutral-200 border border-neutral-700"
                            : "bg-white text-black border border-neutral-300"
                        }`}
                      >
                        {msg.text}
                      </div>
                    </motion.div>
                  ))}

                  {messageError && (
                    <p className="text-[11px] text-red-400 mt-1">
                      {messageError}
                    </p>
                  )}
                </div>

                {/* ---------------- INPUT ---------------- */}
                <form
                  onSubmit={handleChatSubmit}
                  className="border-t border-white/10 bg-neutral-900/80 px-3 py-2 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 bg-neutral-800 text-neutral-100 placeholder:text-neutral-500 
                    rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-white/20"
                  />

                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className="inline-flex items-center justify-center rounded-full h-8 w-8 
                    bg-white text-black shadow hover:scale-105 active:scale-95 transition disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* FLOATING BUTTON */}
      <motion.button
        onClick={toggleOpen}
        initial={{ scale: 0, opacity: 0, y: 30 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        whileHover={{ scale: 1.08, y: -2 }}
        whileTap={{ scale: 0.95 }}
        className="relative flex items-center justify-center h-14 w-14 rounded-full
bg-gradient-to-br from-[#600000] via-[#a00300] to-[#3b0000]
text-white shadow-[0_18px_40px_rgba(160,0,0,0.45)]"
      >
        <Bot className="h-7 w-7 relative z-10" />

        <span className="pointer-events-none absolute inset-0 rounded-full border border-white/10" />
        <span className="pointer-events-none absolute inset-[3px] rounded-full border border-[#a00300]/70" />
        <span className="pointer-events-none absolute inset-[3px] rounded-full bg-gradient-to-b from-white/25 via-transparent to-transparent opacity-60" />
      </motion.button>
    </div>
  );
};

export default ChatbotWidget;
