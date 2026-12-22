import { redirect } from "next/navigation";
import { loginPath } from "@/lib/auth/routes";
import { DEFAULT_ROLE } from "@/lib/auth/role";

/**
 * The portal has no home page of its own: the address "/" sends visitors to Login.
 * (The public landing page is a separate app, see System Design §2.)
 */
export default function Home() {
  redirect(loginPath(DEFAULT_ROLE));
}
