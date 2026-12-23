import{describe,it,expect}from"vitest";
import{exampleFleet,recommendVehicle,tripSummary,validateBooking,parseLocalTime,transitions,parseStopsDraft,charterEnd,changeService}from"../../packages/shared/src";
describe("fleet recommendations",()=>{
 it("upgrades a three-person party with a third large bag",()=>{
  expect(recommendVehicle(exampleFleet,3,2)?.id).toBe("sedan");
  expect(recommendVehicle(exampleFleet,3,3)?.id).toBe("suv");
 });
 it("uses elapsed hours across a spring clock change",()=>{
  expect(charterEnd("2027-03-14T01:30","America/Los_Angeles",2)).toBe("2027-03-14T04:30");
 });
 it("keeps intermediate stops but clears airport instructions when switching service",()=>{
  const raw={service:"AIRPORT",flightNumber:"UA1420",airport:{airline:"United",offsetMinutes:30,meetAndGreet:true},pickup:"SFO",destination:"Hotel",pickupLocal:"2099-01-01T14:30",timezone:"America/Los_Angeles",passengers:1,luggage:0,vehicleId:"sedan",stops:["Downtown"],contactName:"Test",phone:"5555550100",email:"test@example.invalid"};
  const {input}=validateBooking(raw,exampleFleet);
  expect(changeService(input,"CHARTER")).toMatchObject({stops:["Downtown"],flightNumber:"",airport:undefined});
  for(const invalid of [{flightNumber:""},{airport:undefined},{airport:{...raw.airport,offsetMinutes:-1}},{passenger:{name:"Guest",phone:""}}]){
   expect(()=>validateBooking({...raw,...invalid},exampleFleet)).toThrow();
  }
 });
 it("recommends Sprinter for 8 passengers and 8 large bags",()=>{
  expect(recommendVehicle(exampleFleet,8,8)?.id).toBe("sprinter");
 });
 it("does not allow confirmation directly from a request",()=>{
  expect(transitions.REQUESTED).not.toContain("CONFIRMED");
 });
 it("preserves a trailing newline while parsing charter stop drafts",()=>{
  expect(parseStopsDraft("Winery one\n")).toEqual(["Winery one"]);
  expect(parseStopsDraft("Winery one\nWinery two\n")).toEqual(["Winery one","Winery two"]);
 });
 it("recommends 56-passenger motorcoach for 45 passengers",()=>{
  expect(recommendVehicle(exampleFleet,45,56)?.id).toBe("motorcoach");
 });
});
describe("reference scenarios",()=>{
 it("summarizes SFO airport transfer with flight, route and party",()=>{
  const input={service:"TRANSFER" as const,pickup:"SFO airport",destination:"Ritz-Carlton, San Francisco",flightNumber:"UA1420",pickupLocal:"2026-11-18T15:15",timezone:"America/Los_Angeles",endLocal:"",stops:[],passengers:8,luggage:8,vehicleId:"sprinter",contactName:"Test Guest",phone:"+1 555 555 0100",email:"guest@example.com",company:"",notes:""};
  const vehicle=exampleFleet.find(v=>v.id==="sprinter")!;
  const summary=tripSummary(input,vehicle).join("\n");
  expect(summary).toContain("UA1420");expect(summary).toContain("SFO airport");expect(summary).toContain("Ritz-Carlton");expect(summary).toContain("November 18, 2026");expect(summary).toContain("3:15 PM");expect(summary).toContain("PST");expect(summary).toContain("Executive Sprinter");expect(summary).toContain("8 passengers");expect(summary).toContain("8 large bags");
 });
 it("shows a 10-hour Oakland-to-Napa charter",()=>{
  const input={service:"CHARTER" as const,pickup:"726 East 23rd Street, Oakland",destination:"726 East 23rd Street, Oakland",flightNumber:"",pickupLocal:"2026-12-05T08:00",timezone:"America/Los_Angeles",endLocal:"2026-12-05T18:00",stops:["Napa winery stop 1","Napa winery stop 2"],passengers:45,luggage:45,vehicleId:"motorcoach",contactName:"Test Guest",phone:"+1 555 555 0100",email:"guest@example.com",company:"",notes:""};
  const summary=tripSummary(input,exampleFleet.find(v=>v.id==="motorcoach")!).join("\n");
  expect(summary).toContain("10-hour charter");expect(summary).toContain("726 East 23rd Street, Oakland");expect(summary).toContain("Stop 1");expect(summary).toContain("Stop 2");
 });
 it("rejects unsupported vehicle capacity",()=>{
  expect(()=>validateBooking({service:"TRANSFER",pickup:"A",destination:"B",pickupLocal:"2099-11-18T15:15",timezone:"America/Los_Angeles",passengers:8,luggage:8,vehicleId:"suv",contactName:"A",phone:"+1 555 555 0100",email:"a@example.com"},exampleFleet)).toThrow();
 });
 it("rejects nonexistent and ambiguous DST local times",()=>{
  expect(()=>parseLocalTime("2027-03-14T02:30","America/Los_Angeles")).toThrow();
  expect(()=>parseLocalTime("2027-11-07T01:30","America/Los_Angeles")).toThrow();
 });
});
