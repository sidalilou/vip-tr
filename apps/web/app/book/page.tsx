"use client";
import {useMemo,useState,useRef,useEffect}from"react";
import Link from"next/link";
import {Brand} from "../brand";
import {exampleFleet,recommendVehicle,suitableVehicles,tripSummary,reviewBooking,changeService,rideRequests,charterEnd,parseStopsDraft,tripTypes,type BookingInput}from"@vip/shared";
import {Address} from "./address";
import {API,demoMode} from "../api";
import {previewRide,sample,usePreview} from "../preview";
import {useRouter} from "next/navigation";
const initial:BookingInput={service:"TRANSFER",pickup:"",destination:"",flightNumber:"",pickupLocal:"",timezone:"America/Los_Angeles",endLocal:"",stops:[],passengers:1,luggage:0,vehicleId:"sedan",contactName:"",phone:"",email:"",company:"",notes:""};
export default function Book(){
 const preview=usePreview();
 const router=useRouter();
 const [data,setData]=useState(initial);const [stopsDraft,setStopsDraft]=useState("");const [step,setStep]=useState(1);const [error,setError]=useState("");const [busy,setBusy]=useState(false);const [reference,setReference]=useState("");const [emailStatus,setEmailStatus]=useState("");
 const [stop,setStop]=useState("");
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
 function change<K extends keyof BookingInput>(name:K,value:BookingInput[K]){setData(v=>{
  const next={...v,[name]:value};
  if(name==="passengers"||name==="luggage")next.vehicleId=recommendVehicle(exampleFleet,next.passengers,next.luggage)?.id||"";
  return next;
 })}
 function review(){
  try{
   const draft=[stopsDraft,stop].filter(Boolean).join("\n");
   const {input}=reviewBooking({...data,stops:parseStopsDraft(draft)},exampleFleet);
   setStopsDraft(draft);setStop("");
   setData(input);setError("");setStep(2);
  }catch(e){setError(e instanceof Error?e.message:"Please check your trip details.")}
 }
 async function submit(){
  if(preview){preview.setRide(previewRide(data));router.push("/trips");return;}
  if(demoMode){setError("Preview unavailable. No request was sent.");return;}
  setBusy(true);setError("");
  try{
   const {input:body}=reviewBooking(data,exampleFleet);
   const response=await fetch(`${API}/api/bookings`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const result=await response.json();if(!response.ok)throw new Error(result.error||"Unable to submit");
   setEmailStatus(result.notificationStatus==="SENT"?"A request receipt email was sent.":"We could not confirm email delivery; dispatch will need to follow up.");
   setReference(result.reference);
  }catch(e){setError(e instanceof Error?e.message:"Please check your information");}finally{setBusy(false)}
 }
 if(reference)return <main className="booking"><section className="confirmation"><p className="eyebrow">REQUEST RECEIVED</p><h1>{reference}</h1><p>This is a transportation request, not a confirmed booking. Dispatch will review availability and send a quote.</p><p role="status">{emailStatus}</p><p>Save this private reference. Anyone with it can view your trip and quote.</p><Link className="primary" href="/trips">Check my trip</Link></section></main>;
 const summary=step===2&&vehicle?tripSummary(data,vehicle):[];
 const {airport,passenger}=data;
 return <main className="booking">{demoMode&&<aside className="previewBanner" role="note">Private demo · Use sample details only. No request is sent.</aside>}<header><Brand/><Link href="/">Back to home</Link></header><section className="formShell">
 <aside><p className="eyebrow">Request · {step} of 2</p><h1 ref={heading} tabIndex={-1}>{step===1?"Where are we going?":"Review your journey"}</h1><p className="statusNote">Dispatch checks availability and provides a quote. A request is not a confirmed booking.</p></aside>
 <form onSubmit={e=>{e.preventDefault();step===1?review():submit()}}>
 {step===1?<div className="fields">
 {preview&&<button type="button" className="option" onClick={()=>{setData(sample);setStopsDraft("");setStop("");setError("")}}>Try the SFO example · Fill in one tap</button>}
 <fieldset><legend>Trip type</legend><div className="choices">
 {(["TRANSFER","AIRPORT","CHARTER"] as const).map(service=><label key={service}><input name="service" type="radio" checked={data.service===service} onChange={()=>setData(v=>changeService(v,service))}/>{tripTypes[service]}</label>)}
 </div></fieldset>
 {!demoMode&&<small className="assumption">Address suggestions use Azure Maps when enabled. You can also type your own address.</small>}
 <Address label="Pickup" value={data.pickup} onChange={value=>change("pickup",value)} placeholder="Address or airport"/>
 <Address label={data.service==="CHARTER"?"Final destination":"Destination"} value={data.destination} onChange={value=>change("destination",value)} placeholder="Destination address"/>
 {data.service==="CHARTER"&&<button className="option" type="button" disabled={!data.pickup} onClick={()=>change("destination",data.pickup)}>Return to pickup address</button>}
 <details className="extras" open={data.service==="CHARTER"||!!stopsDraft||!!stop}>
 <summary>Add stops{data.stops.length?` (${data.stops.length})`:""}</summary>
 <Address required={false} label="Find a stop" placeholder="Address or place" value={stop} onChange={setStop}/>
 <button type="button" className="option" disabled={!stop.trim()||data.stops.length>=12} onClick={()=>{
  const draft=[stopsDraft,stop.trim()].filter(Boolean).join("\n");
  setStopsDraft(draft);setStop("");change("stops",parseStopsDraft(draft));
 }}>Add stop</button>
 <label>Itinerary stops (one per line)<textarea value={stopsDraft} onChange={e=>{setStopsDraft(e.target.value);change("stops",parseStopsDraft(e.target.value))}} placeholder={"First stop\nSecond stop"}/></label>
 </details>
 {airport&&<label>Airline<input required maxLength={80} value={airport.airline} onChange={e=>change("airport",{...airport,airline:e.target.value})}/></label>}
 {data.service!=="CHARTER"&&<label>Flight number{!airport&&" (optional)"}<input required={!!airport} value={data.flightNumber} onChange={e=>change("flightNumber",e.target.value)} placeholder="UA1420"/></label>}
 {airport&&<>
 <label>Minutes after scheduled arrival<input type="number" required min={0} max={360} value={airport.offsetMinutes} onChange={e=>change("airport",{...airport,offsetMinutes:Number(e.target.value)})}/></label>
 <label className="check"><input type="checkbox" checked={airport.meetAndGreet} onChange={e=>change("airport",{...airport,meetAndGreet:e.target.checked})}/>Request meet & greet</label>
 <p className="assumption">Enter the pickup time including this buffer. Dispatch reviews flight details manually.</p>
 </>}
 <label>{airport?"Pickup date and time":"Departure date and time"}<input required type="datetime-local" value={data.pickupLocal} onChange={e=>change("pickupLocal",e.target.value)}/></label>
 <label>Pickup timezone<select value={data.timezone} onChange={e=>change("timezone",e.target.value)}><option value="America/Los_Angeles">Pacific · Los Angeles</option><option value="America/Denver">Mountain · Denver</option><option value="America/Chicago">Central · Chicago</option><option value="America/New_York">Eastern · New York</option></select></label>
 {data.service==="CHARTER"&&<>
 <div className="choices">{[2,4,8,10].map(hours=><button className="option" type="button" key={hours} disabled={!data.pickupLocal} onClick={()=>{
  try{change("endLocal",charterEnd(data.pickupLocal,data.timezone,hours));setError("")}
  catch(e){setError(e instanceof Error?e.message:"Check departure time.")}
 }}>+{hours} hours</button>)}</div>
 <label>Estimated end date and time<input required type="datetime-local" value={data.endLocal} onChange={e=>change("endLocal",e.target.value)}/></label></>}
 <h2>Party & vehicle</h2>
 <div className="grid"><label>Passengers<input required type="number" min="1" max="100" value={data.passengers} onChange={e=>change("passengers",Number(e.target.value))}/></label><label>Large bags<input required type="number" min="0" max="100" value={data.luggage} onChange={e=>change("luggage",Number(e.target.value))}/></label></div>
 <label>Vehicle<select value={data.vehicleId} onChange={e=>change("vehicleId",e.target.value)}>{vehicles.length?vehicles.map(v=><option key={v.id} value={v.id}>{v.name}{recommendation?.id===v.id?" — recommended":""}</option>):<option value="">No configured vehicle fits</option>}</select></label>
 <p className="assumption">{vehicle&&`${vehicle.passengers} seats · ${vehicle.largeBags} large bags. ${vehicle.amenities.join(" · ")} `}Illustrative only. Capacity and amenities require operator approval.</p>
 <details className="extras"><summary>Personalize your ride</summary>
 <p>Requests are subject to availability and the dispatch quote.</p>
 {rideRequests.map(item=><label key={item} className="check"><input type="checkbox" checked={data.requests?.includes(item)??false} onChange={e=>change("requests",e.target.checked?[...data.requests??[],item]:data.requests?.filter(r=>r!==item))}/>{item}</label>)}
 <label>Cabin temperature<select value={data.temperature??""} onChange={e=>change("temperature",(["Cool","Moderate","Warm"] as const).find(v=>v===e.target.value))}><option value="">No preference</option><option>Cool</option><option>Moderate</option><option>Warm</option></select></label>
 </details>
 <h2>Contact details</h2>
 <label>Contact name<input autoComplete={demoMode?"off":"name"} required value={data.contactName} onChange={e=>change("contactName",e.target.value)}/></label>
 <div className="grid"><label>Phone<input type="tel" autoComplete={demoMode?"off":"tel"} required value={data.phone} onChange={e=>change("phone",e.target.value)} placeholder="+1 ..."/></label><label>Email<input required type="email" autoComplete={demoMode?"off":"email"} value={data.email} onChange={e=>change("email",e.target.value)}/></label></div>
 <details className="extras" open={!!passenger||!!data.company||!!data.notes}><summary>Passenger, company or notes</summary>
 <label className="check"><input type="checkbox" checked={!!passenger} onChange={e=>change("passenger",e.target.checked?{name:"",phone:""}:undefined)}/>Book for someone else</label>
 {passenger&&<div className="grid"><label>Passenger name<input required value={passenger.name} onChange={e=>change("passenger",{...passenger,name:e.target.value})}/></label><label>Passenger phone<input type="tel" required value={passenger.phone} onChange={e=>change("passenger",{...passenger,phone:e.target.value})}/></label></div>}
 <label>Company (optional)<input value={data.company} onChange={e=>change("company",e.target.value)}/></label><label>Notes (optional)<textarea placeholder="Luggage assistance, seat requirements or itinerary notes" value={data.notes} onChange={e=>change("notes",e.target.value)}/></label>
 </details>
 </div>:<div className="summary" aria-live="polite">{summary.map((row,i)=><p key={i}>{row}</p>)}</div>}
 {error&&<p className="error" role="alert">{error}</p>}
 {step===2&&demoMode&&<p className="assumption">Preview only. No request will be sent.</p>}
 <div className="actions">{step===2&&<button type="button" className="secondary" disabled={busy} onClick={()=>{setError("");setStep(1)}}>Back</button>}<button className="primary" disabled={busy||!vehicle||vehicles.length===0} type="submit">{busy?"Submitting…":step===1?"Review summary":demoMode?"Simulate request":"Submit request"}</button></div>
 </form></section></main>
}
