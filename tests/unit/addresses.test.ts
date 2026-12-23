import Fastify from "fastify";
import {afterEach,expect,it,vi} from "vitest";
import {registerAddresses} from "../../apps/api/src/addresses";

afterEach(()=>{vi.unstubAllGlobals()});

it("limits address lookup to a validated query and returns only distinct display addresses",async()=>{
  const app=Fastify();
  registerAddresses(app,"test-only");
  const feature={properties:{address:{formattedAddress:"Union Square, San Francisco, CA"}},geometry:{coordinates:[0,0]}};
  const lookup=vi.fn(async()=>Response.json({features:[feature,feature]}));
  vi.stubGlobal("fetch",lookup);
  const post=(payload:object)=>app.inject({method:"POST",url:"/api/addresses",payload});
  expect((await post({query:"ab"})).statusCode).toBe(400);
  expect((await post({query:"Union",email:"test@example.invalid"})).statusCode).toBe(400);
  expect(lookup).not.toHaveBeenCalled();
  const response=await post({query:"Union"});
  expect(response.json()).toEqual({places:["Union Square, San Francisco, CA"]});
  expect(response.headers["cache-control"]).toBe("no-store");
  lookup.mockRejectedValueOnce(new Error("unavailable"));
  expect((await post({query:"Union"})).statusCode).toBe(502);
  await app.close();
});
