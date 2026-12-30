// 회원 탈퇴: 본인이 로그인한 채로 부를 때만. 내가 만든 모임은 다른 참석자에게 넘기고, 올린 파일과 계정을 지운다
import { createClient } from "jsr:@supabase/supabase-js@2";
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST, OPTIONS" };
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "content-type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out({ error: "bad_input" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!, admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""), { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return out({ error: "need_login" }, 401);
  const body = await req.json().catch(() => ({})); if (body?.sure !== "탈퇴") return out({ error: "bad_input" }, 400);
  const id = data.user.id, r = await admin.rpc("leave_gak", { p_user: id }); if (r.error) { console.error(r.error); return out({ error: "leave_failed" }, 500); }
  const by: Record<string, string[]> = {}; for (const f of (r.data || []) as { b: string; n: string }[]) (by[f.b] ||= []).push(f.n);
  for (const [b, L] of Object.entries(by)) for (let i = 0; i < L.length; i += 100) { const q = await admin.storage.from(b).remove(L.slice(i, i + 100)); if (q.error) console.error(b, q.error.message); }
  const d = await admin.auth.admin.deleteUser(id); if (d.error) { console.error(d.error); return out({ error: "leave_failed" }, 500); }
  return out({ ok: true });
});
