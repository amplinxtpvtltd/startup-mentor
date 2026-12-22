import type { Metadata } from "next";
import { ServerErrorScreen } from "@/components/states/ServerErrorScreen";

export const metadata: Metadata = { title: "Something went wrong" };

/**
 * The "Something went wrong" page as an address (/mentor/something-went-wrong?from=/mentor/sessions): where a failed
 * request is sent. `from` is the page that failed; "Try again" opens it again.
 */
export default async function SomethingWentWrongPage({ searchParams }: { searchParams: Promise<{ from?: string; ref?: string }> }) {
  const { from, ref } = await searchParams;
  // PROTOTYPE ONLY – remove before release: a fixed demo reference. PRODUCTION: the server puts the real reference (also in its log) here.
  return <ServerErrorScreen reference={ref && /^[A-Za-z0-9-]{4,40}$/.test(ref) ? ref : "DEMO-500-0001"} from={from} />;
}
