import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyC_ml2arQfffE_vxx51-SH4lXSNwUORh7E',
  authDomain: 'aminjon-8e404.firebaseapp.com',
  databaseURL: 'https://aminjon-8e404-default-rtdb.firebaseio.com',
  projectId: 'aminjon-8e404',
  storageBucket: 'aminjon-8e404.firebasestorage.app',
  messagingSenderId: '809999996764',
  appId: '1:809999996764:web:ef9837e76e6c87bb03d399',
  measurementId: 'G-2RKPWKYEVN',
};

export const app = initializeApp(firebaseConfig);

/** Umumiy katalog shu Realtime Database'da saqlanadi. */
export const db = getDatabase(app);

/** Analytics faqat qo'llab-quvvatlansa ishga tushadi (masalan, eski brauzerda o'tkazib yuboriladi). */
export const analyticsReady: Promise<Analytics | null> =
  typeof window === 'undefined'
    ? Promise.resolve(null)
    : isSupported()
        .then((ok) => (ok ? getAnalytics(app) : null))
        .catch(() => null);
