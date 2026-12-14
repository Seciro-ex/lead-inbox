import type { Metadata } from "next";
import Inbox from "@/components/Inbox";
import PinGate from "@/components/PinGate";
import { isAuthed } from "@/lib/auth";

export const metadata: Metadata = { title: "Lead Inbox", robots: { index: false, follow: false } };

export default async function InboxPage() {
  return (await isAuthed()) ? <Inbox /> : <PinGate />;
}
