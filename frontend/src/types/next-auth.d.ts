import 'next-auth';
import 'next-auth/jwt';
import type { Role } from '@/lib/types';

declare module 'next-auth' {
  interface User {
    role: Role;
    accessToken: string;
    username?: string;
    registrationNo?: string;
  }
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      username?: string;
      role: Role;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    role?: Role;
    accessToken?: string;
    username?: string;
    uid?: string;
  }
}
