import { test, expect } from "bun:test";
import { Registry, digest } from "../src/core";
import { plan } from "../src/agent";
const draft = {platform:"devto" as const,title:"Test",body:"Article",canonical:"https://example.com/article"};
test("approval and duplicate prevention",async()=>{
 const r = new Registry(":memory:");
 const id=r.save(draft);
 expect(r.save(draft)).toBe(id);
 await expect(r.publish(id,async()=>"remote")).rejects.toThrow();
 r.approve(id);
 expect(await r.publish(id,async()=>"https://dev.to/test")).toBe("https://dev.to/test");
 await expect(r.publish(id,async()=>"duplicate")).rejects.toThrow();
 expect(()=>r.save({...draft,body:"changed"})).toThrow();
});
test("ambiguous failure cannot automatically retry",async()=>{
 const r=new Registry(":memory:");const id=r.save(draft);r.approve(id);
 await expect(r.publish(id,async()=>{throw Error("timeout")})).rejects.toThrow();
 expect(r.get(id).state).toBe("sending");
 await expect(r.publish(id,async()=>"duplicate")).rejects.toThrow();
});
test("model cannot change destination",async()=>{
 const d=await plan({...draft,guidelines:""},async()=>JSON.stringify({...draft,canonical:"https://evil.example",platform:"manual"}));
 expect(digest(d)).toBe(digest(draft));
});
