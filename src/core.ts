import { createHash } from "node:crypto";
import { Database } from "bun:sqlite";
export type Draft = { platform: "devto" | "manual" | "bluesky" | "mastodon" | "hashnode" | "linkedin"; title: string; body: string; canonical: string };
export function validate(d: unknown): Draft {
  if (!d || typeof d !== "object") throw Error("Invalid draft");
  const x = d as Draft;
  if (!["devto","manual","bluesky","mastodon","hashnode","linkedin"].includes(x.platform) || typeof x.title !== "string" || !x.title.trim() || typeof x.body !== "string" || !x.body.trim() || typeof x.canonical !== "string" || new URL(x.canonical).protocol !== "https:") throw Error("Invalid draft fields");
  return {platform:x.platform,title:x.title,body:x.body,canonical:x.canonical};
}
export const digest = (d: Draft) => createHash("sha256").update(JSON.stringify(validate(d))).digest("hex");
export class Registry {
  db: Database;
  constructor(path: string) {
    this.db = new Database(path);
    this.db.run("CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, destination TEXT NOT NULL UNIQUE, draft TEXT NOT NULL, state TEXT NOT NULL, remote TEXT)");
  }
  save(d: Draft) {
    d = validate(d);
    const id = digest(d);
    this.db.run("INSERT INTO posts VALUES (?, ?, ?, 'draft', NULL) ON CONFLICT(id) DO NOTHING", [id, JSON.stringify([d.platform,d.canonical]), JSON.stringify(d)]);
    return id;
  }
  get(id: string) {
    const row = this.db.query("SELECT * FROM posts WHERE id = ?").get(id) as {id:string,draft:string,state:string,remote:string|null}|null;
    if (!row) throw Error("Unknown draft");
    const draft = validate(JSON.parse(row.draft));
    if (digest(draft) !== id) throw Error("Draft hash mismatch");
    return {...row,draft};
  }
  approve(id: string) {
    this.get(id);
    if (!this.db.run("UPDATE posts SET state='approved' WHERE id=? AND state='draft'",[id]).changes) throw Error("Not a pending draft");
  }
  async publish(id: string, send: (d: Draft)=>Promise<string>) {
    const {draft} = this.get(id);
    if (!this.db.run("UPDATE posts SET state='sending' WHERE id=? AND state='approved'",[id]).changes) throw Error("Draft not approved or already attempted");
    // Ambiguous failures deliberately remain in sending state. Never retry automatically.
    const remote = await send(draft);
    this.db.run("UPDATE posts SET state='published',remote=? WHERE id=? AND state='sending'",[remote,id]);
    return remote;
  }
  list() { return this.db.query("SELECT id,destination,state,remote FROM posts").all(); }
}
