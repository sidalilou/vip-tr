import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"VIP Transportation",description:"Request airport, point-to-point and charter transportation"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>}
