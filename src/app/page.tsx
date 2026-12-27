import { HomeShell } from "@/components/home/HomeShell";
import type { HomeView } from "@/components/home/HomeSidebar";

const VIEWS: HomeView[] = ["home", "workspace", "demo", "safety", "evaluation", "review"];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[] }>;
}) {
  const { view } = await searchParams;
  const v = Array.isArray(view) ? view[0] : view;
  const initialView: HomeView = v && (VIEWS as string[]).includes(v) ? (v as HomeView) : "home";
  return <HomeShell initialView={initialView} />;
}
