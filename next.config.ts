import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.kartdeals.in" }],
        destination: "https://kartdeals.in/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
