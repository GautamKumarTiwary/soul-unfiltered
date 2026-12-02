import { createContext, useCallback, useContext, useState } from 'react';
import { validateDisplayName } from '../services/api';

const VISITOR_ID_KEY = 'soul_unfiltered_visitor_id';
const DISPLAY_NAME_KEY = 'soul_unfiltered_display_name';

function generateVisitorId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `visitor_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

function getOrCreateVisitorId() {
  let existing = sessionStorage.getItem(VISITOR_ID_KEY);
  if (!existing) {
    existing = generateVisitorId();
    sessionStorage.setItem(VISITOR_ID_KEY, existing);
  }
  return existing;
}

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [visitorId] = useState(() => getOrCreateVisitorId());
  const [displayName, setDisplayName] = useState(() => sessionStorage.getItem(DISPLAY_NAME_KEY) || '');

  const joinCommunity = useCallback(async (rawName) => {
    const response = await validateDisplayName(rawName);
    const cleaned = response.displayName;
    sessionStorage.setItem(DISPLAY_NAME_KEY, cleaned);
    setDisplayName(cleaned);
    return cleaned;
  }, []);

  const leaveCommunity = useCallback(() => {
    sessionStorage.removeItem(DISPLAY_NAME_KEY);
    setDisplayName('');
  }, []);

  return (
    <SessionContext.Provider
      value={{
        visitorId,
        displayName,
        isJoined: Boolean(displayName),
        joinCommunity,
        leaveCommunity,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

