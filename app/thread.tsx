import { account } from "../lib/server";
import { redirect } from "next/navigation";
export default async function Thread({
  id,
  business,
  admin = false,
}: {
  id: string;
  business: string;
  admin?: boolean;
}) {
  const { db } = await account();
  const { data } = await db
    .from("ticket_messages")
    .select("body,created_at")
    .eq("ticket_id", id)
    .order("created_at");
  async function reply(f: FormData) {
    "use server";
    const { db } = await account(false);
    const { error } = await db
      .from("ticket_messages")
      .insert({ ticket_id: id, body: String(f.get("body") || "").trim() });
    redirect(
      (admin
        ? "/admin/support?"
        : "/dashboard/support?business=" + business + "&") +
        "result=" +
        (error ? "failed" : "saved"),
    );
  }
  return (
    <details className="panel w-full">
      <summary>Ticket {id.slice(0, 8)} · messages and evidence</summary>
      {data?.map((m, i) => (
        <p className="my-3" key={i}>
          {m.created_at.slice(0, 16)} · {m.body}
        </p>
      ))}
      <form className="fields my-4" action={reply}>
        <label>
          Add message
          <input name="body" maxLength={2000} required />
        </label>
        <button className="notice">Reply</button>
      </form>
      {!admin && (
        <form
          className="fields my-4"
          method="post"
          encType="multipart/form-data"
          action={"/api/evidence?ticket=" + id}
        >
          <label>
            One private PNG, JPEG or PDF up to 5 MB
            <input
              required
              type="file"
              name="file"
              accept="image/png,image/jpeg,application/pdf"
            />
          </label>
          <button className="notice">Attach evidence</button>
        </form>
      )}
      <a href={"/api/evidence?ticket=" + id}>
        Check for attachment and download
      </a>
    </details>
  );
}
