import Link from "next/link";
import { AuthScene } from "@/components/motion/SiteScene";
import { BrandMark } from "@/components/ui/BrandMark";
import { loginPath } from "@/lib/auth/routes";

/** The brand header of the pages that have no portal shell (signed out, maintenance, session expired). `plain` makes it not a link. */
export function StateBrandHeader({ plain = false, centeredOnPhones = true }: { plain?: boolean; centeredOnPhones?: boolean }) {
  const inner = (
    <>
      <BrandMark size={40} />
      <span className="text-headline-sm text-text-heading tracking-tight">AECO Collective</span>
      <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-label-sm uppercase tracking-wider">Mentor</span>
    </>
  );
  return (
    <>
    <AuthScene />
    <header className={`w-full px-4 sm:px-8 py-5 flex items-center ${centeredOnPhones ? "justify-center" : ""} sm:justify-start`}>
      {plain ? (
        <span className="flex items-center gap-3 select-none">{inner}</span>
      ) : (
        <Link href={loginPath("mentor")} className="flex items-center gap-3 select-none">
          {inner}
        </Link>
      )}
    </header>
    </>
  );
}
