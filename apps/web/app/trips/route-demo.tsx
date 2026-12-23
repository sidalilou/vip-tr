import {useState} from "react";

export function RouteDemo(){
  const [playing,setPlaying]=useState(false);
  return <section id="sample-map" className="routeDemo" aria-label="Sample trip simulation">
    <p className="eyebrow">Route simulation</p>
    <h2>Along the bay.</h2>
    <p>Illustrative SFO to San Francisco route. Not your trip, live GPS or an arrival estimate.</p>
    <svg viewBox="0 0 400 295" role="img" aria-label="Illustrated map from SFO north to San Francisco">
      <defs>
        <pattern id="roads" width="23" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
          <path d="M0 16V0H23" stroke="#476271" fill="none" strokeWidth="1"/>
        </pattern>
        <path id="peninsula" d="M23 50l53-10 27 14 50-25 37 8 24 36-18 32 18 34-8 22 25 19-6 34 40 13 7 40 35 28H50L63 188z"/>
        <path id="ride" d="M244 245L208 230 184 195 193 176 161 142 177 113 160 94 174 67"/>
      </defs>
      <rect width="400" height="295" fill="#0c2a40"/>
      <path d="M400 54l-48 31-17 56 22 8-36 53 9 29 70 56zM0 0h144l-33 21-40-3-71 18z" fill="#233e4c"/>
      <use href="#peninsula" fill="#223d49"/><use href="#peninsula" fill="url(#roads)"/>
      <path d="M197 71l47 10 33-16 81 34M96 54 91 13M106 62l-8 181 62 52" stroke="#627887" fill="none" strokeWidth="2"/>
      <use href="#ride" stroke="#edca91" fill="none" strokeWidth="4" strokeLinejoin="round"/>
      <g fill="#faf7f0" fontSize="14"><text x="94" y="25">San Francisco</text><text x="251" y="270">SFO</text><text x="246" y="156" fill="#95b4c6" fontFamily="Georgia" fontStyle="italic">The Bay</text></g>
      <g fill="#edca91"><circle cx="244" cy="245" r="6"/><circle cx="174" cy="67" r="6"/></g>
      <circle className={playing?"marker moving":"marker"} r="8" stroke="#edca91" strokeWidth="4" fill="#fff"/>
    </svg>
    <button className="primary" onClick={()=>setPlaying(!playing)}>{playing?"Reset simulation":"Play simulation"}</button>
  </section>;
}
