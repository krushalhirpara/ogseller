import { spawn } from "node:child_process";
import { account } from "../../../lib/server";
import { originOK } from "../../../lib/guard";
import { createHash } from "node:crypto";
let running = 0;
export async function POST(req: Request) {
  if (!originOK(req))
    return Response.json({ error: "Invalid origin" }, { status: 403 });
  const { user, db } = await account();
  const params = new URL(req.url).searchParams,
    ext = params.get("ext") || "";
  const { data } = await db
    .from("business_members")
    .select("role")
    .eq("user_id", user.id)
    .eq("business_id", params.get("business"))
    .single();
  if (!data || data.role === "viewer")
    return Response.json({ error: "No upload access" }, { status: 403 });
  if (
    !/^(csv|xls|xlsx|zip)$/.test(ext) ||
    !(
      Number(req.headers.get("content-length")) <= 10485760 &&
      Number(req.headers.get("content-length")) > 0
    )
  )
    return Response.json(
      { error: "Choose a supported file up to 10 MB" },
      { status: 400 },
    );
  if (running >= 2)
    return Response.json(
      { error: "Parser busy. Please retry shortly." },
      { status: 429 },
    );
  running++;
  try {
    const input = Buffer.from(await req.arrayBuffer());
    const output = await new Promise<string>((resolve, reject) => {
      const child = spawn(
        process.platform === "win32" ? "python" : "python3",
        ["-I", "worker/parse.py", "report." + ext],
        {
          windowsHide: true,
          timeout: 30000,
          env: {
            NODE_ENV: process.env.NODE_ENV,
            PATH: process.env.PATH,
            SystemRoot: process.env.SystemRoot,
            PYTHONDONTWRITEBYTECODE: "1",
          },
        },
      );
      const chunks: Buffer[] = [];
      let size = 0;
      child.stdout.on("data", (buf: Buffer) => {
        size += buf.length;
        if (size > 20000000) child.kill();
        else chunks.push(buf);
      });
      child.stdin.on("error", reject);
      child.on("error", reject);
      child.on("close", (code) =>
        code ? reject() : resolve(Buffer.concat(chunks).toString()),
      );
      child.stdin.end(input);
    });
    const sheets = JSON.parse(output);
    return Response.json(
      sheets.error
        ? sheets
        : { sheets, hash: createHash("sha256").update(input).digest("hex") },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Parser failed or timed out. Try a smaller file." },
      { status: 422 },
    );
  } finally {
    running--;
  }
}
