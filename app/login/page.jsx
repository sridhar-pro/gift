import LoginPageClient from "./LoginPageClient";

export default function Page({ searchParams }) {
  const from = searchParams?.from || null; // read once on server
  return <LoginPageClient from={from} />;
}
