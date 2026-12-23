import {useEffect,useId,useState} from "react";
import {API,demoMode} from "../api";

const nearby=[
  "San Francisco International Airport (SFO)",
  "SFO · International terminal",
  "Oakland International Airport (OAK)",
  "San José Mineta International Airport (SJC)",
  "The Ritz-Carlton, 600 Stockton Street, San Francisco, CA",
  "Union Square, San Francisco, CA",
  "Ferry Building, 1 Ferry Building, San Francisco, CA",
  "Moscone Center, 747 Howard Street, San Francisco, CA",
  "Salesforce Tower, 415 Mission Street, San Francisco, CA",
  "726 East 23rd Street, Oakland, CA",
  "Napa Valley, CA",
  "Downtown Napa, CA",
  "Fisherman’s Wharf, San Francisco, CA",
  "Oracle Park, 24 Willie Mays Plaza, San Francisco, CA",
];

export function Address({label,placeholder,value,onChange,required=true}:{
  label:string;placeholder:string;value:string;onChange:(value:string)=>void;required?:boolean;
}){
  const id=useId();
  const [focused,setFocused]=useState(false);
  const [active,setActive]=useState(-1);
  const [remote,setRemote]=useState<string[]>([]);
  const [notice,setNotice]=useState("");
  const query=value.trim().toLowerCase();
  const local=nearby.filter(place=>query.split(/\s+/).every(word=>place.toLowerCase().includes(word)));
  const options=[...new Set([...local,...remote])].slice(0,5);
  const open=focused&&options.length>0;
  useEffect(()=>{
    setActive(-1);setRemote([]);setNotice("");
    if(!focused||demoMode||query.length<3||query.length>180)return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const response=await fetch(`${API}/api/addresses`,{
          method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query}),signal:controller.signal,
        });
        if(!response.ok)throw new Error("Unavailable");
        const {places}=await response.json();
        if(controller.signal.aborted)return;
        setRemote(places);
        setNotice(places.length?"Suggestions by Azure Maps":"No additional matches. You can enter the address manually.");
      }catch{
        if(!controller.signal.aborted)setNotice("Live search unavailable. Use a local suggestion or type the full address.");
      }
    },350);
    return ()=>{clearTimeout(timer);controller.abort()};
  },[query,focused]);
  function choose(place:string){onChange(place);setFocused(false);setActive(-1)}
  return <div className="address">
    <label htmlFor={id}>{label}</label>
    <input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-list`}
      aria-activedescendant={open&&active>=0?`${id}-${active}`:undefined} autoComplete="off"
      required={required} maxLength={300} value={value} placeholder={placeholder}
      onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onClick={()=>setFocused(true)}
      onChange={e=>{onChange(e.target.value);setFocused(true);setActive(-1)}}
      onKeyDown={e=>{
        if(e.key==="Escape"){setFocused(false);return}
        if(e.key==="Enter"&&open&&options[active]){e.preventDefault();choose(options[active]);return}
        if((e.key==="ArrowDown"||e.key==="ArrowUp")&&options.length){
          e.preventDefault();setFocused(true);
          setActive(e.key==="ArrowDown"?(active+1)%options.length:active<=0?options.length-1:active-1);
        }
      }}/>
    <div role="listbox" aria-label={`${label} suggestions`} hidden={!open} id={`${id}-list`}>
      {options.map((place,i)=><div key={place} id={`${id}-${i}`} role="option" aria-selected={active===i}
        onPointerDown={e=>e.preventDefault()} onClick={()=>choose(place)}>{place}</div>)}
    </div>
    <small role="status">{focused&&(demoMode?"Sample locations · You can also type any address.":notice||"Enter an address or choose a suggestion.")}</small>
  </div>;
}
