"use client";
import {useState}from"react";
import {phaseLabels,type DispatchBooking,type BookingStatus}from"@vip/shared";
import {demoMode,request} from "../api";
import {FleetTools,SampleDesk} from "./fleet";
import {Brand} from "../brand";
import {useRouter} from "next/navigation";
export default function Dispatch(){
 const [password,setPassword]=useState("");const [authed,setAuthed]=useState(false);const [bookings,setBookings]=useState<DispatchBooking[]>([]);const [selected,setSelected]=useState<DispatchBooking|null>(null);const [filter,setFilter]=useState("");const [error,setError]=useState("");const [availabilityChecked,setAvailabilityChecked]=useState(false);
 const router=useRouter();
 const [busy,setBusy]=useState(false);
 function clearSession(){setSelected(null);setBookings([]);setPassword("");setAuthed(false);setFilter("")}
 async function run(action:()=>Promise<void>){
  setBusy(true);setError("");
  try{await action()}catch(e){
   if(e instanceof Error&&e.message==="Authentication required")clearSession();
   setError(e instanceof Error?e.message:"Request failed. Refresh before retrying.");
  }finally{setBusy(false)}
 }
 async function load(status=filter){
  const list=await request<DispatchBooking[]>(`admin/bookings${status?`?status=${status}`:""}`);
  setBookings(list);setFilter(status);
 }
 async function open(id:string){
  const booking=await request<DispatchBooking>(`admin/bookings/${id}`);
  setSelected(booking);setAvailabilityChecked(Boolean(booking.availabilityCheckedAt));
 }
 async function refresh(id:string){await open(id);await load()}
 function login(e:React.FormEvent){
  e.preventDefault();
  void run(async()=>{await request("admin/login","POST",{password});setPassword("");setAuthed(true);await load()});
 }
 function update(body:{status?:BookingStatus;quoteCents?:number;internalNotes?:string;availabilityChecked?:boolean}){
  if(!selected)return;
  void run(async()=>{
   await request(`admin/bookings/${selected.id}`,"PATCH",{version:selected.version,...body});
   await refresh(selected.id);
  });
 }
 if(demoMode)return <SampleDesk close={()=>router.push("/trips")}/>;
 if(!authed)return <main className="dispatchLogin"><Brand/><form onSubmit={login}><h1>Dispatch login</h1>{error&&<p role="alert" className="error">{error}</p>}<label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary" disabled={busy}>Sign in</button></form></main>;
 return <main className="dispatch" aria-busy={busy}><aside><h1>Fleet desk</h1>
 <div className="choices"><button disabled={busy} className="option" onClick={()=>run(()=>load())}>Refresh list</button>
 <button className="option" disabled={busy} onClick={()=>run(async()=>{await request("admin/logout","POST");clearSession()})}>Sign out</button></div>
 <p>{bookings.length} trips · {bookings.filter(b=>b.status==="CONFIRMED"&&!b.chauffeur).length} awaiting assignment</p>
 <label>Status<select disabled={busy} value={filter} onChange={e=>run(()=>load(e.target.value))}><option value="">All</option>{["REQUESTED","QUOTED","CONFIRMED","CANCELLED","COMPLETED"].map(s=><option key={s}>{s}</option>)}</select></label>
 <div className="requestList">{bookings.map(b=><button key={b.id} disabled={busy} aria-pressed={selected?.id===b.id} onClick={()=>run(()=>open(b.id))}><strong>{b.reference}</strong><span>{b.status==="CONFIRMED"?phaseLabels[b.phase]:b.status}</span><small>{b.input.pickup} · {b.vehicle.name}</small>{b.chauffeur&&<small>{b.chauffeur} · {b.vehicleCode}</small>}</button>)}</div></aside>
 <section className="dispatchDetail">{selected?<><h2>{selected.reference}</h2><p><strong>Status:</strong> {selected.status}</p><p><strong>Service:</strong> {selected.input.service}</p><p><strong>Route:</strong> {selected.input.pickup} → {selected.input.destination}</p><p><strong>Pickup:</strong> {selected.input.pickupLocal} ({selected.input.timezone})</p>{selected.input.flightNumber&&<p><strong>Flight:</strong> {selected.input.flightNumber}</p>}{selected.input.endLocal&&<p><strong>Estimated end:</strong> {selected.input.endLocal} ({selected.input.timezone})</p>}{selected.input.stops.length>0&&<div><strong>Itinerary stops</strong><ol>{selected.input.stops.map((stop,i)=><li key={i}>{stop}</li>)}</ol></div>}<p><strong>Vehicle:</strong> {selected.vehicle.name} • {selected.input.passengers} passengers • {selected.input.luggage} large bags</p><p><strong>Contact:</strong> {selected.input.contactName} • {selected.input.phone} • {selected.input.email}</p>{selected.input.company&&<p><strong>Company:</strong> {selected.input.company}</p>}{selected.input.notes&&<p><strong>Customer notes:</strong> {selected.input.notes}</p>}<p><strong>Quote:</strong> {selected.quoteCents===null?"Not quoted":`${(selected.quoteCents/100).toFixed(2)} ${selected.currency}`}</p><label>Quote (USD cents)<input type="number" min="0" value={selected.quoteCents??""} onChange={e=>setSelected({...selected,quoteCents:e.target.value?Number(e.target.value):null})}/></label>
 <label>Internal notes<textarea value={selected.internalNotes} onChange={e=>setSelected({...selected,internalNotes:e.target.value})}/></label><p className="private">Internal notes are private from customers.</p>
 {selected.status==="QUOTED"&&<label className="availabilityCheck"><input type="checkbox" checked={availabilityChecked} onChange={e=>setAvailabilityChecked(e.target.checked)}/> I verified this vehicle is available in the operator’s fleet schedule.</label>}
 <p className="private">Availability is checked manually; no live fleet calendar is configured.</p>
 <div className="actions">{selected.status==="REQUESTED"&&<button onClick={()=>update({status:"QUOTED",quoteCents:selected.quoteCents??undefined})}>Save quote</button>}{selected.status==="QUOTED"&&<button disabled={!availabilityChecked} onClick={()=>update({status:"CONFIRMED",quoteCents:selected.quoteCents??undefined,availabilityChecked:true})}>Confirm</button>}{!["CANCELLED","COMPLETED"].includes(selected.status)&&<button onClick={()=>update({status:"CANCELLED"})}>Cancel</button>}{selected.status==="CONFIRMED"&&<button onClick={()=>update({status:"COMPLETED"})}>Complete</button>}<button onClick={()=>update({internalNotes:selected.internalNotes})}>Save notes</button></div>
 <details><summary>Delivery status</summary>{selected.notifications.map(n=><p key={n.id}>{n.audience}: {n.status}{n.lastError?` — ${n.lastError}`:""}</p>)}</details>
 <button className="option" disabled={busy} onClick={()=>run(()=>open(selected.id))}>Reload trip & messages</button>
 <FleetTools key={selected.id} ride={selected} reload={()=>refresh(selected.id)}/>
 </>:<p>Select a request.</p>}{error&&<p role="alert" className="error">{error}</p>}</section></main>;
}
