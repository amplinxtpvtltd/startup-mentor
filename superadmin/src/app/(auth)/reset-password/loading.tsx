import { AuthSkeleton } from "@/components/auth/AuthSkeleton";

/** Skeleton shown while the reset link is checked (prototype `reset-password.html` data-skeleton block). */
export default function ResetPasswordLoading() {
  return <AuthSkeleton kind="reset" />;
}
