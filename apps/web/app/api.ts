export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export async function request<T>(path:string, method="GET", body?:object):Promise<T>{
  if(demoMode)throw new Error("Visual preview only. No API is connected.");
  const response=await fetch(`${API}/api/${path}`,{
    method,credentials:"include",cache:"no-store",
    ...(body?{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{}),
  });
  if(!response.headers.get("content-type")?.includes("application/json"))throw new Error("Service unavailable. Try again.");
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||"Could not process this request.");
  return result;
}
