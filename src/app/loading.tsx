import { Suspense } from "react";
import { OrbitLoader } from "@/shared/ui/orbit-loader";
import { RouteAwareLoading } from "./route-aware-loading";

export default function AppLoading() {
  return (
    <Suspense
      fallback={
        <main
          id="main-content"
          className="flex min-h-screen items-center justify-center bg-background"
          aria-busy="true"
        >
          <OrbitLoader size={88} label="Loading MedQuiz AI" />
        </main>
      }
    >
      <RouteAwareLoading />
    </Suspense>
  );
}
