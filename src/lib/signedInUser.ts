import { getApps } from 'firebase/app';
import { getAuth, type User } from 'firebase/auth';

/** The person signed in to Firebase, without starting Firebase if nothing has yet. */
export function signedInUser(): Pick<User, 'getIdToken'> | null {
  const [app] = getApps();
  return app ? getAuth(app).currentUser : null;
}
