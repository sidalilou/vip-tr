import type {NextConfig} from "next";

const isStaticPreview=process.env.NEXT_PUBLIC_DEMO_MODE==="true";
const basePath=isStaticPreview?process.env.PAGES_BASE_PATH||"": "";
const config:NextConfig={
 env:{NEXT_PUBLIC_BASE_PATH:basePath},
 ...(!isStaticPreview&&process.env.ACA_POC==="true"?{
  output:"standalone" as const,
  async rewrites(){return [
   {source:"/api/:path*",destination:"http://127.0.0.1:3001/api/:path*"},
   {source:"/health",destination:"http://127.0.0.1:3001/health"},
  ]},
 }:{}),
 ...(isStaticPreview?{output:"export" as const,trailingSlash:true}:{}),
 ...(basePath?{basePath,assetPrefix:`${basePath}/`}:{})
};
export default config;
