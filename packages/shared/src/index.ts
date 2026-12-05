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
 {id:"sedan",name:"Executive sedan",passengers:3,largeBags:3,amenities:[]},
 {id:"suv",name:"Premium SUV",passengers:6,largeBags:6,amenities:[]},
 {id:"sprinter",name:"Executive Sprinter",passengers:14,largeBags:14,amenities:[]},
 {id:"motorcoach",name:"56-passenger motorcoach",passengers:56,largeBags:56,amenities:[]}
];
export const fleetAssumption="Illustrative capacities and amenities only. The operator must configure and verify these values for every vehicle.";
export function suitableVehicles(fleet:Vehicle[],passengers:number,luggage:number){return fleet.filter(v=>v.passengers>=passengers&&v.largeBags>=luggage).sort((a,b)=>a.passengers-b.passengers||a.largeBags-b.largeBags);}
export function recommendVehicle(fleet:Vehicle[],passengers:number,luggage:number){return suitableVehicles(fleet,passengers,luggage)[0];}
export function parseStopsDraft(draft:string){return draft.split(/\r?\n/).map(stop=>stop.trim()).filter(Boolean);}
const text=(max:number)=>z.string().trim().min(1).max(max);
const optionalText=(max:number)=>z.string().trim().max(max).default("");
const localTime=z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,"Use YYYY-MM-DDTHH:mm");
export const bookingSchema=z.object({
 service:z.enum(["TRANSFER","CHARTER"]), pickup:text(300), destination:text(300),
 flightNumber:optionalText(30), pickupLocal:localTime,
 timezone:text(80).refine(z=>IANAZone.isValidZone(z),"Use a valid IANA timezone"),
 endLocal:z.union([localTime,z.literal("")]).default(""),
 stops:z.array(text(300)).max(12).default([]),
 passengers:z.number().int().min(1).max(100), luggage:z.number().int().min(0).max(100),
 vehicleId:text(80), contactName:text(100),
 phone:z.string().trim().regex(/^\+?[0-9 ()-]{7,25}$/,"Enter a valid phone number"),
 email:z.email().max(254).transform(v=>v.toLowerCase()), company:optionalText(150), notes:optionalText(2000)
}).strict();
export type BookingInput=z.infer<typeof bookingSchema>;
export function parseLocalTime(local:string,timezone:string):DateTime{
 if(!IANAZone.isValidZone(timezone)) throw new Error("Invalid pickup timezone");
 const time=DateTime.fromISO(local,{zone:timezone});
 if(!time.isValid||time.toFormat("yyyy-MM-dd'T'HH:mm")!==local) throw new Error("This local time does not exist due to a daylight-saving transition");
 if(time.getPossibleOffsets().length!==1) throw new Error("This local time is ambiguous due to a daylight-saving transition; choose another time");
 return time;
}
export function validateBooking(raw:unknown,fleet:Vehicle[],now=new Date()){
 const input=bookingSchema.parse(raw);
 const pickup=parseLocalTime(input.pickupLocal,input.timezone);
 if(pickup.toMillis()<=now.getTime()) throw new Error("Departure must be in the future");
 const vehicle=fleet.find(v=>v.id===input.vehicleId);
 if(!vehicle||!suitableVehicles([vehicle],input.passengers,input.luggage).length) throw new Error("Selected vehicle cannot accommodate this party and luggage");
 let end:DateTime|undefined;
 if(input.service==="CHARTER"){
  if(!input.endLocal) throw new Error("Charters require an estimated end time");
  end=parseLocalTime(input.endLocal,input.timezone);
  const duration=end.diff(pickup,"hours").hours;
  if(duration<=0||duration>168) throw new Error("Charter duration must be greater than zero and at most 168 hours");
 }else if(input.endLocal||input.stops.length) throw new Error("Itinerary stops and end time are only available for charters");
 return {input,vehicle,pickupAt:pickup.toJSDate(),endAt:end?.toJSDate()??null};
}
export function tripSummary(input:BookingInput,vehicle:Vehicle):string[]{
 const pickup=parseLocalTime(input.pickupLocal,input.timezone);
 const rows=[
  `${input.service==="CHARTER"?"Charter":"Transfer"}: ${input.pickup} → ${input.destination}`,
  `${pickup.toFormat("MMMM d, yyyy 'at' h:mm a ZZZZ")} (${input.timezone})`,
  `Vehicle: ${vehicle.name}`,`Party: ${input.passengers} passengers • Luggage: ${input.luggage} large bags`
 ];
 if(input.flightNumber) rows.push(`Flight: ${input.flightNumber}`);
 if(input.service==="CHARTER"&&input.endLocal){
  const end=parseLocalTime(input.endLocal,input.timezone);
  rows.push(`${end.diff(pickup,"hours").hours.toFixed(1).replace(/\.0$/,"")}-hour charter • Ends ${end.toFormat("MMMM d, h:mm a ZZZZ")}`);
  input.stops.forEach((stop,i)=>rows.push(`Stop ${i+1}: ${stop}`));
 }
 return rows;
}
export interface PublicBooking{reference:string;status:BookingStatus;input:BookingInput;vehicle:Vehicle;quoteCents:number|null;currency:string}
export interface DispatchBooking extends PublicBooking{id:string;version:number;internalNotes:string;availabilityCheckedAt:string|null;createdAt:string;notifications:{id:string;status:string;attempts:number;lastError:string|null;audience:string}[]}
