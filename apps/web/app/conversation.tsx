import {useState} from "react";
import type {TripMessage} from "@vip/shared";

export function Conversation({messages,send,busy}:{
  messages:TripMessage[];send?:(text:string)=>Promise<boolean>;busy:boolean;
}){
  const [draft,setDraft]=useState("");
  return <section className="thread">
    <h3>Guest & fleet desk</h3>
    <p>Dispatch relays messages to the chauffeur. Never include payment details.</p>
    <div role="log" aria-label="Trip messages">
      {messages.map((m,i)=><p key={`${m.createdAt}-${i}`}><strong>{m.sender==="GUEST"?"Guest":"Dispatch"}</strong> · {new Date(m.createdAt).toLocaleString()}<br/>{m.text}</p>)}
    </div>
    {send&&<form onSubmit={async e=>{
      e.preventDefault();
      if(await send(draft))setDraft("");
    }}>
      <label>Message<textarea required maxLength={700} disabled={busy} value={draft} onChange={e=>setDraft(e.target.value)}/></label>
      <button className="primary" disabled={busy||!draft.trim()}>Send message</button>
    </form>}
  </section>;
}
