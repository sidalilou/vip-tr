"use client";
import Link from "next/link";
export default function Home(){
 return <>
 {process.env.NEXT_PUBLIC_DEMO_MODE==="true"&&<aside className="previewBanner" role="note">Public visual preview only — booking and dispatch are not connected to an API.</aside>}
 <header className="nav"><Link className="brand" href="/">VIP TRANSPORTATION</Link><nav><a href="#fleet">Fleet</a><a href="#services">Services</a><Link className="navCta" href="/book">Request a ride</Link></nav></header>
 <main>
 <section className="hero"><div><p className="eyebrow">PRIVATE GROUND TRANSPORT</p><h1>Arrive with confidence.</h1><p className="lede">Thoughtfully planned airport transfers, point-to-point journeys, and group charters.</p><Link className="primary" href="/book">Plan your journey</Link></div></section>
 <section id="services" className="section"><p className="eyebrow">SERVICES</p><h2>Every mile, considered.</h2><div className="cards"><article><h3>Airport transfers</h3><p>Scheduled pickups with flight details included in your request.</p></article><article><h3>Point-to-point</h3><p>One clear route, with the time and party details your operator needs.</p></article><article><h3>Hourly & group charters</h3><p>Multiple stops, estimated hours, and appropriate vehicle recommendations.</p></article></div></section>
 <section id="fleet" className="section dark"><p className="eyebrow">FLEET</p><h2>Configured for the journey.</h2><p>Vehicle capacities and amenities are operator-configurable assumptions, not guaranteed promises.</p><div className="cards"><article><h3>Executive sedan</h3><p>Illustrative 3-passenger capacity.</p></article><article><h3>Premium SUV</h3><p>Illustrative 6-passenger capacity.</p></article><article><h3>Executive Sprinter</h3><p>Illustrative 14-passenger capacity.</p></article><article><h3>Motorcoach</h3><p>Illustrative 56-passenger capacity.</p></article></div></section>
 </main>
 <footer><span>Transportation requests are not confirmed until dispatch confirms them.</span></footer>
 </>;
}
