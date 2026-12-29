import { AuthSkeleton } from "@/components/auth/AuthSkeleton";

/** Skeleton shaped like the login card (prototype `login.html` data-skeleton block). */
export default function LoginLoading() {
  return <AuthSkeleton kind="login" />;
}
