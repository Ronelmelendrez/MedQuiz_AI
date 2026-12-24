import { OrbitLoader } from "@/shared/ui/orbit-loader";

export default function MarketingLoading() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-background"
    >
      <OrbitLoader size={88} label="Loading MedQuiz AI" />
    </main>
  );
}
