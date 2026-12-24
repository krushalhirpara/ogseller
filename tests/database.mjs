import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const db = new PGlite();
const ids = [1, 2, 3].map((n) => "00000000-0000-4000-8000-00000000000" + n);
await db.exec(`create role service_role;create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,banned_until timestamptz,raw_app_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid',true)::uuid $$;
grant usage on schema auth to authenticated;
insert into auth.users(id,email_confirmed_at) values ('${ids[0]}',now()),('${ids[1]}',now()),('${ids[2]}',null);`);
await db.exec(
  readFileSync("supabase/migrations/202612200001_workspace.sql", "utf8"),
);
// Exercise the original schema in isolation before testing the later upgrades.
await db.exec(
  `begin; set local role authenticated; set local test.uid='${ids[0]}'`,
);
await db.exec(
  `select create_workspace('{"name":"Test","business_type":"Company","owner_name":"Owner","mobile":"9876543210","email":"demo@example.invalid","address":"Street","state":"Gujarat","city":"Surat","pin":"395001"}',array['Amazon'],1,'Manual')`,
);
assert.equal(
  (
    await db.query(
      "select count(*)::int as count from business_members join businesses on businesses.id=business_members.business_id join business_settings using(business_id) join marketplace_accounts using(business_id) where user_id=auth.uid()",
    )
  ).rows[0].count,
  1,
);
await db.exec(`set local test.uid='${ids[1]}'`);
assert.equal((await db.query("select * from businesses")).rows.length, 0);
await db.exec("rollback");
await db.exec(
  readFileSync("supabase/migrations/202612200002_operations.sql", "utf8"),
);
await db.exec(
  readFileSync("supabase/migrations/202612200003_platform.sql", "utf8"),
);
await db.exec(
  "create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert on storage.objects to authenticated",
);
await db.exec(
  readFileSync("supabase/migrations/202612200004_evidence.sql", "utf8"),
);
await db.exec(
  readFileSync("supabase/migrations/202612200005_access.sql", "utf8"),
);
await db.exec(
  readFileSync("supabase/migrations/202612210006_jobs.sql", "utf8"),
);
await db.exec(
  readFileSync("supabase/migrations/202612210007_recovery.sql", "utf8"),
);
await db.exec("create role supabase_auth_admin");
await db.exec(
  readFileSync(
    "supabase/migrations/202612210008_google_registration.sql",
    "utf8",
  ),
);
await db.exec(
  readFileSync("supabase/migrations/202612230009_razorpay.sql", "utf8"),
);
await db.exec(
  readFileSync("supabase/migrations/202612230010_auth_access.sql", "utf8"),
);
const preflight = "select begin_google_signup('demo@example.invalid')";
const hook =
  'select check_google_signup(\'{"user":{"email":"Demo@example.invalid","app_metadata":{"provider":"google"}}}\') as result';
await db.exec("set role anon");
await assert.rejects(db.exec(preflight), /permission/);
await assert.rejects(db.exec(hook), /permission/);
await db.exec("reset role; set role supabase_auth_admin");
assert.equal((await db.query(hook)).rows[0].result.error.http_code, 403);
await db.exec("reset role; set role service_role");
await db.exec(preflight);
await db.exec("reset role; set role supabase_auth_admin");
assert.deepEqual((await db.query(hook)).rows[0].result, {});
assert.equal((await db.query(hook)).rows[0].result.error.http_code, 403);
await db.exec("reset role");
const as = async (i) =>
  db.exec(`set role authenticated; set test.uid='${ids[i]}'`);
const rows = async (sql) => (await db.query(sql)).rows;
const create = async (channel = "Amazon") =>
  (
    await rows(
      `select create_seller_workspace('{"brand":"Demo","name":"Store","owner_name":"Test","business_type":"Company","mobile":"9876543210","email":"a@example.com","address":"A","city":"Mumbai","state":"MH","pin":"400001"}',array['${channel}'],12.50,'Manual') as id`,
    )
  )[0].id;
await as(2);
assert.equal((await rows("select access_enabled() as ok"))[0].ok, false);
await assert.rejects(
  rows("insert into profiles(id,full_name) values (auth.uid(),'Unverified')"),
  /row-level security/,
);
await assert.rejects(create(), /Verification/);
await as(0);
const initProfile = async (name) =>
  rows(
    `insert into profiles(id,full_name) values ('${ids[0]}','${name}') on conflict(id) do nothing`,
  );
await initProfile("Original");
await initProfile("Returning");
const a = await create();
await db.exec("reset role");
await db.exec(
  readFileSync("supabase/migrations/202612240011_ajio.sql", "utf8"),
);
await db.exec(
  readFileSync("supabase/migrations/202612240012_connections.sql", "utf8"),
);
await db.exec(
  readFileSync("supabase/migrations/202612240013_multi_accounts.sql", "utf8"),
);
await db.exec("set role service_role");
await db.exec(
  "insert into seller_connections values ('" + a + "','amazon','fixture')",
);
await db.exec(
  "insert into seller_connections(business_id,provider,credential,label) values ('" +
    a +
    "','amazon','fixture2','Second')",
);
assert.equal((await rows("select id from seller_connections")).length, 2);
await assert.rejects(
  rows(
    "insert into seller_connections(business_id,provider,credential,label) values ('" +
      a +
      "','amazon','fixture3','second')",
  ),
  /unique/,
);
await db.exec("reset role");
await as(0);
await assert.rejects(rows("select * from seller_connections"), /permission/);
await assert.rejects(rows("delete from seller_connections"), /permission/);
await rows(
  "select set_markets('" +
    a +
    "',array['Meesho','Flipkart','Amazon','Myntra','AJIO'])",
);
assert.equal(
  (await rows("select marketplace from marketplace_accounts")).length,
  5,
);
await db.exec("begin");
await rows(
  `select post_report('${a}','AJIO','Order',repeat('b',64),'ajio.csv','{}','[{"reference":"A1","date":"2026-05-01"}]')`,
);
assert.equal(
  (await rows("select marketplace from report_batches"))[0].marketplace,
  "AJIO",
);
await db.exec("rollback");
await rows("select set_markets('" + a + "',array['Amazon'])");
await initProfile("Again");
assert.deepEqual(await rows("select full_name,is_super_admin from profiles"), [
  { full_name: "Original", is_super_admin: false },
]);
assert.equal((await rows("select * from business_members")).length, 1);
await assert.rejects(create("invalid"), /check constraint/);
assert.equal((await rows("select * from businesses")).length, 1);
const ticket = (
  await rows(
    "insert into tickets(business_id,category,priority,message) values('" +
      a +
      "','Test','Normal','Test') returning id",
  )
)[0].id;
await rows(
  "insert into ticket_messages(ticket_id,body) values('" +
    ticket +
    "','Reply')",
);
await rows(
  "insert into storage.objects values('ogseller-support','" +
    a +
    "/" +
    ticket +
    "/evidence')",
);
assert.equal((await rows("select * from storage.objects")).length, 1);
await as(1);
assert.deepEqual(await rows("select * from storage.objects"), []);
assert.deepEqual(await rows("select * from ticket_messages"), []);
await as(0);
const batchSql = `select post_report('${a}','Amazon','Order',repeat('a',64),'sample.csv','{}','[{"reference":"01","date":"2026-05-01"}]') as id`;
const batch = (await rows(batchSql))[0].id;
const queue = batchSql
  .replace("post_report", "queue_report")
  .replace("repeat('a'", "repeat('c'");
const queued = (await rows(queue))[0].id;
const runJob = async (mode) =>
  (
    await rows(
      "select process_report('" + queued + "','" + mode + "') as state",
    )
  )[0].state;
await assert.rejects(rows(queue), /duplicate/);
await assert.rejects(rows("select payload from import_jobs"), /permission/);
await as(1);
await assert.rejects(runJob("retry"), /Unauthorized/);
assert.deepEqual(await rows("select id from import_jobs"), []);
await as(0);
assert.equal(await runJob("run"), "Failed");
assert.equal((await rows("select id from report_batches")).length, 1);
const second = (
  await rows(queue.replace('01",', '02",').replace("repeat('c'", "repeat('d'"))
)[0].id;
const complete = () => rows("select process_report('" + second + "') as state");
const resume = async () =>
  (await rows("select resume_imports('" + a + "') as n"))[0].n;
assert.equal(await resume(), 0);
await db.exec(
  "reset role;update import_jobs set created_at=now()-interval '2 minutes' where id='" +
    second +
    "'",
);
await as(1);
await assert.rejects(resume(), /Unauthorized/);
assert.deepEqual(
  (await rows("select export_manifest('" + a + "') as manifest"))[0].manifest,
  [],
);
await as(0);
assert.equal(await resume(), 1);
assert.equal(await resume(), 0);
const manifest = (
  await rows("select export_manifest('" + a + "') as manifest")
)[0].manifest;
assert.equal(manifest.length, 2);

assert.equal((await complete())[0].state, "Completed");
const saved = (
  await rows("select batch_id from import_jobs where id='" + second + "'")
)[0].batch_id;
await rows("select reverse_report('" + a + "','" + saved + "')");
assert.equal(
  (await rows("select export_manifest('" + a + "') as manifest"))[0].manifest
    .length,
  1,
);
assert.equal(
  (
    await rows(
      "select * from seller_entries where batch_id in ('" +
        manifest.map((x) => x.id).join("','") +
        "')",
    )
  ).length,
  2,
);
assert.equal(await runJob("retry"), "Failed");
assert.equal(
  (await rows("select attempts from import_jobs where id='" + queued + "'"))[0]
    .attempts,
  2,
);
const cancelled = (await rows(queue.replace("repeat('c'", "repeat('e'")))[0].id;
assert.equal(
  (
    await rows("select process_report('" + cancelled + "','cancel') as state")
  )[0].state,
  "Cancelled",
);

await assert.rejects(rows(batchSql), /duplicate/);
await assert.rejects(
  rows(batchSql.replace("repeat('a'", "repeat('b'")),
  /duplicate/,
);
await as(1);
assert.deepEqual(await rows("select * from seller_entries"), []);
await assert.rejects(rows(batchSql), /Unauthorized/);
await assert.rejects(
  rows("select reverse_report('" + a + "','" + batch + "')"),
  /Unauthorized/,
);
await as(0);
await rows("select reverse_report('" + a + "','" + batch + "')");
assert.equal(
  (await rows("select * from seller_entries where not reversed")).length,
  0,
);
assert.equal(await runJob("retry"), "Completed");
assert.equal(await runJob("retry"), "Completed");
assert.equal(
  (await rows("select * from seller_entries where not reversed")).length,
  1,
);
await as(1);
await assert.rejects(initProfile("Other"), /row-level/);
for (const t of [
  "profiles",
  "businesses",
  "business_settings",
  "business_members",
  "notifications",
  "marketplace_accounts",
  "audit_logs",
  "user_preferences",
])
  assert.deepEqual(await rows("select * from " + t), []);
await assert.rejects(
  rows(`select set_markets('${a}',array['Myntra'])`),
  /access/,
);
await assert.rejects(
  rows(
    `insert into business_members(business_id,user_id,role) values ('${a}','${ids[1]}','owner')`,
  ),
  /row-level/,
);
await create();
await assert.rejects(
  rows("update profiles set is_super_admin=true"),
  /permission/,
);
await assert.rejects(
  rows(`update user_preferences set business_id='${a}'`),
  /foreign key/,
);
await as(0);
await rows(
  `insert into business_members(business_id,user_id,role) values ('${a}','${ids[1]}','viewer')`,
);
await as(1);
assert.deepEqual(
  await rows(`update businesses set name='Wrong' where id='${a}' returning id`),
  [],
);
assert.deepEqual(
  await rows(
    `update business_members set role='manager' where business_id='${a}' returning role`,
  ),
  [],
);
for (const role of ["accountant", "manager"]) {
  await as(0);
  await rows(
    `update business_members set role='${role}' where user_id='${ids[1]}'`,
  );
  await as(1);
  assert.equal(
    (
      await rows(
        `update business_settings set packaging=23.45 where business_id='${a}' returning packaging`,
      )
    ).length,
    1,
  );
  assert.equal(
    (
      await rows(
        `update businesses set name='Edited' where id='${a}' returning id`,
      )
    ).length,
    role === "manager" ? 1 : 0,
  );
}
await as(0);
assert.equal((await rows("select name from businesses"))[0].name, "Edited");
assert.equal(
  (await rows("select packaging from business_settings"))[0].packaging,
  "23.45",
);
assert.deepEqual(await rows("select * from admin_directory()"), []);
await assert.rejects(
  rows("select confirm_sandbox('" + a + "',199)"),
  /permission/,
);
await db.exec(
  "reset role;insert into sandbox_orders(id,business_id,plan,rupees,days) values('" +
    a +
    "','" +
    a +
    "','Starter',199,30);set role service_role",
);
const paid = async (amount) =>
  (await rows("select confirm_sandbox('" + a + "'," + amount + ") as ok"))[0]
    .ok;
assert.equal(await paid(198), false);
assert.equal(await paid(199), true);
assert.equal(await paid(199), false);
await db.exec(
  "reset role;insert into razorpay_orders(id,business_id,plan,rupees,days) values('order_test','" +
    a +
    "','Starter',199,30);set role service_role",
);
const confirm = async (amount) =>
  (await rows("select confirm_razorpay('order_test'," + amount + ") as ok"))[0]
    .ok;
assert.equal(await confirm(198), false);
assert.equal(await confirm(199), true);
await as(0);
await assert.rejects(confirm(199), /permission/);
const expiry = async () =>
  (
    await rows(
      "select expires_at::text as expiry from subscriptions where business_id='" +
        a +
        "'",
    )
  )[0].expiry;
const beforeRepeat = await expiry();
await db.exec("reset role;set role service_role");
assert.equal(await confirm(199), true);
await as(0);
assert.equal(await expiry(), beforeRepeat);
await as(0);
assert.equal((await rows("select plan from subscriptions"))[0].plan, "Starter");
await assert.rejects(
  rows("select manage_account('" + ids[1] + "',true)"),
  /Admin required/,
);
await db.exec(
  "reset role; update profiles set is_super_admin=true where id='" +
    ids[0] +
    "'",
);
await as(0);
await rows("select manage_account('" + ids[1] + "',true)");
await as(1);
assert.deepEqual(await rows("select * from businesses"), []);
await assert.rejects(create(), /suspended/);
await as(0);
await rows("select manage_account('" + ids[1] + "',false)");
await rows("select assign_plan('" + a + "','Growth',15,true)");
assert.equal(
  (
    await rows("select trial from subscriptions where business_id='" + a + "'")
  )[0].trial,
  true,
);
await rows("select end_plan('" + a + "')");
assert.equal(
  (
    await rows(
      "select expires_at<=now() as expired from subscriptions where business_id='" +
        a +
        "'",
    )
  )[0].expired,
  true,
);
await db.exec("reset role; set role anon");
await assert.rejects(rows("select * from businesses"), /permission/);
console.log(
  "PostgreSQL migration, onboarding, rollback, persistence, RLS and role checks passed",
);

await db.exec("reset role");
await db.exec(
  readFileSync("supabase/migrations/202612240014_credits.sql", "utf8"),
);
await as(0);
await assert.rejects(
  rows("select confirm_recharge('order_demo',1180)"),
  /permission/,
);
await db.exec("reset role;set role service_role");
await rows(
  "insert into credit_recharges(id,business_id,base,rupees,credits) values ('order_demo','" +
    a +
    "',1000,1180,667)",
);
for (const amount of [1000, 1180, 1180]) {
  assert.equal(
    (
      await rows("select confirm_recharge('order_demo'," + amount + ") as ok")
    )[0].ok,
    amount === 1180,
  );
}
await as(0);
const balance = async () =>
  Number(
    (
      await rows(
        "select balance from credit_wallets where business_id='" + a + "'",
      )
    )[0].balance,
  );
assert.equal(await balance(), 667);
const paidBatch = await rows(
  batchSql.replace("repeat('a'", "repeat('e'").replace('"01"', '"charge1"'),
);
assert.equal(await balance(), 666);
await rows(
  batchSql
    .replace("repeat('a'", "repeat('f'")
    .replace('"01"', '"charge2","status":"Cancelled"'),
);
assert.equal(await balance(), 666);
await rows("select reverse_report('" + a + "','" + paidBatch[0].id + "')");
assert.equal(await balance(), 667);
await db.exec("reset role;update credit_wallets set balance=0");
await as(0);
await assert.rejects(
  rows(batchSql.replace("repeat('a'", "repeat('9'").replace('"01"', '"empty"')),
  /Insufficient order credits/,
);
console.log(
  "Recharge, duplicate confirmation, debit, cancellation, reversal and insufficient credits passed",
);
await db.close();
