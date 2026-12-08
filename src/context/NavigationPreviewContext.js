import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';
import PropTypes from 'prop-types';
import { KNOWN_OFFICE_ROLES } from 'src/config/navigation/menuVisibilityPolicy';
import useNavigationProfile from 'src/hooks/useNavigationProfile';

export const PREVIEW_POSITIONS = [
  'General Manager',
  'Manager',
  'Supervisor',
  'Staff',
  'Senoir',
  'Assist'
];

const NavigationPreviewContext = createContext({
  actualUser: null,
  profileReady: false,
  canPreview: false,
  isPreviewActive: false,
  previewProfile: null,
  effectiveUser: null,
  applyPreview: () => false,
  exitPreview: () => {}
});

export function NavigationPreviewProvider({ children }) {
  const { user: actualUser, profileReady } = useNavigationProfile();
  const [previewProfile, setPreviewProfile] = useState(null);
  const [previewOwner, setPreviewOwner] = useState(null);
  const canPreview = profileReady && Boolean(actualUser) && actualUser.role === 'AdminIT';
  const isPreviewActive = canPreview
    && Boolean(previewProfile && previewProfile.active)
    && previewOwner === actualUser;

  useEffect(() => {
    if (!canPreview || (previewOwner && previewOwner !== actualUser)) {
      setPreviewProfile(null);
      setPreviewOwner(null);
    }
  }, [actualUser, canPreview, previewOwner]);

  const applyPreview = useCallback((role, posit) => {
    if (!canPreview || !KNOWN_OFFICE_ROLES.includes(role) || !PREVIEW_POSITIONS.includes(posit)) {
      return false;
    }

    setPreviewProfile({ role, posit, active: true });
    setPreviewOwner(actualUser);
    return true;
  }, [actualUser, canPreview]);

  const exitPreview = useCallback(() => {
    setPreviewProfile(null);
    setPreviewOwner(null);
  }, []);

  const effectiveUser = isPreviewActive
    ? { role: previewProfile.role, posit: previewProfile.posit }
    : actualUser;

  const value = useMemo(() => ({
    actualUser,
    profileReady,
    canPreview,
    isPreviewActive,
    previewProfile: isPreviewActive ? previewProfile : null,
    effectiveUser: profileReady ? effectiveUser : null,
    applyPreview,
    exitPreview
  }), [
    actualUser,
    profileReady,
    canPreview,
    isPreviewActive,
    previewProfile,
    effectiveUser,
    applyPreview,
    exitPreview
  ]);

  return (
    <NavigationPreviewContext.Provider value={value}>
      {children}
    </NavigationPreviewContext.Provider>
  );
}

NavigationPreviewProvider.propTypes = {
  children: PropTypes.node.isRequired
};

export const useNavigationPreview = () => useContext(NavigationPreviewContext);
