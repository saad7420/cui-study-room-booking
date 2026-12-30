import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { getServerSession } from 'next-auth';
import { getToken } from 'next-auth/jwt';
import { cookies, headers } from 'next/headers';
import { API_BASE_URL } from './config';
import type { Role } from './types';

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 },
  pages: { signIn: '/login' },
  providers: [
    CredentialsProvider({
      name: 'Campus account',
      credentials: {
        username: { label: 'Username', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      // Calls the login endpoint of the Express API.
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) return null;
        const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: credentials.username, password: credentials.password }),
          cache: 'no-store',
        });
        if (!res.ok) return null;
        const { accessToken, user } = await res.json();
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username,
          role: user.role as Role,
          registrationNo: user.registrationNo,
          accessToken,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.accessToken = user.accessToken;
        token.username = user.username;
        token.uid = user.id;
      }
      return token;
    },
    // The session exposes the role (needed by the UI); the API access token
    // stays inside the encrypted JWT cookie and is only read on the server.
    async session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.role = token.role as Role;
      session.user.username = token.username as string | undefined;
      return session;
    },
  },
};

export const getSession = () => getServerSession(authOptions);

/** Reads the API access token from the NextAuth JWT cookie (server only). */
export async function getAccessToken(): Promise<string | null> {
  const req = {
    headers: Object.fromEntries(headers().entries()),
    cookies: Object.fromEntries(cookies().getAll().map((c) => [c.name, c.value])),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const token = await getToken({ req: req as any, secret: process.env.NEXTAUTH_SECRET });
  return (token?.accessToken as string | undefined) ?? null;
}
