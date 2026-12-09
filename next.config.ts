import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/export-docx": ["./public/logo-equitar.png"],
  },
};

export default nextConfig;
