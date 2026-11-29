import { NextResponse, type NextRequest } from "next/server";
import { getLabAccess } from "@/lib/lab-access";
import { createLabToken, labFolderOf } from "@/lib/lab-links";
import { isLabPath } from "@/services/lab";

/** Shared Lab: turns "Open" into a 2-hour viewer link, for Lab members and platform admins. */
export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("path") ?? "";
  if (!(await getLabAccess())) return NextResponse.redirect(new URL("/lab", request.url));
  if (!isLabPath(key)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const token = createLabToken(labFolderOf(key));
  const encoded = key.split("/").map(encodeURIComponent).join("/");
  return NextResponse.redirect(new URL(`/lab-view/${token}/${encoded}`, request.url));
}
