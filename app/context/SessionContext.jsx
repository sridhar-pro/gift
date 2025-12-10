"use client";
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { XCircle } from "lucide-react";

const SessionContext = createContext();

export const SessionProvider = ({ children }) => {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [companyId, setCompanyId] = useState(null);
  const [name, setName] = useState(null);
  const [userId, setUserId] = useState(null);
  const [groupId, setGroupId] = useState(null);

  const isLoggingOut = useRef(false);

  const loadSession = () => {
    const storedCompanyId = localStorage.getItem("company_id");
    const storedName = localStorage.getItem("name");
    const storedUserId = localStorage.getItem("user_id");
    const storedGroupId = localStorage.getItem("group_id");

    setIsLoggedIn(!!storedCompanyId);
    setCompanyId(storedCompanyId);
    setName(storedName);
    setUserId(storedUserId);
    setGroupId(storedGroupId);
  };

  useEffect(() => {
    loadSession();

    const handleStorageChange = (event) => {
      if (event.key === "company_id" && !event.newValue) {
        if (isLoggedIn) {
          setIsLoggedIn(false);
          setCompanyId(null);
          setName(null);
          setUserId(null);
          setGroupId(null);
          router.push("/");
        }
      } else {
        loadSession();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [isLoggedIn, router]);

  const handleLogin = ({
    company_id,
    name,
    user_id,
    access_token,
    refresh_token,
    group_id,
  }) => {
    localStorage.setItem("company_id", company_id);
    localStorage.setItem("name", name);
    localStorage.setItem("user_id", user_id);
    localStorage.setItem("access_token", access_token);
    localStorage.setItem("refresh_token", refresh_token);
    if (group_id) {
      localStorage.setItem("group_id", group_id);
      setGroupId(group_id);
    }

    setIsLoggedIn(true);
    setCompanyId(company_id);
    setName(name);
    setUserId(user_id);
  };

  const handleLogout = () => {
    if (isLoggingOut.current) return;
    isLoggingOut.current = true;

    localStorage.clear();
    setIsLoggedIn(false);
    setCompanyId(null);
    setName(null);
    setUserId(null);
    setGroupId(null);

    // ✅ Properly working react-hot-toast
    toast.custom(
      (t) => (
        <div
          className={`${
            t.visible ? "animate-enter" : "animate-leave"
          } flex items-center gap-2 bg-black text-white px-4 py-3 rounded-lg shadow-lg border border-neutral-700 transition-all`}
          style={{ zIndex: 9999 }}
        >
          <XCircle className="w-5 h-5 text-red-400" />
          <span>You have been logged out</span>
        </div>
      ),
      { duration: 2000, position: "top-right" }
    );

    router.push("/");

    setTimeout(() => {
      isLoggingOut.current = false;
    }, 500);
  };

  return (
    <SessionContext.Provider
      value={{
        isLoggedIn,
        companyId,
        name,
        userId,
        groupId,
        handleLogin,
        handleLogout,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
};

export const useSession = () => useContext(SessionContext);
