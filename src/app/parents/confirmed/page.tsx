import type { Metadata } from "next";
import { Confirmation } from "@/components/funnel/Confirmation";
export const metadata: Metadata = { title: "Flintolabs — You're booked" };
export default function Page() { return <Confirmation id="b2c" />; }
