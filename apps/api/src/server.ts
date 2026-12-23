import crypto from "node:crypto";
import {registerAddresses} from "./addresses";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import nodemailer from "nodemailer";
import { z } from "zod";
import { bookingSchema, exampleFleet, validateBooking, transitions, phases, feedbackSchema, guestTripSchema, messageSchema, type BookingStatus } from "@vip/shared";
import { PrismaClient, BookingStatus as DbStatus } from "../generated/client";

function required(name:string){ const v=process.env[name]; if(!v) throw new Error(`Missing required environment variable: ${name}`); return v; }
function envOr(name:string, fallback:string){ return process.env[name]||fallback; }
export function trustedProxyConfig(value=process.env.TRUSTED_PROXIES):false|string[]{
 const proxies=value?.split(",").map(address=>address.trim()).filter(Boolean)??[];
 return proxies.length?proxies:false;
}
export function buildApp(options:{databaseUrl?:string;now?:()=>Date;fleet?:typeof exampleFleet}={}) {
 const databaseUrl=options.databaseUrl||process.env.DATABASE_URL;
 if(!databaseUrl) throw new Error("DATABASE_URL is required");
 const adminPasswordHash=process.env.ADMIN_PASSWORD_HASH;
 if(!adminPasswordHash||!/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/i.test(adminPasswordHash))
  throw new Error("ADMIN_PASSWORD_HASH must be a scrypt hash; generate one with the admin:hash command");
 const pool=new Pool({connectionString:databaseUrl,max:10});
 const prisma=new PrismaClient({adapter:new PrismaPg(pool)});
 const app=Fastify({logger:true,trustProxy:trustedProxyConfig(),bodyLimit:64*1024});
 app.decorate("prisma",prisma);
 app.register(helmet,{crossOriginResourcePolicy:{policy:"cross-origin"}});
 app.register(cors,{credentials:true,methods:["GET","POST","PATCH"],origin:(origin,cb)=>{const allowed=(process.env.CORS_ORIGINS||"").split(",").filter(Boolean);cb(null,!origin||allowed.includes(origin));}});
 app.register(cookie);
 app.register(rateLimit,{global:false,max:100,timeWindow:"1 minute"});
 registerAddresses(app);
 app.addHook("onRequest",async(req,reply)=>{
  if(req.url.startsWith("/api/"))reply.header("Cache-Control","no-store");
 });
 app.addHook("onRequest",async(_request,reply)=>{reply.header("Cache-Control","no-store")});
 app.get("/health",async(_request,reply)=>{
  try{await prisma.$queryRaw`SELECT 1`;return{status:"ok"};}
  catch(error){app.log.error({error},"database health check failed");return reply.code(503).send({status:"unavailable"});}
 });
 const dispatchEmail=envOr("DISPATCH_EMAIL","");
 const transporter=process.env.SMTP_HOST?nodemailer.createTransport({
   host:required("SMTP_HOST"),port:Number(envOr("SMTP_PORT","587")),secure:envOr("SMTP_SECURE","false")==="true",
   auth:process.env.SMTP_USER?{user:required("SMTP_USER"),pass:required("SMTP_PASS")}:undefined
 }):null;
 const fleet=options.fleet||exampleFleet;
 async function sendNotification(bookingId:string,audience:"CUSTOMER"|"DISPATCH",email:string,subject:string,body:string){
  let notification:{id:string}|undefined;
  try{
   notification=await prisma.notification.create({data:{bookingId,audience,status:"PENDING",subject,body}});
   if(!transporter) throw new Error("Email delivery is not configured");
   await transporter.sendMail({from:required("EMAIL_FROM"),to:email,subject,text:body});
   await prisma.notification.update({where:{id:notification.id},data:{status:"SENT",attempts:{increment:1},lastError:null}});
   return "SENT";
  }catch(error){
   const message=error instanceof Error?error.message:"Unknown email delivery failure";
   if(notification) await prisma.notification.update({where:{id:notification.id},data:{status:"FAILED",attempts:{increment:1},lastError:message.slice(0,1000)}});
   else app.log.error({bookingId,audience,error:message},"could not record notification delivery");
   app.log.error({bookingId,audience,error:message},"notification delivery failed");
   return "FAILED";
  }
 }
 async function recordNotificationFailure(bookingId:string,audience:"CUSTOMER"|"DISPATCH",subject:string,reason:string){
  try{
   await prisma.notification.create({data:{bookingId,audience,status:"FAILED",subject,body:"",attempts:0,lastError:reason}});
  }catch(error){
   app.log.error({bookingId,audience,error},"could not record notification configuration failure");
  }
  app.log.warn({bookingId,audience,reason},"notification not delivered");
  return "FAILED";
 }
 async function authorized(request:FastifyRequest,reply:FastifyReply):Promise<boolean>{
  const raw=request.cookies?.admin_session;
  if(!raw){reply.code(401).send({error:"Authentication required"});return false;}
  const hash=crypto.createHash("sha256").update(raw).digest("hex");
  const session=await prisma.adminSession.findUnique({where:{tokenHash:hash}});
  if(!session||session.expiresAt<=new Date()){if(session) await prisma.adminSession.delete({where:{tokenHash:hash}});reply.code(401).send({error:"Authentication required"});return false;}
  return true;
 }
 app.post("/api/admin/login",{config:{rateLimit:{max:5,timeWindow:"15 minutes"}}},async(request,reply)=>{
  const parsed=z.object({password:z.string().min(1).max(1024)}).strict().safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:"Invalid login request"});
  const body=parsed.data;
  const stored=adminPasswordHash;
  let valid=false;
  if(stored&&body.password){
   const [scheme,salt,hash]=stored.split("$");
   if(scheme==="scrypt"&&salt&&/^[a-f0-9]{128}$/i.test(hash||"")){
    const candidate=crypto.scryptSync(body.password,salt,64).toString("hex");
    valid=crypto.timingSafeEqual(Buffer.from(candidate,"hex"),Buffer.from(hash,"hex"));
   }
  }
  if(!valid) return reply.code(401).send({error:"Invalid credentials"});
  const token=crypto.randomBytes(32).toString("base64url");
  await prisma.adminSession.create({data:{tokenHash:crypto.createHash("sha256").update(token).digest("hex"),expiresAt:new Date(Date.now()+8*60*60*1000)}});
  reply.setCookie("admin_session",token,{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:8*60*60});
  return {ok:true};
 });
 app.post("/api/admin/logout",async(request,reply)=>{
  const raw=request.cookies?.admin_session;if(raw)await prisma.adminSession.deleteMany({where:{tokenHash:crypto.createHash("sha256").update(raw).digest("hex")}});
  reply.clearCookie("admin_session",{path:"/"});return {ok:true};
 });
 app.get("/api/fleet",async()=>({fleet,assumption:"Illustrative capacities and amenities only. The operator must configure and verify these values."}));
 app.post("/api/bookings",{config:{rateLimit:{max:10,timeWindow:"1 minute"}}},async(request,reply)=>{
  let checked;
  try{checked=validateBooking(request.body,fleet,options.now?.());}catch(error){return reply.code(400).send({error:error instanceof Error?error.message:"Invalid booking"});}
  const reference=`VIP-${crypto.randomBytes(16).toString("hex").toUpperCase()}`;
  const booking=await prisma.booking.create({data:{reference,status:"REQUESTED",input:checked.input,vehicle:checked.vehicle,pickupAt:checked.pickupAt,endAt:checked.endAt,timezone:checked.input.timezone,email:checked.input.email}});
  const customerStatus=await sendNotification(booking.id,"CUSTOMER",checked.input.email,"Request received — not yet confirmed",`Reference ${reference}\n\nYour transportation request was received. Dispatch must review availability and confirm it. This is not a confirmed booking.`);
  const dispatchStatus=dispatchEmail
   ?await sendNotification(booking.id,"DISPATCH",dispatchEmail,`New transportation request ${reference}`,`Request ${reference} from ${checked.input.contactName}.`)
   :await recordNotificationFailure(booking.id,"DISPATCH",`New transportation request ${reference}`,"Dispatch email is not configured");
  reply.code(201);
  return {reference,status:"REQUESTED",notificationStatus:customerStatus==="SENT"?"SENT":"FAILED",dispatchNotificationStatus:dispatchStatus};
 });
 app.get("/api/bookings/:reference",{config:{rateLimit:{max:60,timeWindow:"1 minute"}}},async(request,reply)=>{
  const {reference}=request.params as {reference:string};
  const booking=await prisma.booking.findUnique({where:{reference}});
  if(!booking)return reply.code(404).send({error:"Booking not found"});
  const input=bookingSchema.parse(booking.input);
  return {reference:booking.reference,status:booking.status,input:{service:input.service,pickup:input.pickup,destination:input.destination,pickupLocal:input.pickupLocal,timezone:input.timezone,flightNumber:input.flightNumber,passengers:input.passengers,luggage:input.luggage},vehicle:booking.vehicle,quoteCents:booking.quoteCents,currency:booking.currency};
 });
 const tripLimit={config:{rateLimit:{max:30,timeWindow:"1 minute"}}};
 const messages={select:{sender:true,text:true,createdAt:true},orderBy:{createdAt:"desc" as const},take:50};
 app.post("/api/trips/lookup",tripLimit,async(request,reply)=>{
  const parsed=guestTripSchema.safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:"Check the reference and email."});
  const b=await prisma.booking.findFirst({where:parsed.data,include:{messages}});
  if(!b)return reply.code(404).send({error:"No matching trip."});
  const {service,pickup,destination,pickupLocal,timezone,passengers,luggage,flightNumber}=bookingSchema.parse(b.input);
  return {reference:b.reference,status:b.status,quoteCents:b.quoteCents,currency:b.currency,vehicle:b.vehicle,
   input:{service,pickup,destination,pickupLocal,timezone,passengers,luggage,flightNumber},
   chauffeur:b.status==="CONFIRMED"||b.status==="COMPLETED"?b.chauffeur:null,
   phase:b.phase,messages:b.messages.reverse(),rating:b.rating,tipPercent:b.tipPercent};
 });
 const guestMessage=guestTripSchema.extend({text:messageSchema});
 const staffMessage=z.object({text:messageSchema}).strict();
 async function addMessage(where:{id:string}|{reference:string;email:string},sender:"DISPATCH"|"GUEST",text:string,reply:FastifyReply){
  const result=await prisma.booking.update({
   where:{...where,status:{in:["REQUESTED","QUOTED","CONFIRMED"]}},
   data:{messages:{create:{sender,text}}},select:{id:true},
  }).catch(error=>{
   if(error.code==="P2025")return null;
   throw error;
  });
  if(!result)return reply.code(409).send({error:"Trip not found or conversation closed."});
  return reply.code(201).send({ok:true});
 }
 app.post("/api/trips/message",tripLimit,async(request,reply)=>{
  const parsed=guestMessage.safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:"Invalid message."});
  const {reference,email,text}=parsed.data;
  return addMessage({reference,email},"GUEST",text,reply);
 });
 app.post("/api/trips/feedback",tripLimit,async(request,reply)=>{
  const parsed=feedbackSchema.safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:"Select a rating and simulated tip."});
  const {reference,email,rating,tipPercent}=parsed.data;
  const result=await prisma.booking.updateMany({where:{reference,email,status:"COMPLETED",rating:null},data:{rating,tipPercent}});
  if(result.count!==1)return reply.code(409).send({error:"Feedback is available once per completed trip."});
  return {ok:true};
 });
 app.post<{Params:{id:string}}>("/api/admin/bookings/:id/message",tripLimit,async(request,reply)=>{
  if(!await authorized(request,reply))return;
  const parsed=staffMessage.safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:"Invalid message."});
  return addMessage({id:request.params.id},"DISPATCH",parsed.data.text,reply);
 });
 app.get("/api/admin/bookings",async(request,reply)=>{
  if(!await authorized(request,reply))return;
  const {status}=request.query as {status?:string};
  const where=status&&Object.values(statuses).includes(status as BookingStatus)?{status:status as DbStatus}:{};
  return prisma.booking.findMany({where,orderBy:{createdAt:"desc"},select:{
    id:true,reference:true,status:true,input:true,vehicle:true,chauffeur:true,vehicleCode:true,phase:true,
    version:true,quoteCents:true,currency:true,availabilityCheckedAt:true,createdAt:true,internalNotes:true,
    notifications:{select:{id:true,status:true,attempts:true,lastError:true,audience:true}},
  }});
 });
 app.get("/api/admin/bookings/:id",async(request,reply)=>{
  if(!await authorized(request,reply))return;
  const {id}=request.params as {id:string};
  const b=await prisma.booking.findUnique({where:{id},include:{notifications:true,messages}});
  if(!b)return reply.code(404).send({error:"Booking not found"});
  return {...b,messages:b.messages.reverse(),notifications:b.notifications.map(n=>({id:n.id,status:n.status,attempts:n.attempts,lastError:n.lastError,audience:n.audience}))};
 });
 const dispatchAction=z.discriminatedUnion("action",[
  z.object({action:z.literal("assign"),version:z.number().int().positive(),chauffeur:z.string().trim().min(1).max(60),vehicleCode:z.string().trim().min(1).max(60)}).strict(),
  z.object({action:z.literal("advance"),version:z.number().int().positive(),phase:z.enum(phases)}).strict(),
 ]);
 app.post<{Params:{id:string}}>("/api/admin/bookings/:id/dispatch",async(request,reply)=>{
  if(!await authorized(request,reply))return;
  const parsed=dispatchAction.safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:"Invalid assignment or phase."});
  const action=parsed.data;
  const where={id:request.params.id,version:action.version,status:DbStatus.CONFIRMED};
  if(action.action==="advance"&&action.phase==="SCHEDULED")return reply.code(400).send({error:"Cannot reset trip progress."});
  const result=action.action==="assign"
   ?await prisma.booking.updateMany({where:{...where,phase:"SCHEDULED"},data:{chauffeur:action.chauffeur,vehicleCode:action.vehicleCode,version:{increment:1}}})
   :await prisma.booking.updateMany({where:{...where,phase:phases[phases.indexOf(action.phase)-1],chauffeur:{not:null},vehicleCode:{not:null}},data:{phase:action.phase,version:{increment:1}}});
  if(!result.count)return reply.code(409).send({error:"Check confirmation, assignment and current phase. Refresh before retrying."});
  return {ok:true};
 });
 const updateSchema=z.object({
  version:z.number().int().positive(),
  status:z.enum(["REQUESTED","QUOTED","CONFIRMED","CANCELLED","COMPLETED"]).optional(),
  quoteCents:z.number().int().min(0).max(100_000_000).optional(),
  internalNotes:z.string().max(5000).optional(),
  availabilityChecked:z.boolean().optional()
 }).strict().refine(body=>body.status!==undefined||body.quoteCents!==undefined||body.internalNotes!==undefined,{message:"Provide a status, quote or internal note"});
 app.patch("/api/admin/bookings/:id",async(request,reply)=>{
  if(!await authorized(request,reply))return;
  const {id}=request.params as {id:string};
  const parsed=updateSchema.safeParse(request.body);
  if(!parsed.success)return reply.code(400).send({error:"Invalid update",details:parsed.error.issues.map(issue=>issue.message)});
  const body=parsed.data;
  const booking=await prisma.booking.findUnique({where:{id}});
  if(!booking)return reply.code(404).send({error:"Booking not found"});
  if(booking.version!==body.version)return reply.code(409).send({error:"This booking changed; reload and retry",currentVersion:booking.version});
  let status=booking.status as BookingStatus;
  if(body.status){
   if(!transitions[status].includes(body.status))return reply.code(409).send({error:`Cannot transition ${status} to ${body.status}`});
   if(body.status==="QUOTED"&&(body.quoteCents===undefined&&booking.quoteCents===null))return reply.code(400).send({error:"A quote is required"});
   if(body.status==="CONFIRMED"&&body.quoteCents===undefined&&booking.quoteCents===null)return reply.code(400).send({error:"A quote is required before confirmation"});
   if(body.status==="CONFIRMED"&&body.availabilityChecked!==true)return reply.code(400).send({error:"Dispatch must verify availability before confirmation"});
   status=body.status;
  }
  const updateResult=await prisma.booking.updateMany({where:{id,version:body.version},data:{status:status as DbStatus,quoteCents:body.quoteCents,internalNotes:body.internalNotes,availabilityCheckedAt:body.status==="CONFIRMED"?new Date():undefined,version:{increment:1}}});
  if(updateResult.count!==1)return reply.code(409).send({error:"This booking changed; reload and retry"});
  const updated=await prisma.booking.findUniqueOrThrow({where:{id}});
  if(body.status){
   await sendNotification(id,"CUSTOMER",booking.email,`Your booking status: ${status}`,`Reference ${booking.reference}\nStatus: ${status}${updated.quoteCents!=null?`\nQuote: ${(updated.quoteCents/100).toFixed(2)} ${updated.currency}`:""}\nContact dispatch for details.`);
   if(dispatchEmail)await sendNotification(id,"DISPATCH",dispatchEmail,`Booking ${booking.reference} updated`,`Status: ${status}`);
   else await recordNotificationFailure(id,"DISPATCH",`Booking ${booking.reference} updated`,"Dispatch email is not configured");
  }
  return {ok:true,version:updated.version,status:updated.status};
 });
 app.addHook("onClose",async()=>{await prisma.$disconnect();await pool.end();});
 return app;
}
const statuses=["REQUESTED","QUOTED","CONFIRMED","CANCELLED","COMPLETED"] as const;
if(process.argv[1]?.endsWith("/server.ts")||process.argv[1]?.endsWith("\\server.ts")){
 const app=buildApp();
 app.listen({port:Number(process.env.PORT||3001),host:"0.0.0.0"}).catch(error=>{app.log.error(error);process.exit(1)});
}
