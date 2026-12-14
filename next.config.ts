import type { NextConfig } from "next";

// The Supabase Storage image host comes only from NEXT_PUBLIC_SUPABASE_URL,
// the same variable the app itself requires (src/config/supabase.ts). There
// is deliberately no hardcoded fallback host: a baked-in production project
// would let a preview or staging deploy that is missing its environment
// silently load production storage images, and would mask the missing
// configuration instead of failing fast with a clear message.
const supabaseStoragePattern = () => {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!value)
    throw new Error(
      "Missing required public environment variable: NEXT_PUBLIC_SUPABASE_URL " +
        "(needed to allow Supabase Storage images; see .env.example)",
    );

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL must be a valid URL, " +
        "for example https://<project-ref>.supabase.co",
    );
  }

  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL must use http or https, " +
        `not ${url.protocol.replace(":", "")}`,
    );
  if (url.username || url.password)
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL must not contain credentials; " +
        "use the plain project URL from .env.example",
    );
  if (url.pathname !== "/" || url.search || url.hash)
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL must be the project origin only, " +
        "with no path, query, or fragment",
    );

  return {
    protocol:
      url.protocol === "https:" ? ("https" as const) : ("http" as const),
    hostname: url.hostname,
    // Local Supabase and the e2e fixture run on a non-default port; the
    // pattern must carry it or next/image rejects those storage URLs.
    ...(url.port ? { port: url.port } : {}),
    pathname: "/storage/v1/object/public/**",
  };
};

const nextConfig: NextConfig = {
  images: {
    formats: ["image/webp"],
    remotePatterns: [
      supabaseStoragePattern(),
      {
        protocol: "https",
        hostname: "reyon-online.vercel.app",
        pathname: "/images/**",
      },
    ],
  },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
export default nextConfig;
