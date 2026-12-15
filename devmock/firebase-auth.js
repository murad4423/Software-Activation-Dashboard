// Mock of firebase/auth: always signed in (add ?signedout to the address to see the login page).
const user = { email: 'admin@example.test', getIdToken: async () => 'mock-token' };
const signedOut = new URLSearchParams(window.location.search).has('signedout');
export const getAuth = () => ({ currentUser: signedOut ? null : user });
export const onAuthStateChanged = (_auth, cb) => { setTimeout(() => cb(signedOut ? null : user), 50); return () => {}; };
export const signOut = async () => { window.location.search = '?signedout'; };
export const signInWithEmailAndPassword = async () => { throw new Error('mock'); };
export const sendPasswordResetEmail = async () => {};
