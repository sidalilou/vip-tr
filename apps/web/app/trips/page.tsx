"use client";

import Link from "next/link";
import {useState} from "react";
import {parseLocalTime,phaseLabels,tipOptions,type GuestTrip} from "@vip/shared";
import {Brand} from "../brand";
import {demoMode,request} from "../api";
import {Conversation} from "../conversation";
import {RouteDemo} from "./route-demo";
import {usePreview} from "../preview";
import {SampleDesk} from "../dispatch/fleet";

export default function Trips(){
  const [reference,setReference]=useState("");
  const [email,setEmail]=useState("");
  const preview=usePreview();
  const [tour,setTour]=useState(false);
  const [liveTrip,setTrip]=useState<GuestTrip>();
  const trip=preview?.ride??liveTrip;
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function run(action?: "message"|"feedback",payload?:{text?:string;rating?:number;tipPercent?:number}){
    if(preview){
      const {ride,setRide}=preview;
      if(action==="message"&&payload?.text)setRide({...ride,messages:[...ride.messages,{text:payload.text,sender:"GUEST",createdAt:new Date().toISOString()}]});
      if(action==="feedback"&&ride.status==="COMPLETED"&&payload?.rating)setRide({...ride,rating:payload.rating,tipPercent:payload.tipPercent??0});
      return true;
    }
    setBusy(true);setError("");
    const identity={reference:reference.trim(),email:email.trim()};
    let saved=false;
    try{
      if(action){
        await request(`trips/${action}`,"POST",{...identity,...payload});
        saved=true;
      }
      setTrip(await request<GuestTrip>("trips/lookup","POST",identity));
      return true;
    }catch(e){
      setError(saved?"Saved. Refresh the trip to see the latest details.":e instanceof Error?e.message:"Trip unavailable.");
      return saved;
    }finally{setBusy(false)}
  }
  if(preview&&tour)return <SampleDesk close={()=>{setTour(false);window.scrollTo(0,0)}}/>;
  return <main className="booking">
    <header><Brand/><Link href="/book">Request a ride</Link></header>
    <div className="tripDesk">
      <section className="fields">
        <p className="eyebrow">Guest access</p><h1>My trip</h1>
        {demoMode&&<p className="previewBanner" role="note">Simulation only. Messages stay in this tab. Reload to reset.</p>}
        {!trip?<form className="fields" onSubmit={e=>{e.preventDefault();void run()}}>
            <label>Private reference<input required disabled={busy} autoComplete="off" value={reference} placeholder="VIP-…" onChange={e=>setReference(e.target.value)}/></label>
            <label>Booking email<input type="email" required disabled={busy} value={email} onChange={e=>setEmail(e.target.value)}/></label>
            <button className="primary" disabled={busy}>{busy?"Looking up…":"View trip"}</button>
          </form>:<>
            <div className="itinerary" aria-live="polite">
              <strong>{trip.status==="CONFIRMED"?`Confirmed · ${phaseLabels[trip.phase]}`:trip.status}</strong>
              {["REQUESTED","QUOTED"].includes(trip.status)&&<p>Not confirmed. Dispatch must verify availability.</p>}
              <p className="routeLine">{trip.input.pickup}</p>
              <p className="routeLine">{trip.input.destination}</p>
              <p className="factLine">{parseLocalTime(trip.input.pickupLocal,trip.input.timezone).toFormat("ccc, LLL d, yyyy · h:mm a ZZZZ")}</p>
              <p>{trip.vehicle.name}{trip.chauffeur&&` · Chauffeur: ${trip.chauffeur}`}</p>
              <p>{trip.quoteCents===null?"Quote pending":`Quote: ${(trip.quoteCents/100).toFixed(2)} ${trip.currency}`}</p>
            </div>
            <a href="#sample-map" className="jump">View sample route on the map ↓</a>
            {preview?<button className="primary" onClick={()=>{setTour(true);window.scrollTo(0,0)}}>Simulate fleet desk →</button>:<div className="choices">
              <button className="option" disabled={busy} onClick={()=>run()}>Refresh trip</button>
              <button className="option" disabled={busy} onClick={()=>{setTrip(undefined);setEmail("");setReference("");setError("")}}>Close trip</button>
            </div>}
            <Conversation messages={trip.messages} busy={busy} send={["CANCELLED","COMPLETED"].includes(trip.status)?undefined:text=>run("message",{text})}/>
            {trip.status==="COMPLETED"&&(trip.rating?<p role="status">Rating: {trip.rating}/5 · Simulated tip: {trip.tipPercent}%. No charge.</p>:
              <form className="fields" onSubmit={e=>{
                e.preventDefault();const values=new FormData(e.currentTarget);
                void run("feedback",{rating:Number(values.get("rating")),tipPercent:Number(values.get("tip"))});
              }}>
                <label>Rate the chauffeur<select name="rating" required defaultValue=""><option value="">Select rating</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n}/5</option>)}</select></label>
                <label>Simulated tip (no charge)<select name="tip">{tipOptions.map(n=><option key={n} value={n}>{n}%</option>)}</select></label>
                <button disabled={busy} className="primary">Send feedback</button>
              </form>)}
          </>}
        {error&&<p role="alert" className="error">{error}</p>}
      </section>
      <RouteDemo/>
    </div>
  </main>;
}
