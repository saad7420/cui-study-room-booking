import { render, screen } from '@testing-library/react';
import ResourceCard from './resource-card';
import type { Resource } from '@/lib/types';

const room: Resource = {
  id: 'r1',
  name: 'Library Study Room 1',
  building: 'Library',
  floor: 1,
  capacity: 6,
  amenities: ['Whiteboard', 'Power sockets'],
  description: '',
  available: true,
};

describe('ResourceCard', () => {
  it('shows its availability and capacity', () => {
    render(<ResourceCard resource={room} />);
    expect(screen.getByTestId('availability')).toHaveTextContent('Available');
    expect(screen.getByText('Seats 6 people')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Library Study Room 1' })).toHaveAttribute('href', '/resources/r1');
  });

  it('shows "Unavailable" when the room is closed', () => {
    render(<ResourceCard resource={{ ...room, available: false }} />);
    expect(screen.getByTestId('availability')).toHaveTextContent('Unavailable');
  });
});
