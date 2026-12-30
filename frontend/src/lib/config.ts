// Server-side only: the API base URL comes from an environment variable
// (set in Vercel project settings, never committed).
export const API_BASE_URL = (process.env.API_BASE_URL || 'http://localhost:4000').replace(/\/$/, '');

export const STUDENT = {
  name: process.env.NEXT_PUBLIC_STUDENT_NAME || 'M. Saad Mehmood',
  regNo: process.env.NEXT_PUBLIC_STUDENT_REGNO || 'SP23-BAI-036',
};
