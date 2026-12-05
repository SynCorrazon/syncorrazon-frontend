# Core Release TODO

## Synchronized video playback

- [x] Load the room and video before requesting authenticated room presence.
- [x] Synchronize playback commands between room participants through the WebRTC data channel.
- [ ] Verify two authenticated users can join the same active room and stay synchronized through play, pause, seek, and reconnect.

## Room messaging

- [x] Persist room messages in the backend using the canonical room document ID.
- [x] Authenticate chat through the room's verified Socket.IO membership; derive sender identity from the session.
- [x] Deliver recent message history and broadcast newly persisted messages to connected room participants.
- [x] Show connection and send-failure states in the chat UI.
- [ ] Verify messages are visible to both participants, remain after reconnect, and cannot be sent by a non-member.

## Release checks

- [ ] Build frontend and backend successfully.
- [ ] Run an end-to-end two-user room session against the deployed backend.

