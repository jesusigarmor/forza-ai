import { getAuth } from "@/server/auth/auth";

// All Better Auth endpoints: sign-in, sign-up, Google callback, sessions, admin.
export async function GET(request: Request) {
  return getAuth().handler(request);
}

export async function POST(request: Request) {
  return getAuth().handler(request);
}
