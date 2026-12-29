import { AuthSkeleton } from "@/components/auth/AuthSkeleton";

/** Skeleton shown while the invitation link is checked (prototype `accept-invite.html` data-skeleton block). */
export default function AcceptInviteLoading() {
  return <AuthSkeleton kind="invite" />;
}
