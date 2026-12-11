import type { NextConfig } from "next";

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.0.85.2"],
  // Proxy Supabase (auth, database, storage) through this site, because some
  // mobile networks block supabase.co. See lib/auth/supabase.ts and lib/media.ts.
  // The Android app: served as an app download, so phones offer to install it.
  async headers() {
    return [
      {
        source: "/uit-virtual-campus.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="UIT Virtual Campus.apk"' },
        ],
      },
    ];
  },
  async rewrites() {
    if (!supabaseUrl) return [];
    return [{ source: "/supabase/:path*", destination: `${supabaseUrl}/:path*` }];
  },
};

export default nextConfig;
