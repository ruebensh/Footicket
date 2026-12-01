import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL('/', request.url), 303);
  response.cookies.set('ft_session', '', { httpOnly: true, path: '/', maxAge: 0 });
  return response;
}
