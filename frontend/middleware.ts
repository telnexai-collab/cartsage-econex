import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Simple middleware - auth checks will be done in components
export async function middleware(req: NextRequest) {
  return NextResponse.next()
}

export const config = {
  matcher: ['/dashboard/:path*', '/auth/:path*'],
}

