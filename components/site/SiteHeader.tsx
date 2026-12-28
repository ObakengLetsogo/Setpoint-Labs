import Link from "next/link";
import { LogoMark } from "@/components/Logo";

const link = "rounded-md px-2.5 py-2 text-[15px] font-medium text-[#c5cdcf] hover:text-white sm:px-3";

export function SiteHeader() {
  return (
    <header className="bg-anthracite text-white">
      <div className="mx-auto flex h-[62px] max-w-[1200px] items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#f4f6f6]"><LogoMark className="h-6 w-6" /></span>
          <span className="hidden whitespace-nowrap text-[18px] font-semibold sm:block">Setpoint Labs</span>
        </Link>
        <nav className="ml-auto flex items-center" aria-label="Main">
          <Link href="/#course" className={link}>Course</Link>
          <Link href="/pricing" className={link}>Pricing</Link>
          <Link href="/exams" className={link}>Exams</Link>
          <Link href="/account" className="ml-1.5 rounded-md bg-white/12 px-3 py-2 text-[15px] font-medium text-white hover:bg-white/20">Account</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-anthracite text-[#c5cdcf]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-9 text-[14.5px] sm:px-6">
        <p>Setpoint Labs, Melville, Johannesburg. For education only, not for use on live plant.</p>
        <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="More">
          <Link href="/practical" className="hover:text-white">Practical days</Link>
          <Link href="/rpl" className="hover:text-white">Prior learning</Link>
          <Link href="/pricing#companies" className="hover:text-white">Companies</Link>
          <Link href="/labs#sandbox" className="hover:text-white">Sandbox</Link>
        </nav>
      </div>
    </footer>
  );
}
