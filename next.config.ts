import type { NextConfig } from 'next'
const config: NextConfig = {
  async redirects() {
    return [
      {source:'/oria-tunnel/:path*', destination:'/oria-ssh/:path*', permanent:true},
      {source:'/:locale(en|zh-CN|zh-TW|ja|ko|de|fr|ru)/oria-tunnel/:path*', destination:'/:locale/oria-ssh/:path*', permanent:true},
    ]
  },
  poweredByHeader: false,
  devIndicators: false,
  images: {unoptimized: true},
}
export default config
