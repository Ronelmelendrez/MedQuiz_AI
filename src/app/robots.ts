import type { MetadataRoute } from "next";

const baseUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://medquiz-ai-mu.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/api/",
        "/auth/",
        "/dashboard/",
        "/exam/",
        "/generate/",
        "/history/",
        "/library/",
        "/onboarding/",
        "/protected/",
        "/results/",
        "/review/",
        "/settings/",
        "/subjects/",
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
