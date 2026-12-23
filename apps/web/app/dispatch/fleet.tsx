"use client";

import {useState} from "react";
import {phases,phaseLabels,preferenceSummary,type DispatchBooking} from "@vip/shared";
import {Brand} from "../brand";
import {request} from "../api";
import {Conversation} from "../conversation";
import {usePreview} from "../preview";

type FleetAction={action:"assign"; chauffeur:string;vehicleCode:string}|{action:"advance";phase:typeof phases[number]};

export function FleetTools({ride,reload}:{ride:DispatchBooking;reload?:()=>Promise<void>}){
  const preview=usePreview();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const next=phases[phases.indexOf(ride.phase)+1];
  const closed=ride.status==="CANCELLED"||ride.status==="COMPLETED";
  async function save(change:FleetAction|{text:string}){
    setBusy(true);setError("");
    let saved=false;
    try{
      if(preview){
        if("text" in change)preview.setRide({...ride,messages:[...ride.messages,{sender:"DISPATCH",text:change.text,createdAt:new Date().toISOString()}]});
        else if(change.action==="advance")preview.setRide({...ride,phase:change.phase});
        else preview.setRide({...ride,chauffeur:change.chauffeur,vehicleCode:change.vehicleCode});
      }else{
        const message="text" in change;
        await request(`admin/bookings/${ride.id}/${message?"message":"dispatch"}`,"POST",message?change:{...change,version:ride.version});
        saved=true;
        await reload?.();
      }
      return true;
    }catch(e){
      setError(saved?"Saved. Refresh before continuing.":e instanceof Error?e.message:"Update failed.");
      return saved;
    }finally{setBusy(false)}
  }
  return <div className="fleetTools fields">
    {preferenceSummary(ride.input).map(row=><p key={row}>{row}</p>)}
    {ride.status==="CONFIRMED"&&<>
      <h3>{phaseLabels[ride.phase]}</h3>
      {ride.chauffeur&&<p>Chauffeur: {ride.chauffeur} · Unit: {ride.vehicleCode}</p>}
      {ride.phase==="SCHEDULED"&&<form className="fields" onSubmit={e=>{
        e.preventDefault();const fields=new FormData(e.currentTarget);
        void save({action:"assign",chauffeur:String(fields.get("chauffeur")).trim(),vehicleCode:String(fields.get("unit")).trim()});
      }}>
        <div className="grid">
          <label>Chauffeur display name<input name="chauffeur" required pattern=".*\S.*" maxLength={60} defaultValue={ride.chauffeur??(preview?"Demo chauffeur":"")}/></label>
          <label>Vehicle ID (private)<input name="unit" required pattern=".*\S.*" maxLength={60} defaultValue={ride.vehicleCode??(preview?"DEMO-01":"")}/></label>
        </div>
        <button disabled={busy} className="primary">Assign vehicle & chauffeur</button>
      </form>}
      {ride.chauffeur&&next&&<button className="primary" disabled={busy} onClick={()=>save({action:"advance",phase:next})}>Mark: {phaseLabels[next]}</button>}
    </>}
    {ride.rating&&<p>Chauffeur rating: {ride.rating}/5 · Simulated tip: {ride.tipPercent}% · No charge</p>}
    <Conversation messages={ride.messages??[]} busy={busy} send={closed?undefined:text=>save({text})}/>
    {error&&<p role="alert" className="error">{error}</p>}
  </div>;
}

export function SampleDesk({close}:{close:()=>void}){
  const preview=usePreview();
  const [available,setAvailable]=useState(false);
  if(!preview)return null;
  const {ride,setRide}=preview;
  return <main className="booking">
    <header><Brand/><button className="primary" onClick={close}>My trip →</button></header>
    <div className="tripDesk">
      <section className="fields">
        <p className="eyebrow">Fleet desk · Simulation</p>
        <h1>Dispatch</h1>
        <p role="note">Fictional trip on this device. No real assignment or email. Reload to reset.</p>
        <strong role="status">{ride.status}</strong>
        <p>{ride.input.pickup} → {ride.input.destination}</p>
        <p>{ride.input.pickupLocal.replace("T"," ")} · {ride.input.timezone}</p>
        <p>{ride.vehicle.name} · {ride.input.passengers} passengers · {ride.input.luggage} bags</p>
        {ride.quoteCents!==null&&<p>Sample quote: ${(ride.quoteCents/100).toFixed(2)} USD</p>}
        {ride.status==="REQUESTED"&&<form className="fields" onSubmit={e=>{
          e.preventDefault();
          const quoteCents=Math.round(Number(new FormData(e.currentTarget).get("quote"))*100);
          setRide({...ride,quoteCents,status:"QUOTED"});
        }}>
          <label>Sample quote (USD)<input type="number" name="quote" defaultValue="180" min="0" max="1000000" step=".01" required/></label>
          <button className="primary">Save quote</button>
        </form>}
        {ride.status==="QUOTED"&&<>
          <label className="check"><input type="checkbox" checked={available} onChange={e=>setAvailable(e.target.checked)}/>Simulate partner availability check</label>
          <button className="primary" disabled={!available} onClick={()=>setRide({...ride,status:"CONFIRMED",availabilityCheckedAt:new Date().toISOString()})}>Confirm sample trip</button>
        </>}
        {ride.status==="CONFIRMED"&&ride.phase==="ONBOARD"&&<button className="primary" onClick={()=>setRide({...ride,status:"COMPLETED"})}>Complete sample trip</button>}
        {!["CANCELLED","COMPLETED"].includes(ride.status)&&<button className="option" onClick={()=>setRide({...ride,status:"CANCELLED"})}>Cancel sample trip</button>}
        <button className="option" onClick={close}>Return to guest view →</button>
      </section>
      <section className="deskPanel"><p className="eyebrow">Concierge</p><FleetTools ride={ride}/></section>
    </div>
  </main>;
}
