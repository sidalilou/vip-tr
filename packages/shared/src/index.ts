import { DateTime, IANAZone } from "luxon";
import { z } from "zod";
export const statuses = ["REQUESTED","QUOTED","CONFIRMED","CANCELLED","COMPLETED"] as const;
export type BookingStatus = typeof statuses[number];
export const transitions: Record<BookingStatus, readonly BookingStatus[]> = {
  REQUESTED:["QUOTED","CANCELLED"], QUOTED:["QUOTED","CONFIRMED","CANCELLED"],
  CONFIRMED:["CANCELLED","COMPLETED"], CANCELLED:[], COMPLETED:[]
};
export const vehicleSchema=z.object({
 id:z.string().regex(/^[a-z0-9-]+$/), name:z.string().trim().min(1).max(100),
 passengers:z.number().int().positive().max(100), largeBags:z.number().int().nonnegative().max(100),
 amenities:z.array(z.string().trim().min(1).max(100)).max(10)
});
export type Vehicle=z.infer<typeof vehicleSchema>;
export const exampleFleet:Vehicle[]=[
 {id:"sedan",name:"Executive sedan",passengers:3,largeBags:2,amenities:["Leather seating","Water"]},
 {id:"suv",name:"Luxury SUV",passengers:6,largeBags:6,amenities:["Privacy glass","Water"]},
 {id:"sprinter",name:"Executive Sprinter",passengers:14,largeBags:14,amenities:["Wi-Fi","Privacy glass","Water"]},
 {id:"motorcoach",name:"56-passenger motorcoach",passengers:56,largeBags:56,amenities:[]}
];
export const fleetAssumption="Illustrative capacities and amenities only. The operator must configure and verify these values for every vehicle.";
export function suitableVehicles(fleet:Vehicle[],passengers:number,luggage:number){return fleet.filter(v=>v.passengers>=passengers&&v.largeBags>=luggage).sort((a,b)=>a.passengers-b.passengers||a.largeBags-b.largeBags);}
export function recommendVehicle(fleet:Vehicle[],passengers:number,luggage:number){return suitableVehicles(fleet,passengers,luggage)[0];}
export function parseStopsDraft(draft:string){return draft.split(/\r?\n/).map(stop=>stop.trim()).filter(Boolean);}
const text=(max:number)=>z.string().trim().min(1).max(max);
const optionalText=(max:number)=>z.string().trim().max(max).default("");
const localTime=z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,"Use YYYY-MM-DDTHH:mm");
const phone=z.string().trim().regex(/^\+?[0-9 ()-]{7,25}$/,"Enter a valid phone number");
export const rideRequests=["Quiet ride","Child seat","Luggage assistance","Bottled water","Wi-Fi"] as const;
export const tripTypes={TRANSFER:"Transfer / point-to-point",AIRPORT:"Airport pickup",CHARTER:"Hourly / group charter"} as const;
export const bookingSchema=z.object({
 service:z.enum(["TRANSFER","CHARTER","AIRPORT"]), pickup:text(300), destination:text(300),
 flightNumber:optionalText(30), pickupLocal:localTime,
 airport:z.object({airline:text(80),offsetMinutes:z.number().int().min(0).max(360),meetAndGreet:z.boolean()}).strict().optional(),
 passenger:z.object({name:text(100),phone}).strict().optional(),
 requests:z.array(z.enum(rideRequests)).max(rideRequests.length).optional(),
 temperature:z.enum(["Cool","Moderate","Warm"]).optional(),
 timezone:text(80).refine(z=>IANAZone.isValidZone(z),"Use a valid IANA timezone"),
 endLocal:z.union([localTime,z.literal("")]).default(""),
 stops:z.array(text(300)).max(12).default([]),
 passengers:z.number().int().min(1).max(100), luggage:z.number().int().min(0).max(100),
 vehicleId:text(80), contactName:text(100),
 phone,
 email:z.email().max(254).transform(v=>v.toLowerCase()), company:optionalText(150), notes:optionalText(2000)
}).strict().refine(b=>b.service==="AIRPORT"?Boolean(b.airport&&b.flightNumber):!b.airport,
 {message:"Airline, flight number and pickup offset are required for airport pickups only."});
export type BookingInput=z.infer<typeof bookingSchema>;
export function changeService(data:BookingInput,service:BookingInput["service"]):BookingInput{
 if(service===data.service)return data;
 return {...data,service,endLocal:"",flightNumber:service==="CHARTER"?"":data.flightNumber,
  airport:service==="AIRPORT"?{airline:"",offsetMinutes:30,meetAndGreet:false}:undefined};
}
export function parseLocalTime(local:string,timezone:string):DateTime{
 if(!IANAZone.isValidZone(timezone)) throw new Error("Invalid pickup timezone");
 const time=DateTime.fromISO(local,{zone:timezone});
 if(!time.isValid||time.toFormat("yyyy-MM-dd'T'HH:mm")!==local) throw new Error("This local time does not exist due to a daylight-saving transition");
 if(time.getPossibleOffsets().length!==1) throw new Error("This local time is ambiguous due to a daylight-saving transition; choose another time");
 return time;
}
export function charterEnd(pickupLocal:string,timezone:string,hours:number){
 const end=parseLocalTime(pickupLocal,timezone).plus({hours}).toFormat("yyyy-MM-dd'T'HH:mm");
 parseLocalTime(end,timezone);
 return end;
}
export function reviewBooking(raw:unknown,fleet:Vehicle[]){
 const input=bookingSchema.parse(raw);
 const pickup=parseLocalTime(input.pickupLocal,input.timezone);
 const vehicle=fleet.find(v=>v.id===input.vehicleId);
 if(!vehicle||!suitableVehicles([vehicle],input.passengers,input.luggage).length) throw new Error("Selected vehicle cannot accommodate this party and luggage");
 let end:DateTime|undefined;
 if(input.service==="CHARTER"){
  if(!input.endLocal) throw new Error("Charters require an estimated end time");
  end=parseLocalTime(input.endLocal,input.timezone);
  const duration=end.diff(pickup,"hours").hours;
  if(duration<=0||duration>168) throw new Error("Charter duration must be greater than zero and at most 168 hours");
 }else if(input.endLocal) throw new Error("End time is only available for charters");
 return {input,vehicle,pickupAt:pickup.toJSDate(),endAt:end?.toJSDate()??null};
}
export function validateBooking(raw:unknown,fleet:Vehicle[],now=new Date()){
 const checked=reviewBooking(raw,fleet);
 if(checked.pickupAt<=now)throw new Error("Departure must be in the future");
 return checked;
}
export function preferenceSummary(input:BookingInput):string[]{
 const rows:string[]=[];
 if(input.airport)rows.push(`${input.airport.airline} · ${input.airport.offsetMinutes} min after scheduled arrival${input.airport.meetAndGreet?" · Meet & greet requested":""}`);
 if(input.passenger)rows.push(`Passenger: ${input.passenger.name} · ${input.passenger.phone}`);
 if(input.requests?.length)rows.push(`Requested: ${input.requests.join(", ")}`);
 if(input.temperature)rows.push(`Cabin: ${input.temperature}`);
 return rows;
}
export function tripSummary(input:BookingInput,vehicle:Vehicle):string[]{
 const pickup=parseLocalTime(input.pickupLocal,input.timezone);
 const rows=[
  `${input.service==="CHARTER"?"Charter":input.service==="AIRPORT"?"Airport pickup":"Transfer"}: ${input.pickup} → ${input.destination}`,
  `${pickup.toFormat("MMMM d, yyyy 'at' h:mm a ZZZZ")} (${input.timezone})`,
  `Vehicle: ${vehicle.name}`,`Party: ${input.passengers} passengers • Luggage: ${input.luggage} large bags`
 ];
 if(input.flightNumber) rows.push(`Flight: ${input.flightNumber}`);
 if(input.service==="CHARTER"&&input.endLocal){
  const end=parseLocalTime(input.endLocal,input.timezone);
  rows.push(`${end.diff(pickup,"hours").hours.toFixed(1).replace(/\.0$/,"")}-hour charter • Ends ${end.toFormat("MMMM d, h:mm a ZZZZ")}`);
 }
 input.stops.forEach((stop,i)=>rows.push(`Stop ${i+1}: ${stop}`));
 return [...rows,...preferenceSummary(input)];
}
export interface PublicBooking{reference:string;status:BookingStatus;input:Pick<BookingInput,"service"|"pickup"|"destination"|"pickupLocal"|"timezone"|"flightNumber"|"passengers"|"luggage">;vehicle:Vehicle;quoteCents:number|null;currency:string}
export const phases=["SCHEDULED","EN_ROUTE","ARRIVED","ONBOARD"] as const;
export const phaseLabels={SCHEDULED:"Scheduled",EN_ROUTE:"Driver en route",ARRIVED:"Arrived at pickup",ONBOARD:"Passenger onboard"};
export const tipOptions=[0,10,15,20] as const;
export const messageSchema=text(700);
export const guestTripSchema=z.object({
 reference:z.string().trim().toUpperCase().regex(/^VIP-[A-F0-9]{32}$/),
 email:z.email().max(254).transform(v=>v.toLowerCase()),
}).strict();
export const feedbackSchema=guestTripSchema.extend({
 rating:z.number().int().min(1).max(5),tipPercent:z.literal(tipOptions),
});
export interface TripMessage {sender:"GUEST"|"DISPATCH";text:string;createdAt:string}
export interface GuestTrip extends PublicBooking {
 chauffeur:string|null;phase:typeof phases[number];messages:TripMessage[];rating:number|null;tipPercent:number|null;
}
export interface DispatchBooking extends GuestTrip{vehicleCode:string|null;input:BookingInput;id:string;version:number;internalNotes:string;availabilityCheckedAt:string|null;createdAt:string;notifications:{id:string;status:string;attempts:number;lastError:string|null;audience:string}[]}
