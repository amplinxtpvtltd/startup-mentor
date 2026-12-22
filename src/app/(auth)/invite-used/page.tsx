import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLinkButton, InviteStatusPage } from "@/components/mentor/invite/InviteStatusPage";
import { forgotPasswordPath, loginPath } from "@/lib/auth/routes";

export const metadata: Metadata = { title: "Invitation already used" };

/** Shown when a mentor opens an invitation link that was already used (/invite-used). */
export default function InviteUsedPage() {
  return (
    <InviteStatusPage
      title="This invitation has already been used"
      text="Log in with the account you created."
      illustration={
        <>
          <rect x="6" y="16" width="44" height="32" rx="4" fill="#d7e2ff" stroke="#0d468d" strokeWidth="2.5" />
          <path d="M8 18L28 33L48 18" stroke="#0d468d" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
          <path d="M8 46L20 34M48 46L36 34" stroke="#abc7ff" strokeLinecap="round" strokeWidth="2" />
          <circle cx="48" cy="44" r="12" fill="#216772" />
          <path d="M42.5 44L46.2 47.7L53.5 40.3" stroke="#ffffff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
        </>
      }
    >
      <ArrowLinkButton href={loginPath("mentor")}>Log in</ArrowLinkButton>
      <Link href={forgotPasswordPath("mentor")} className="mt-4 h-10 px-3 rounded-lg text-label-md text-secondary hover:bg-surface-container-low inline-flex items-center">
        Forgot password?
      </Link>
    </InviteStatusPage>
  );
}
