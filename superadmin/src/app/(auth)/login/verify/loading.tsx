import { AuthSkeleton } from "@/components/auth/AuthSkeleton";

/** Skeleton shaped like the code card (prototype `login-otp.html` data-skeleton block). */
export default function VerifyLoginLoading() {
  return <AuthSkeleton kind="otp" />;
}
