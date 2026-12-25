#!/usr/bin/env bun
import { mkdirSync, readFileSync } from "node:fs";
import matter from "gray-matter";
import { Registry, validate } from "./core";
import { plan, openAIModel } from "./agent";
import { publishDevto } from "./publish";
async function main() {
  const [cmd,arg,canonical,platform="manual",guide] = process.argv.slice(2);
  mkdirSync(".postweft",{recursive:true,mode:0o700});
  const registry = new Registry(".postweft/posts.sqlite");
  switch(cmd) {
    case "plan": {
      const article = matter(readFileSync(arg,"utf8"));
      const input = validate({title:article.data.title,body:article.content,canonical,platform});
      const draft = await plan({...input,guidelines:guide?readFileSync(guide,"utf8"):""},openAIModel);
      console.log(registry.save(draft)); break;
    }
    case "preview": console.log(JSON.stringify(registry.get(arg),null,2)); break;
    case "approve": registry.approve(arg); console.log("Approved "+arg); break;
    case "publish": {
      if (registry.get(arg).draft.platform !== "devto") throw Error("Submit manual drafts yourself");
      if (!process.env.DEVTO_API_KEY) throw Error("Missing DEVTO_API_KEY");
      console.log(await registry.publish(arg,publishDevto)); break;
    }
    case "status": console.log(JSON.stringify(registry.list(),null,2)); break;
    default: console.log("pwt plan FILE CANONICAL [devto|manual] [EDITOR.md] | preview ID | approve ID | publish ID | status");
  }
}
main().catch(e=>{console.error(e instanceof Error?e.message:"Failed");process.exitCode=1});
