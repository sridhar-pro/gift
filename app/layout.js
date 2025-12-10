import "./globals.css";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FloatingQueryButton from "./components/FloatingQueryButton";
import Script from "next/script";
import { SessionProvider } from "./context/SessionContext";
import { AuthProvider } from "@/app/utills/AuthContext";
import { Toaster } from "react-hot-toast";
import { Domine } from "next/font/google";
import FloatingWhatsAppButton from "./components/FloatingWhatsAppButton";
import ChatbotWidget from "./components/ChatbotWidget";

// Load Domine font with preload and swap
const domine = Domine({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
});

export const metadata = {
  title: "Shop Corporate & Festive Gifting Hampers Online | Yuukke",
  description:
    "Discover elegant corporate and festive gifting hampers for employees, partners, and clients. Personalize your gifts for every occasion, shop now on Yuukke.",
  openGraph: {
    title: "Shop Corporate & Festive Gifting Hampers Online | Yuukke",
    description:
      "Discover elegant corporate and festive gifting hampers for employees, partners, and clients. Personalize your gifts for every occasion, shop now on Yuukke.",
    url: "https://gift.yuukke.com",
    siteName: "Yuukke Gifting",
    images: [
      {
        url: "https://gift.yuukke.com/logo_for.jpg",
        alt: "Yuukke Marketplace - Explore Authentic Indian Products",
      },
    ],
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        {/* Preload hero image & font to improve LCP */}
        <link
          rel="preload"
          href="/hero-gifting.jpg"
          as="image"
          importance="high"
        />
        <link
          rel="preload"
          href="/fonts/Domine-Regular.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* Google Tag Manager */}
        <Script id="gtm-init" strategy="afterInteractive">
          {`
            (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
            new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
            j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
            'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','GTM-N99S599S');
          `}
        </Script>

        {/* Google Analytics 4 */}
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-YPC42W6LH8"
          strategy="afterInteractive"
        />
        <Script id="ga-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-YPC42W6LH8', { page_path: window.location.pathname });
          `}
        </Script>
      </head>

      <body className={`${domine.className} antialiased`}>
        {/* GTM noscript for no-JS fallback */}
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-N99S599S"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          ></iframe>
        </noscript>

        <AuthProvider>
          <SessionProvider>
            <Navbar />
            {children}
            <Toaster position="top-right" reverseOrder={false} />
            <FloatingQueryButton />
            <FloatingWhatsAppButton />
            {/* <ChatbotWidget /> */}
            <Footer />
          </SessionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
