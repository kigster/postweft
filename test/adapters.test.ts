import {test,expect} from "bun:test";
import {publish,preflight,socialText} from "../src/adapters";
import type {Draft} from "../src/core";
const base:Draft={platform:"bluesky",title:"Test",body:"Hello 🚀",canonical:"https://example.com/post"};
test("missing credentials and oversized text fail preflight",()=>{
 expect(()=>preflight(base,{})).toThrow();
 expect(()=>preflight({...base,body:"x".repeat(300)},{BLUESKY_HANDLE:"test",BLUESKY_APP_PASSWORD:"test"})).toThrow();
});
test("Bluesky link facet uses UTF-8 byte offsets",async()=>{
 const calls:any[]=[];
 const request=(async (_url:unknown,init?:RequestInit)=>{
 calls.push(JSON.parse(String(init?.body)));
 return Response.json(calls.length===1?{did:"did:plc:test",accessJwt:"fake"}:{uri:"at://did:plc:test/app.bsky.feed.post/test"});
 }) as typeof fetch;
 await publish(base,{BLUESKY_HANDLE:"test",BLUESKY_APP_PASSWORD:"fake"},request);
 const record=calls[1].record;
 const {byteStart,byteEnd}=record.facets[0].index;
 expect(new TextDecoder().decode(new TextEncoder().encode(record.text).slice(byteStart,byteEnd))).toBe(base.canonical);
});
test("Mastodon sends approved text plus canonical URL",async()=>{
 const d:Draft={...base,platform:"mastodon"};
 const request=(async (_url:unknown,init?:RequestInit)=>{
 expect(JSON.parse(String(init?.body)).status).toBe(socialText(d));
 return Response.json({url:"https://example.social/@test/1"});
 }) as typeof fetch;
 expect(await publish(d,{MASTODON_INSTANCE:"https://example.social",MASTODON_ACCESS_TOKEN:"fake"},request)).toBe("https://example.social/@test/1");
});
test("Hashnode GraphQL errors fail closed",async()=>{
 const request=(async()=>Response.json({errors:[{message:"denied"}]})) as unknown as typeof fetch;
 await expect(publish({...base,platform:"hashnode"},{HASHNODE_TOKEN:"fake",HASHNODE_PUBLICATION_ID:"test"},request)).rejects.toThrow();
});
test("LinkedIn requires returned post identifier",async()=>{
 const request=(async()=>new Response(null,{status:201,headers:{"x-restli-id":"urn:li:share:123"}})) as unknown as typeof fetch;
 expect(await publish({...base,platform:"linkedin"},{LINKEDIN_ACCESS_TOKEN:"fake",LINKEDIN_AUTHOR_URN:"urn:li:person:test"},request)).toBe("urn:li:share:123");
});
