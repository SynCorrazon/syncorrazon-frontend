import { deleteToken, getMessaging, getToken, isSupported } from 'firebase/messaging';
import app from './firebase';
import { notificationsApi } from './api';

const getMessagingClient = async () => {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    throw new Error('This browser does not support room notifications.');
  }
  const supported = await isSupported().catch(() => false);
  if (!supported) throw new Error('Room notifications are not supported by this browser.');
  return getMessaging(app);
};

export const enableRoomNotifications = async (user) => {
  if (!user) throw new Error('Sign in to enable room notifications.');
  const vapidKey = process.env.REACT_APP_FIREBASE_VAPID_KEY;
  if (!vapidKey) {
    throw new Error('Room notifications have not been configured yet. Please try again later.');
  }

  const messaging = await getMessagingClient();
  let permission = Notification.permission;
  if (permission === 'default') permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notifications are blocked. Allow notifications for SynCorrazon in your browser settings.');
  }

  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error('Your browser could not enable room notifications.');

  const authToken = await user.getIdToken();
  await notificationsApi.registerPushToken(token, authToken);
  return true;
};

export const disableRoomNotifications = async (user) => {
  if (!user) throw new Error('Sign in to manage room notifications.');
  const messaging = await getMessagingClient();
  const registration = await navigator.serviceWorker.getRegistration('/firebase-messaging-sw.js');
  if (registration) {
    const token = await getToken(messaging, {
      vapidKey: process.env.REACT_APP_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration,
    }).catch(() => null);
    if (token) {
      const authToken = await user.getIdToken();
      await notificationsApi.removePushToken(token, authToken);
    }
  }
  await deleteToken(messaging).catch((error) => {
    console.warn('Could not clear the browser notification token:', error);
  });
  return true;
};
