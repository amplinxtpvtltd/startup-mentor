import { redirect } from "next/navigation";
import { adminRoutes } from "@/lib/routes";

/** The bare admin URL opens the Dashboard (the proxy sends signed-out people to /login first). */
export default function Home() {
  redirect(adminRoutes.dashboard);
}
