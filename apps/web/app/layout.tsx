import type { Metadata, Viewport } from "next";
import "./globals.css";
import {Preview} from "./preview";
const base=process.env.NEXT_PUBLIC_BASE_PATH;
export const viewport:Viewport={themeColor:"#091926"};
export const metadata:Metadata={
 title:"Auvrélis · Private journeys",description:"Request airport, point-to-point and charter transportation",
 manifest:`${base}/manifest.webmanifest`,icons:{icon:`${base}/mark.svg`,apple:`${base}/icon-192.png`},
};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en" data-scroll-behavior="smooth"><body>
  {process.env.NEXT_PUBLIC_DEMO_MODE==="true"?<Preview>{children}</Preview>:children}
 </body></html>
}
