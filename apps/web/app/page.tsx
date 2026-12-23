"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { exampleFleet, fleetAssumption } from "@vip/shared";
import { Arrow, Brand } from "./brand";
import { Install } from "./install";
import "./home.css";

const services = [
  ["Airport transfers", "Include your flight number, terminal and destination in a single request."],
  ["Point-to-point", "From a hotel lobby to a dinner reservation, choose your pickup time and both addresses."],
  ["Hourly & group charters", "Map out a day with multiple stops, an estimated return time and room for your group."],
];

const profiles: Record<string, string> = {
  sedan: "M5 51v-9q1-6 42-10l31-17q8-4 47-2l39 18 26 5 4 15H5M55 32l26-14h39l31 13zM99 18v14",
  suv: "M5 51V37l11-5 30-4 25-17 94 1 22 17 6 3v19H5M56 28l19-13h85l13 13zM99 15v13m37-13v13",
  sprinter: "M5 51V35l22-6L46 6q3-4 17-4h119q10 0 10 10v39H5M35 29 52 8h13v21zM74 8h108v21H74zM110 8v21m35-21v21",
  motorcoach: "M4 51V22Q4 2 21 2h165q8 0 8 8v41H4M10 30l3-17q1-5 9-5h10v22zM40 8h147v20H40zM69 8v20m30-20v20m30-20v20m30-20v20M48 36h88",
};

export default function Home() {
  const [night, setNight] = useState(false);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);

  return (
    <>
      <main>
        <section id="top" className={`hero${night ? " night" : ""}`} aria-labelledby="welcome">
          <div className="landscape" aria-hidden="true">
            <div className="bay" />
            <div className="sedan" />
          </div>
          <header className="nav" onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
          }} onKeyDown={event => {
            if (event.key === "Escape" && open) {
              setOpen(false);
              menu.current?.focus();
            }
          }}>
            <Brand />
            <button ref={menu} className="menuToggle" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>
              {open ? "Close" : "Menu"}
              <svg width="21" height="18" viewBox="0 0 21 18" stroke="currentColor" aria-hidden="true">
                <path d={open ? "M3 2l15 14M3 16 18 2" : "M0 5h21M0 13h21"} />
              </svg>
            </button>
            <nav id="navigation" aria-label="Main" className={open ? "expanded" : ""} onClick={() => setOpen(false)}>
              <a href="#services">Services</a>
              <a href="#fleet">Fleet</a>
              <Link href="/trips">My trip</Link>
            </nav>
            <Link className="navCta" href="/book">Request a ride <Arrow /></Link>
          </header>
          <div className="introduction">
            <p className="eyebrow">Private transportation</p>
            <h1 id="welcome">Your journey,<br/><em>elevated.</em></h1>
            <p className="lede">Private airport transfers, city rides and group charters, planned around your schedule.</p>
            <Link className="primary" href="/book">Plan your journey <Arrow /></Link>
            {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
              <aside className="preview" role="note">Interactive demo · No real reservations. <Link href="/trips">Explore a sample trip</Link></aside>
            )}
          </div>
          <div className="sceneBar">
            <a href="#services"><Arrow /> Explore services</a>
            <button aria-pressed={night} onClick={() => setNight(!night)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M21 14A9.5 9.5 0 0 1 10 3 9.2 9.2 0 1 0 21 14Z"/>
              </svg>
              Night view <span />
            </button>
          </div>
        </section>

        <section id="services" className="section services">
          <div className="arrival" aria-hidden="true" />
          <div>
            <p className="eyebrow">Services</p>
            <h2>From touchdown<br/>to <em>your doorstep.</em></h2>
            {services.map(([title, description], index) => (
              <article key={title}>
                <span aria-hidden="true">0{index + 1}</span>
                <div><h3>{title}</h3><p>{description}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section id="fleet" className="section fleet">
          <p className="eyebrow">The fleet</p>
          <h2>Room for <em>everyone.</em></h2>
          <div className="vehicles">
            {exampleFleet.map(vehicle => (
              <article key={vehicle.id}>
                <svg viewBox="0 0 200 66" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                  <path d={profiles[vehicle.id]} />
                  {[36, 161].map(x => (
                    <g key={x}>
                      <circle cx={x} cy="51" r="12" fill="var(--ink)" />
                      <circle cx={x} cy="51" r="5" />
                    </g>
                  ))}
                </svg>
                <h3>{vehicle.name}</h3>
                <p>{vehicle.passengers} passengers <span>{vehicle.largeBags} large bags</span></p>
              </article>
            ))}
          </div>
          <p className="assumption">{fleetAssumption}</p>
        </section>

        <section id="process" className="section process">
          <p className="eyebrow">How it works</p>
          <h2>Plan a <em>private ride.</em></h2>
          <p>Send your itinerary as a guest. Dispatch checks availability and provides a quote. Your ride is only booked once dispatch confirms it.</p>
          <Link className="primary" href="/book">Start a request <Arrow /></Link>
          <Install />
        </section>
      </main>
      <footer><Brand />{process.env.NEXT_PUBLIC_DEMO_MODE==="true"?<Link href="/trips">Trip simulator</Link>:<Link href="/dispatch">Fleet desk</Link>}<a href="#top">Back to top ↑</a></footer>
    </>
  );
}
