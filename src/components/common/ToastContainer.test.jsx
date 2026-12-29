import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { ToastProvider, useToast } from './ToastContainer';

const Trigger = () => {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast.success('Saved')}>ok</button>
      <button onClick={() => toast.error('Boom', 1000)}>bad</button>
    </>
  );
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('shows toasts by type and removes them after their duration', () => {
  render(
    <ToastProvider>
      <Trigger />
    </ToastProvider>
  );
  act(() => screen.getByText('ok').click());
  act(() => screen.getByText('bad').click());
  expect(screen.getByText('Saved').parentElement).toHaveClass('toast-success');
  expect(screen.getByText('Boom').parentElement).toHaveClass('toast-error');

  act(() => jest.advanceTimersByTime(1000));
  expect(screen.queryByText('Boom')).not.toBeInTheDocument();
  expect(screen.getByText('Saved')).toBeInTheDocument();

  act(() => jest.advanceTimersByTime(3000));
  expect(screen.queryByText('Saved')).not.toBeInTheDocument();
});

it('useToast throws outside a provider', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<Trigger />)).toThrow(/ToastProvider/);
  console.error.mockRestore();
});
