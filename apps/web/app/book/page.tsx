"use client";
import {useMemo,useState,useRef,useEffect}from"react";
import Link from"next/link";
import {Brand} from "../brand";
import {exampleFleet,recommendVehicle,suitableVehicles,tripSummary,bookingSchema,parseLocalTime,parseStopsDraft,type BookingInput}from"@vip/shared";
const API=process.env.NEXT_PUBLIC_API_URL||"http://localhost:3001";
const demoMode=process.env.NEXT_PUBLIC_DEMO_MODE==="true";
const initial:BookingInput={service:"TRANSFER",pickup:"",destination:"",flightNumber:"",pickupLocal:"",timezone:"America/Los_Angeles",endLocal:"",stops:[],passengers:1,luggage:0,vehicleId:"sedan",contactName:"",phone:"",email:"",company:"",notes:""};
export default function Book(){
 const [data,setData]=useState(initial);const [stopsDraft,setStopsDraft]=useState("");const [step,setStep]=useState(1);const [error,setError]=useState("");const [busy,setBusy]=useState(false);const [reference,setReference]=useState("");const [emailStatus,setEmailStatus]=useState("");
 const heading=useRef<HTMLHeadingElement>(null);
 const previousStep=useRef(step);
 useEffect(()=>{
  if(previousStep.current!==step){
   heading.current?.focus({preventScroll:true});
   window.scrollTo(0,0);
   previousStep.current=step;
  }
 },[step]);
 const recommendation=useMemo(()=>recommendVehicle(exampleFleet,data.passengers,data.luggage),[data.passengers,data.luggage]);
 const vehicles=suitableVehicles(exampleFleet,data.passengers,data.luggage);
 const vehicle=data.vehicleId?exampleFleet.find(v=>v.id===data.vehicleId):undefined;
 function change(name:keyof BookingInput,value:string|number|string[]){setData(v=>({...v,[name]:value,vehicleId:name==="passengers"||name==="luggage"?recommendVehicle(exampleFleet,name==="passengers"?Number(value):v.passengers,name==="luggage"?Number(value):v.luggage)?.id||"":v.vehicleId}));}
 async function submit(){
  if(demoMode){setError("Visual preview only: the API is disconnected, so no request was submitted.");return;}
  setBusy(true);setError("");
  try{
   const body=bookingSchema.parse({...data,passengers:Number(data.passengers),luggage:Number(data.luggage)});
   parseLocalTime(body.pickupLocal,body.timezone);
   const response=await fetch(`${API}/api/bookings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const result=await response.json();if(!response.ok)throw new Error(result.error||"Unable to submit");
   setEmailStatus(result.notificationStatus==="SENT"?"A request receipt email was sent.":"We could not confirm email delivery; dispatch will need to follow up.");
   setReference(result.reference);
  }catch(e){setError(e instanceof Error?e.message:"Please check your information");}finally{setBusy(false)}
 }
 if(reference)return <main className="booking"><section className="confirmation"><p className="eyebrow">REQUEST RECEIVED</p><h1>{reference}</h1><p>This is a transportation request, not a confirmed booking. Dispatch will review availability and send a quote.</p><p role="status">{emailStatus}</p><Link className="primary" href="/">Return home</Link></section></main>;
 const summary=vehicle?(()=>{try{return tripSummary(data,vehicle)}catch{return []}})():[];
 return <main className="booking">{demoMode&&<aside className="previewBanner" role="note">Visual preview only — submissions are disabled. Please use sample details.</aside>}<header><Brand/><Link href="/">Back to home</Link></header><section className="formShell">
 <aside><p className="eyebrow">Request · {step} of 2</p><h1 ref={heading} tabIndex={-1}>{step===1?"Where are we going?":"Review your journey"}</h1><p className="statusNote">Dispatch checks availability and provides a quote. A request is not a confirmed booking.</p></aside>
 <form onSubmit={e=>{e.preventDefault();step===1?setStep(2):submit()}}>
 {step===1?<div className="fields">
 <fieldset><legend>Trip type</legend><div className="grid"><label><input name="service" type="radio" checked={data.service==="TRANSFER"} onChange={()=>{setStopsDraft("");setData(v=>({...v,service:"TRANSFER",endLocal:"",stops:[]}))}}/> Transfer / point-to-point</label><label><input name="service" type="radio" checked={data.service==="CHARTER"} onChange={()=>setData(v=>({...v,service:"CHARTER",flightNumber:""}))}/> Hourly / group charter</label></div></fieldset>
 <label>Pickup<input required value={data.pickup} onChange={e=>change("pickup",e.target.value)} placeholder="Address or airport"/></label>
 <label>{data.service==="CHARTER"?"Starting and return destination":"Destination"}<input required value={data.destination} onChange={e=>change("destination",e.target.value)} placeholder="Destination address"/></label>
 {data.service==="TRANSFER"&&<label>Flight number (optional)<input value={data.flightNumber} onChange={e=>change("flightNumber",e.target.value)} placeholder="UA1420"/></label>}
 <label>Departure date and time<input required type="datetime-local" value={data.pickupLocal} onChange={e=>change("pickupLocal",e.target.value)}/></label>
 <label>Pickup timezone<select value={data.timezone} onChange={e=>change("timezone",e.target.value)}><option>America/Los_Angeles</option><option>America/Denver</option><option>America/Chicago</option><option>America/New_York</option></select></label>
 {data.service==="CHARTER"&&<><label>Estimated end date and time<input required type="datetime-local" value={data.endLocal} onChange={e=>change("endLocal",e.target.value)}/></label><label>Itinerary stops<textarea value={stopsDraft} onChange={e=>{setStopsDraft(e.target.value);change("stops",parseStopsDraft(e.target.value))}} placeholder={"Winery 1\nWinery 2"}/></label></>}
 <h2>Party & vehicle</h2>
 <div className="grid"><label>Passengers<input required type="number" min="1" max="100" value={data.passengers} onChange={e=>change("passengers",Number(e.target.value))}/></label><label>Large bags<input required type="number" min="0" max="100" value={data.luggage} onChange={e=>change("luggage",Number(e.target.value))}/></label></div>
 <label>Vehicle<select value={data.vehicleId} onChange={e=>change("vehicleId",e.target.value)}>{vehicles.length?vehicles.map(v=><option key={v.id} value={v.id}>{v.name}{recommendation?.id===v.id?" — recommended":""}</option>):<option value="">No configured vehicle fits</option>}</select></label>
 <p className="assumption">{`Recommended: ${recommendation?.name||"No suitable configured vehicle"}. `}Illustrative capacities only. Operator must configure vehicles and amenities.</p>
 <h2>Contact details</h2>
 <label>Contact name<input required value={data.contactName} onChange={e=>change("contactName",e.target.value)}/></label>
 <div className="grid"><label>Phone<input required value={data.phone} onChange={e=>change("phone",e.target.value)} placeholder="+1 ..."/></label><label>Email<input required type="email" value={data.email} onChange={e=>change("email",e.target.value)}/></label></div>
 <label>Company (optional)<input value={data.company} onChange={e=>change("company",e.target.value)}/></label><label>Notes (optional)<textarea value={data.notes} onChange={e=>change("notes",e.target.value)}/></label>
 </div>:<div className="summary" aria-live="polite">{summary.map((row,i)=><p key={i}>{row}</p>)}</div>}
 {error&&<p className="error" role="alert">{error}</p>}
 {step===2&&demoMode&&<p className="assumption">Preview only. No request will be sent.</p>}
 <div className="actions">{step===2&&<button type="button" className="secondary" onClick={()=>setStep(1)}>Back</button>}<button className="primary" disabled={busy||!vehicle||vehicles.length===0||(step===2&&demoMode)} type="submit">{busy?"Submitting…":step===1?"Review summary":"Submit request"}</button></div>
 </form></section></main>
}
