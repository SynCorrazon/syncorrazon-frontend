import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ChatOverlay from './ChatOverlay';
import { ToastProvider } from '../common/ToastContainer';

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  window.PointerEvent = MouseEvent;
});

const ChatHarness = ({ initialExpanded = true }) => {
  const [isExpanded, setIsExpanded] = useState(initialExpanded);
  return (
    <ChatOverlay
      currentUser={{ uid: 'u1' }}
      messages={[]}
      onSendMessage={jest.fn()}
      isChatConnected
      isPeerConnected
      isExpanded={isExpanded}
      setIsExpanded={setIsExpanded}
    />
  );
};

const renderChat = () => render(
  <ToastProvider>
    <ChatHarness />
  </ToastProvider>
);

describe('ChatOverlay', () => {
  it('resets a moved panel when chat is closed and reopened', () => {
    renderChat();

    const header = screen.getByText('Watch Chat').closest('.chat-header');
    fireEvent.pointerDown(header, { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(header, { pointerId: 1, clientX: 40, clientY: 20 });
    fireEvent.pointerUp(header, { pointerId: 1 });

    expect(screen.getByRole('button', {
      name: 'Bring watch chat back to its default position',
    })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close watch chat' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open watch chat. Drag to move.' }));

    expect(screen.queryByRole('button', {
      name: 'Bring watch chat back to its default position',
    })).not.toBeInTheDocument();
  });

  it('updates the panel height from the resize grip', () => {
    window.matchMedia = jest.fn().mockReturnValue({ matches: true });
    renderChat();

    const panel = screen.getByText('Watch Chat').closest('.chat-panel');
    panel.getBoundingClientRect = () => ({
      height: 100,
      left: 0,
      right: 320,
      top: 0,
      bottom: 100,
    });

    const resizeHandle = screen.getByRole('button', {
      name: 'Resize chat panel. Drag up to expand and down to shrink.',
    });
    fireEvent.pointerDown(resizeHandle, {
      button: 0,
      pointerId: 2,
      clientY: 100,
    });
    fireEvent.pointerMove(resizeHandle, { pointerId: 2, clientY: 50 });
    fireEvent.pointerUp(resizeHandle, { pointerId: 2 });

    expect(panel).toHaveStyle('--chat-panel-height: 150px');
  });
});
