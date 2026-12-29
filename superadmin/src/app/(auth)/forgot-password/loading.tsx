import { AuthSkeleton } from "@/components/auth/AuthSkeleton";

/** Skeleton shaped like the Forgot password card (prototype `forgot-password.html` data-skeleton block). */
export default function ForgotPasswordLoading() {
  return <AuthSkeleton kind="forgot" />;
}
