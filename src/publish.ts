import type { Draft } from "./core";
export async function publishDevto(d: Draft):Promise<string> {
  if (d.platform !== "devto") throw Error("Manual destinations cannot auto-publish");
  const key = process.env.DEVTO_API_KEY;
  if (!key) throw Error("Missing DEVTO_API_KEY");
  const r = await fetch("https://dev.to/api/articles",{method:"POST",headers:{"api-key":key,"Content-Type":"application/json"},body:JSON.stringify({article:{title:d.title,body_markdown:d.body,canonical_url:d.canonical,published:true}}),signal:AbortSignal.timeout(30000)});
  if (!r.ok) throw Error("DEV HTTP "+r.status+"; inspect remote before retrying");
  const data = await r.json() as {url?:string};
  if (!data.url) throw Error("Missing remote URL; reconcile manually");
  return data.url;
}
