// Cache static assets only; never cache live financial API responses.
if("serviceWorker" in navigator && window.isSecureContext && !["localhost","127.0.0.1"].includes(location.hostname)){
 window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
}
