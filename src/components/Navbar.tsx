"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Button from "./Button";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/login", label: "Login" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then((response) => setSignedIn(response.ok)).catch(() => setSignedIn(false));
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setSignedIn(false);
    window.location.assign("/login");
  }

  return (
    <header className="fixed left-0 top-0 z-50 w-full border-b border-[#eadff2] bg-[#fffaf6]/95 backdrop-blur">
      <nav className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-6 lg:px-8">
        <Link href="/" className="text-2xl font-black tracking-normal text-[#4f6f66]">
          GROWNET
        </Link>
        <div className="hidden items-center gap-6 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`text-lg font-semibold transition ${
                pathname === item.href
                  ? "text-[#4f6f66]"
                  : "text-[#5d6473] hover:text-[#4f6f66]"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
        {signedIn ? <button onClick={logout} className="hidden rounded-[8px] border border-[#eadff2] px-4 py-3 font-semibold text-[#4f6f66] sm:inline-flex">Log out</button> : <Button href="/signup" className="hidden sm:inline-flex">Sign Up</Button>}
      </nav>
    </header>
  );
}
