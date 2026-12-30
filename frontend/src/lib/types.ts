// Variant 2: A = Study room (resource), B = Booking
export type Role = 'student' | 'staff' | 'admin';

export interface Resource {
  id: string;
  name: string;
  building: string;
  floor: number | null;
  capacity: number;
  amenities: string[];
  description: string;
  available: boolean;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ResourcePage {
  data: Resource[];
  meta: PageMeta;
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface Booking {
  id: string;
  roomId: string;
  roomName: string;
  userName?: string;
  startTime: string;
  endTime: string;
  purpose?: string;
  status: BookingStatus;
  createdAt?: string;
  /** true while an optimistic booking is waiting for the API */
  optimistic?: boolean;
}

export interface NewBooking {
  roomId: string;
  startTime: string;
  endTime: string;
  purpose?: string;
}

export interface ApiErrorBody {
  error?: { code?: string; message?: string; conflict?: { startTime: string; endTime: string } };
}
