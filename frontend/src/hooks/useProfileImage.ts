import { useState, useEffect } from "react";

const PROFILE_IMAGE_KEY = "sage-profile-img";

export const useProfileImage = () => {
  const [profileImage, setProfileImageState] = useState<string | null>(() => {
    return localStorage.getItem(PROFILE_IMAGE_KEY);
  });

  const setProfileImage = (newImage: string | null) => {
    if (newImage) {
      try {
        localStorage.setItem(PROFILE_IMAGE_KEY, newImage);
      } catch (e) {
        console.warn("No se pudo guardar la imagen en cache, probablemente es muy grande.", e);
      }
    } else {
      localStorage.removeItem(PROFILE_IMAGE_KEY);
    }
    setProfileImageState(newImage);
    
    // Dispatch a custom event so other components update instantly
    window.dispatchEvent(new CustomEvent("sage-profile-img-change", { detail: newImage }));
  };

  useEffect(() => {
    const handleStorageChange = (e: Event) => {
      const customEvent = e as CustomEvent;
      setProfileImageState(customEvent.detail);
    };

    window.addEventListener("sage-profile-img-change", handleStorageChange);
    
    // Listen to native storage event for cross-tab synchronization
    const handleGlobalStorage = (e: StorageEvent) => {
      if (e.key === PROFILE_IMAGE_KEY) {
        setProfileImageState(e.newValue);
      }
    };
    window.addEventListener("storage", handleGlobalStorage);

    return () => {
      window.removeEventListener("sage-profile-img-change", handleStorageChange);
      window.removeEventListener("storage", handleGlobalStorage);
    };
  }, []);

  return { profileImage, setProfileImage };
};
