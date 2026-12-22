import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: { id: string } }) {
  const id = context.params.id;
  if (!/^upload-[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Not found", { status: 404 });
  try {
    const baseRoot = process.env.VERCEL ? "/tmp/natsuki-scholar" : process.cwd();
    const file = await readFile(path.join(baseRoot, "scratch", "user-uploads", `${id}.pdf`));
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("PDF not found", { status: 404 });
  }
}
