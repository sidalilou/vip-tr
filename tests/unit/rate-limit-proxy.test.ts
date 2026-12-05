import Fastify from"fastify";
import rateLimit from"@fastify/rate-limit";
import{afterAll,beforeAll,describe,expect,it}from"vitest";
import{trustedProxyConfig}from"../../apps/api/src/server";

describe("trusted proxy rate-limit identity",()=>{
 const app=Fastify({trustProxy:trustedProxyConfig("")});
 beforeAll(async()=>{
  await app.register(rateLimit,{global:false});
  app.post("/login",{config:{rateLimit:{max:1,timeWindow:60_000}}},async request=>({ip:request.ip}));
  await app.ready();
 });
 afterAll(async()=>{await app.close()});
 it("does not let forwarded IP headers bypass a per-IP login limit",async()=>{
  expect(trustedProxyConfig("")).toBe(false);
  const first=await app.inject({method:"POST",url:"/login",headers:{"x-forwarded-for":"198.51.100.10"}});
  const second=await app.inject({method:"POST",url:"/login",headers:{"x-forwarded-for":"198.51.100.11"}});
  expect(first.statusCode).toBe(200);
  expect(first.json().ip).toBe("127.0.0.1");
  expect(second.statusCode).toBe(429);
 });
 it("accepts only explicitly configured proxy networks",()=>{
  expect(trustedProxyConfig("10.20.0.0/16, 192.0.2.14")).toEqual(["10.20.0.0/16","192.0.2.14"]);
 });
});
