import { useCallback, useEffect, useState } from 'react';
import { InteractionStatus } from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';

const getAccountKey = (account) => {
  if (!account) {
    return '';
  }

  return `${account.homeAccountId || ''}:${account.localAccountId || ''}:${account.tenantId || ''}`;
};

export default function useLocalMsalAccount() {
  const { instance, accounts, inProgress } = useMsal();
  const [selection, setSelection] = useState(null);
  const accountSnapshot = accounts.map(getAccountKey).sort().join('|');
  const isInitialized = inProgress === InteractionStatus.None;

  useEffect(() => {
    const updateSelection = (accountKey) => {
      setSelection((previous) => {
        const matchesCurrent = previous
          && previous.accountSnapshot === accountSnapshot
          && previous.accountKey === accountKey;
        return matchesCurrent ? previous : { accountSnapshot, accountKey };
      });
    };

    if (!isInitialized) {
      setSelection(null);
      return;
    }

    const activeAccount = instance.getActiveAccount();
    const activeAccountKey = getAccountKey(activeAccount);

    const hasActiveAccount = accounts.some(
      (account) => getAccountKey(account) === activeAccountKey
    );
    if (activeAccountKey && hasActiveAccount) {
      updateSelection(activeAccountKey);
      return;
    }

    if (accounts.length === 1) {
      instance.setActiveAccount(accounts[0]);
      updateSelection(getAccountKey(accounts[0]));
      return;
    }

    if (activeAccount) {
      instance.setActiveAccount(null);
    }
    updateSelection(null);
  }, [accountSnapshot, accounts, instance, isInitialized]);

  const isResolved = isInitialized && selection && selection.accountSnapshot === accountSnapshot;
  let account = null;
  let status = 'loading';

  if (isResolved) {
    if (selection.accountKey) {
      account = accounts.find(
        (candidate) => getAccountKey(candidate) === selection.accountKey
      ) || null;
    }

    status = account ? 'authenticated' : 'anonymous';
    if (!account && accounts.length > 1) {
      status = 'ambiguous';
    }
  }

  const selectAccount = useCallback((requestedAccount) => {
    if (inProgress !== InteractionStatus.None) {
      return false;
    }

    const requestedKey = getAccountKey(requestedAccount);
    const cachedAccount = accounts.find((candidate) => getAccountKey(candidate) === requestedKey);
    if (!cachedAccount || !requestedKey) {
      return false;
    }

    instance.setActiveAccount(cachedAccount);
    setSelection({ accountSnapshot, accountKey: requestedKey });
    return true;
  }, [accountSnapshot, accounts, inProgress, instance]);

  return {
    accounts,
    account,
    status,
    selectAccount
  };
}
