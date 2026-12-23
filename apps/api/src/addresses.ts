import type {FastifyInstance} from "fastify";
import {z} from "zod";

const querySchema=z.object({query:z.string().trim().min(3).max(180)}).strict();
const resultsSchema=z.object({
  features:z.array(z.object({properties:z.object({
    name:z.string().optional(),
    address:z.object({formattedAddress:z.string().optional()}).optional(),
  })})),
});

export function registerAddresses(app:FastifyInstance,key=process.env.AZURE_MAPS_KEY){
  app.post("/api/addresses",{config:{rateLimit:{max:60,timeWindow:"1 minute"}}},async(req,reply)=>{
    reply.header("Cache-Control","no-store");
    const parsed=querySchema.safeParse(req.body);
    if(!parsed.success)return reply.code(400).send({error:"Enter 3 to 180 characters."});
    if(!key)return reply.code(503).send({error:"Live suggestions are not configured."});
    const url=new URL("https://atlas.microsoft.com/geocode:autocomplete");
    url.search=new URLSearchParams({
      "api-version":"2026-01-01",query:parsed.data.query,coordinates:"-122.4194,37.7749",
      countryRegion:"US",top:"5",
    }).toString();
    try{
      const response=await fetch(url,{headers:{"subscription-key":key},signal:AbortSignal.timeout(3000)});
      if(!response.ok)throw new Error(`Maps HTTP ${response.status}`);
      const results=resultsSchema.parse(await response.json());
      const places=results.features.map(({properties:{address,name}})=>{
        const line=address?.formattedAddress?.trim()??"";
        return name&&!line.startsWith(name)?[name,line].filter(Boolean).join(", "):line;
      }).filter(value=>value.length>0&&value.length<=300);
      return {places:[...new Set(places)].slice(0,5)};
    }catch{
      req.log.warn("Address suggestion provider unavailable");
      return reply.code(502).send({error:"Live address search is temporarily unavailable."});
    }
  });
}
