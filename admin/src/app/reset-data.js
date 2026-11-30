import { certificatesApi } from '@/features/certificates/certificatesApi';
import { contentApi } from '@/features/content/contentApi';

// Every slice that remembers answers from the server, apart from the one that
// knows who is signed in. A slice added to the store is added here as well:
// one left out keeps its cache across a sign-out.
const DATA_APIS = [contentApi, certificatesApi];

/**
 * Forget everything the last admin loaded. Done on signing out, and again on
 * signing in (a session that ran out, rather than one that was signed out of,
 * leaves its lists in memory), so the next person on this browser cannot see
 * the previous one's data for a moment while their own loads.
 */
export const resetData = (dispatch) => {
  for (const api of DATA_APIS) dispatch(api.util.resetApiState());
};
