import type {NextConfig} from "next";

const isStaticPreview=process.env.NEXT_PUBLIC_DEMO_MODE==="true";
const basePath=isStaticPreview?process.env.PAGES_BASE_PATH||"": "";
const config:NextConfig={
 ...(isStaticPreview?{output:"export" as const,trailingSlash:true}:{}),
 ...(basePath?{basePath,assetPrefix:`${basePath}/`}:{})
};
export default config;
