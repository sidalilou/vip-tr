"use client";

import { useState } from "react";

export function Install() {
  const [notice,setNotice]=useState("");
  async function enableOfflineNotice() {
    if (!("serviceWorker" in navigator)) {
      setNotice("Offline notices are unavailable in this browser.");
      return;
    }
    try {
      await navigator.serviceWorker.register(`${process.env.NEXT_PUBLIC_BASE_PATH}/sw.js`);
      setNotice("Offline notice enabled. Booking still requires a connection.");
    } catch {
      setNotice("Could not enable offline notices. Check your browser settings.");
    }
  }
  return <details className="installHelp">
    <summary>Add Auvrélis to your phone</summary>
    <p>iPhone: in Safari, tap Share, then Add to Home Screen. Android: in Chrome, open the menu and tap Install app or Add to Home screen.</p>
    <p>Booking and trip details require an internet connection.</p>
    {process.env.NODE_ENV==="production"&&<button className="option" onClick={enableOfflineNotice}>Enable offline notice on this device</button>}
    <p role="status">{notice}</p>
  </details>;
}
