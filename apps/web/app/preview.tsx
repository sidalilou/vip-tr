"use client";

import {createContext,useContext,useState,type ReactNode} from "react";
import {exampleFleet, type BookingInput,type DispatchBooking} from "@vip/shared";

export const sample:BookingInput={
  service:"AIRPORT",pickup:"SFO · International terminal",destination:"The Ritz-Carlton, San Francisco",
  flightNumber:"UA1420",airport:{airline:"United",offsetMinutes:30,meetAndGreet:true},
  pickupLocal:"2027-11-18T15:15",timezone:"America/Los_Angeles",endLocal:"",stops:[],
  passengers:8,luggage:8,vehicleId:"sprinter",requests:["Quiet ride","Bottled water"],
  contactName:"Demo guest",phone:"+1 555 555 0100",email:"guest@example.invalid",company:"",notes:"",
};

export function previewRide(data:BookingInput):DispatchBooking {
  const vehicle=exampleFleet.find(v=>v.id===data.vehicleId);
  if(!vehicle)throw new Error("Select a vehicle first.");
  return {
    id:"sample",reference:"DEMO · 01",status:"REQUESTED",vehicle,
    input:{...data,contactName:sample.contactName,phone:sample.phone,email:sample.email,company:"",notes:"",passenger:undefined},
    version:1,phase:"SCHEDULED",chauffeur:null,vehicleCode:null,internalNotes:"",createdAt:"",availabilityCheckedAt:null,
    quoteCents:null,currency:"USD",messages:[],notifications:[],rating:null,tipPercent:null,
  };
}

const PreviewContext=createContext<{ride:DispatchBooking;setRide:(ride:DispatchBooking)=>void}|null>(null);

export function Preview({children}:{children:ReactNode}){
  const [ride,setRide]=useState(()=>previewRide(sample));
  return <PreviewContext.Provider value={{ride,setRide}}>{children}</PreviewContext.Provider>;
}
export function usePreview(){return useContext(PreviewContext)}
