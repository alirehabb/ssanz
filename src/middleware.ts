import { NextResponse, type NextRequest } from "next/server";

/**
 * Which funnels are live. Defaults to the schools funnel only; set FUNNELS_LIVE="b2c,b2b" in Vercel to turn the parents funnel back on
 * (no rebuild needed, it is read at request time). Disabled funnels return 404 and `/` goes to the first live one.
 */
const live = (process.env.FUNNELS_LIVE ?? "b2b").split(",").map((s) => s.trim());

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/") return NextResponse.redirect(new URL(live.includes("b2c") ? "/parents" : "/schools", req.url));
  const funnel = pathname.startsWith("/parents") ? "b2c" : "b2b";
  return live.includes(funnel) ? NextResponse.next() : NextResponse.rewrite(new URL("/_not-found-funnel", req.url), { status: 404 });
}

export const config = { matcher: ["/", "/parents/:path*", "/schools/:path*"] };
