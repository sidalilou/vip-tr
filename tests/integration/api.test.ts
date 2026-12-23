import crypto from"node:crypto";
import{describe,it,expect,beforeAll,afterAll}from"vitest";
import{buildApp}from"../../apps/api/src/server";
const databaseUrl=process.env.DATABASE_URL;
describe.skipIf(!databaseUrl)("booking API integration",()=>{
 let app:ReturnType<typeof buildApp>;let reference:string;let id:string;
 beforeAll(async()=>{const salt="0123456789abcdef0123456789abcdef";process.env.ADMIN_PASSWORD_HASH=`scrypt$${salt}$${crypto.scryptSync("integration-password",salt,64).toString("hex")}`;process.env.DISPATCH_EMAIL="";delete process.env.SMTP_HOST;app=buildApp({databaseUrl,now:()=>new Date("2026-01-01T00:00:00Z")});await app.ready()});
 afterAll(async()=>{await app.close()});
 it("creates a server-validated request and protects public details",async()=>{
  const response=await app.inject({method:"POST",url:"/api/bookings",payload:{service:"TRANSFER",pickup:"SFO airport",destination:"Ritz-Carlton, San Francisco",flightNumber:"UA1420",pickupLocal:"2099-11-18T15:15",timezone:"America/Los_Angeles",endLocal:"",stops:[],passengers:8,luggage:8,vehicleId:"sprinter",contactName:"Test Guest",phone:"+1 555 555 0100",email:"guest@example.com",company:"",notes:""}});
  expect(response.statusCode).toBe(201);const result=response.json();reference=result.reference;expect(result.status).toBe("REQUESTED");
  const publicResponse=await app.inject({method:"GET",url:`/api/bookings/${reference}`});expect(publicResponse.statusCode).toBe(200);expect(publicResponse.json().input.email).toBeUndefined();expect(publicResponse.json().input.notes).toBeUndefined();
 });
 it("enforces admin authentication and status transitions",async()=>{
  const login=await app.inject({method:"POST",url:"/api/admin/login",payload:{password:"integration-password"}});expect(login.statusCode).toBe(200);
  const cookie=login.cookies[0].name+"="+login.cookies[0].value;
  const list=await app.inject({method:"GET",url:"/api/admin/bookings",headers:{cookie}});expect(list.statusCode).toBe(200);const booking=list.json().find((b:any)=>b.reference===reference);id=booking.id;
  expect(booking.notifications).toEqual(expect.arrayContaining([expect.objectContaining({audience:"DISPATCH",status:"FAILED",lastError:"Dispatch email is not configured"})]));
  const confirm=await app.inject({method:"PATCH",url:`/api/admin/bookings/${id}`,headers:{cookie,"Content-Type":"application/json"},payload:{version:booking.version,status:"CONFIRMED"}});
  expect(confirm.statusCode).toBe(409);
  const quote=await app.inject({method:"PATCH",url:`/api/admin/bookings/${id}`,headers:{cookie,"Content-Type":"application/json"},payload:{version:booking.version,status:"QUOTED",quoteCents:120000,internalNotes:"Private test note"}});
  expect(quote.statusCode).toBe(200);
  const noAvailability=await app.inject({method:"PATCH",url:`/api/admin/bookings/${id}`,headers:{cookie,"Content-Type":"application/json"},payload:{version:booking.version+1,status:"CONFIRMED",quoteCents:120000}});
  expect(noAvailability.statusCode).toBe(400);
  const confirmed=await app.inject({method:"PATCH",url:`/api/admin/bookings/${id}`,headers:{cookie,"Content-Type":"application/json"},payload:{version:booking.version+1,status:"CONFIRMED",quoteCents:120000,availabilityChecked:true}});
  expect(confirmed.statusCode).toBe(200);
  const stale=await app.inject({method:"PATCH",url:`/api/admin/bookings/${id}`,headers:{cookie,"Content-Type":"application/json"},payload:{version:booking.version+1,status:"CANCELLED"}});
  expect(stale.statusCode).toBe(409);
  const publicAfter=await app.inject({method:"GET",url:`/api/bookings/${reference}`});
  expect(publicAfter.json().internalNotes).toBeUndefined();
 });
 it("isolates trip messages, enforces dispatch order and only accepts one completed-ride review",async()=>{
  const post=(url:string,payload:object,cookie?:string)=>app.inject({method:"POST",url,payload,headers:cookie?{cookie}:{}});
  const login=await post("/api/admin/login",{password:"integration-password"});
  const cookie=`admin_session=${login.cookies[0].value}`;
  const admin=`/api/admin/bookings/${id}`;
  const identity={reference,email:"guest@example.com"};
  const lookup=()=>post("/api/trips/lookup",identity);
  const feedback={...identity,rating:5,tipPercent:15};
  expect((await post("/api/trips/lookup",{...identity,email:"other@example.com"})).statusCode).toBe(404);
  expect((await post("/api/trips/feedback",feedback)).statusCode).toBe(409);
  expect((await post(`${admin}/message`,{text:"Not authenticated"})).statusCode).toBe(401);
  expect((await post("/api/trips/message",{...identity,sender:"DISPATCH",text:"Hi"})).statusCode).toBe(400);
  expect((await post("/api/trips/message",{...identity,text:"Arrivals hall"})).statusCode).toBe(201);
  expect((await post(`${admin}/message`,{text:"Noted"},cookie)).statusCode).toBe(201);
  const dispatch=(body:object)=>post(`${admin}/dispatch`,body,cookie);
  const assignment={version:3,action:"assign",chauffeur:"Test operator",vehicleCode:"INTERNAL-UNIT"};
  expect((await dispatch(assignment)).statusCode).toBe(200);
  expect((await dispatch(assignment)).statusCode).toBe(409);
  expect((await dispatch({version:4,action:"advance",phase:"ONBOARD"})).statusCode).toBe(409);
  let version=4;
  for(const phase of ["EN_ROUTE","ARRIVED","ONBOARD"]){
   expect((await dispatch({version:version++,action:"advance",phase})).statusCode).toBe(200);
  }
  const trip=await lookup();
  expect(trip.headers["cache-control"]).toBe("no-store");
  expect(trip.json()).toMatchObject({phase:"ONBOARD",chauffeur:"Test operator",quoteCents:120000});
  expect(trip.json().messages).toEqual(expect.arrayContaining([expect.objectContaining({sender:"GUEST"}),expect.objectContaining({sender:"DISPATCH"})]));
  expect(trip.body).not.toMatch(/INTERNAL-UNIT|Private test note|guest@example.com|internalNotes|notifications/);
  expect((await app.inject({method:"PATCH",url:admin,headers:{cookie},payload:{version,status:"COMPLETED"}})).statusCode).toBe(200);
  const reviews=await Promise.all([post("/api/trips/feedback",feedback),post("/api/trips/feedback",feedback)]);
  expect(reviews.map(r=>r.statusCode).sort()).toEqual([200,409]);
  expect((await lookup()).json()).toMatchObject({rating:5,tipPercent:15,status:"COMPLETED"});
  expect((await post("/api/trips/message",{...identity,text:"Closed"})).statusCode).toBe(409);
 });
});
