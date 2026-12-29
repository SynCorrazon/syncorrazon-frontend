import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DeviceSwitchGate, TakeoverApprovalPrompt } from './DeviceSession';

const setup = (session) => {
  const onSwitch = jest.fn();
  const onCancel = jest.fn();
  render(<DeviceSwitchGate session={session} onSwitch={onSwitch} onCancel={onCancel} />);
  return { onSwitch, onCancel };
};

describe('DeviceSwitchGate', () => {
  it('blocked: names the other device and offers switch / sign out', async () => {
    const { onSwitch, onCancel } = setup({
      phase: 'blocked',
      activeDevice: { deviceLabel: 'Chrome on Windows' },
    });
    expect(screen.getByText('Chrome on Windows')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /switch to this device/i }));
    await userEvent.click(screen.getByRole('button', { name: /sign out/i }));
    expect(onSwitch).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });

  it('blocked: shows a server message', () => {
    setup({ phase: 'blocked', message: 'Try again in 1 minute' });
    expect(screen.getByRole('alert')).toHaveTextContent('Try again in 1 minute');
  });

  it('waiting: shows a countdown and a cancel button', async () => {
    const { onCancel } = setup({ phase: 'waiting', expiresAt: Date.now() + 20000 });
    expect(screen.getByText('Waiting for approval')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('denied: offers retry', async () => {
    const { onSwitch } = setup({ phase: 'denied' });
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onSwitch).toHaveBeenCalled();
  });

  it('error: shows the message', () => {
    setup({ phase: 'error', message: 'Server down' });
    expect(screen.getByRole('alert')).toHaveTextContent('Server down');
  });

  it('checking: shows progress only', () => {
    setup({ phase: 'checking' });
    expect(screen.getByText(/checking your account/i)).toBeInTheDocument();
  });
});

describe('TakeoverApprovalPrompt', () => {
  const request = { requestId: 'r1', deviceLabel: 'Safari on iOS', expiresAt: Date.now() + 30000 };

  it('reports the user decision', async () => {
    const onRespond = jest.fn();
    render(<TakeoverApprovalPrompt request={request} busy={false} onRespond={onRespond} />);
    expect(screen.getByText('Safari on iOS')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /no, stay here/i }));
    await userEvent.click(screen.getByRole('button', { name: /yes, switch/i }));
    expect(onRespond).toHaveBeenNthCalledWith(1, false);
    expect(onRespond).toHaveBeenNthCalledWith(2, true);
  });

  it('disables the buttons while busy', () => {
    render(<TakeoverApprovalPrompt request={request} busy onRespond={jest.fn()} />);
    expect(screen.getByRole('button', { name: /yes, switch/i })).toBeDisabled();
  });
});
