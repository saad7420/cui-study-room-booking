import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BookingForm from './booking-form';

const rooms = [
  { id: 'r1', name: 'Library Study Room 1' },
  { id: 'r2', name: 'CS Block Discussion Room' },
];

describe('BookingForm', () => {
  it('shows validation messages for empty input and does not submit', async () => {
    const onSubmit = jest.fn();
    render(<BookingForm resources={rooms} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: /book room/i }));

    expect(screen.getByText('Please choose a study room.')).toBeInTheDocument();
    expect(screen.getByText('Please choose a date.')).toBeInTheDocument();
    expect(screen.getByText('Start time is required.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows the API 409 message next to the form', () => {
    render(
      <BookingForm
        resources={rooms}
        onSubmit={jest.fn()}
        apiError={{ status: 409, message: 'Time slot overlaps another booking' }}
      />,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Booking conflict (409)');
    expect(alert).toHaveTextContent('Time slot overlaps another booking');
  });
});
