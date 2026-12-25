import type { Draft } from "./core";
import { publishDevto } from "./publish";
type Env = Record<string,string|undefined>;
const keys = {devto:["DEVTO_API_KEY"],bluesky:["BLUESKY_HANDLE","BLUESKY_APP_PASSWORD"],mastodon:["MASTODON_INSTANCE","MASTODON_ACCESS_TOKEN"],hashnode:["HASHNODE_TOKEN","HASHNODE_PUBLICATION_ID"],linkedin:["LINKEDIN_ACCESS_TOKEN","LINKEDIN_AUTHOR_URN"]} as const;
export function socialText(d:Draft) { return d.body.trim()+"\n\n"+d.canonical; }
export function preflight(d:Draft, env:Env=process.env) {
  if(d.platform==="manual") throw Error("Manual submission only");
  for(const key of keys[d.platform]) if(!env[key]) throw Error("Missing "+key);
  const text=socialText(d);
  if(d.platform==="bluesky" && ([...new Intl.Segmenter().segment(text)].length>300 || new TextEncoder().encode(text).length>3000)) throw Error("Bluesky text too long");
  if(d.platform==="mastodon") {
    const u=new URL(env.MASTODON_INSTANCE!);
    if(u.protocol!=="https:" || u.username || u.password || u.pathname!=="/" || u.search || u.hash) throw Error("Use an HTTPS Mastodon instance origin");
    if([...text].length>500) throw Error("Mastodon text exceeds conservative 500 character limit");
  }
  if(d.platform==="linkedin" && (!/^urn:li:(person|organization):[A-Za-z0-9_-]+$/.test(env.LINKEDIN_AUTHOR_URN!) || text.length>3000)) throw Error("Invalid LinkedIn author or text too long");
}
export async function publish(d:Draft, env:Env=process.env, request:typeof fetch=fetch):Promise<string> {
  preflight(d,env);
  const text=socialText(d);
  async function post(url:string,body:unknown,token?:string,headers:Record<string,string>={}) {
    const r=await request(url,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{}),...headers},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(30000)});
    if(!r.ok) throw Error("Publish HTTP "+r.status+"; inspect remote before retry");
    return r;
  }
  switch(d.platform) {
    case "devto": return publishDevto(d);
    case "bluesky": {
      const session=await (await post("https://bsky.social/xrpc/com.atproto.server.createSession",{identifier:env.BLUESKY_HANDLE,password:env.BLUESKY_APP_PASSWORD})).json() as {did:string;accessJwt:string};
      if(!session.did || !session.accessJwt) throw Error("Invalid Bluesky session");
      const end=new TextEncoder().encode(text).length;
      const start=end-new TextEncoder().encode(d.canonical).length;
      const result=await (await post("https://bsky.social/xrpc/com.atproto.repo.createRecord",{repo:session.did,collection:"app.bsky.feed.post",record:{$type:"app.bsky.feed.post",text,createdAt:new Date().toISOString(),facets:[{index:{byteStart:start,byteEnd:end},features:[{$type:"app.bsky.richtext.facet#link",uri:d.canonical}]}]}},session.accessJwt)).json() as {uri?:string};
      if(!result.uri?.startsWith("at://")) throw Error("Missing Bluesky record URI");
      return result.uri;
    }
    case "mastodon": {
      const result=await (await post(new URL("/api/v1/statuses",env.MASTODON_INSTANCE!).href,{status:text,visibility:"public"},env.MASTODON_ACCESS_TOKEN)).json() as {url?:string};
      if(!result.url) throw Error("Missing Mastodon URL"); return result.url;
    }
    case "hashnode": {
      const result=await (await post("https://gql.hashnode.com",{query:"mutation Publish($input: PublishPostInput!) { publishPost(input: $input) { post { url } } }",variables:{input:{publicationId:env.HASHNODE_PUBLICATION_ID,title:d.title,contentMarkdown:d.body,originalArticleURL:d.canonical}}},env.HASHNODE_TOKEN)).json() as {errors?:unknown[];data?:{publishPost?:{post?:{url?:string}}}};
      const url=result.data?.publishPost?.post?.url;
      if(result.errors?.length || !url) throw Error("Hashnode publication not confirmed"); return url;
    }
    case "linkedin": {
      const r=await post("https://api.linkedin.com/v2/ugcPosts",{author:env.LINKEDIN_AUTHOR_URN,lifecycleState:"PUBLISHED",specificContent:{"com.linkedin.ugc.ShareContent":{shareCommentary:{text},shareMediaCategory:"NONE"}},visibility:{"com.linkedin.ugc.MemberNetworkVisibility":"PUBLIC"}},env.LINKEDIN_ACCESS_TOKEN,{"X-Restli-Protocol-Version":"2.0.0"});
      const id=r.headers.get("x-restli-id"); if(!id) throw Error("Missing LinkedIn post ID"); return id;
    }
    default: throw Error("Unsupported platform");
  }
}
