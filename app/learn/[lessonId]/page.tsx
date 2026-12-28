import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Workspace } from "@/components/workspace/Workspace";
import { metaOf } from "@/data/catalog";
import { sandboxRig } from "@/data/sandbox";

type Props = PageProps<"/learn/[lessonId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = decodeURIComponent((await params).lessonId);
  return { title: `${metaOf(id)?.title ?? "Sandbox"} · Setpoint Labs` };
}

async function Lesson({ params }: { params: Props["params"] }) {
  const id = decodeURIComponent((await params).lessonId);
  if (!metaOf(id) && !sandboxRig(id)) notFound();
  return <Workspace key={id} lessonId={id} />;
}

export default function LearnPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-dvh bg-[#dde2e3]" />}>
      <Lesson params={params} />
    </Suspense>
  );
}
