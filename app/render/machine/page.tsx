import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MachineRender } from "@/components/render/MachineRender";

export default function RenderMachinePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense>
      <MachineRender />
    </Suspense>
  );
}
