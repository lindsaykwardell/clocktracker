import { useMediaQuery } from "@vueuse/core";

export const useSidebarState = () => {
  const desktopCollapsed = useCookie<boolean>("sidebar_closed", {
    default: () => false,
  });
  const mobileMenuOpen = useState<boolean>("sidebar_mobile_open", () => false);
  const isMobile = useMediaQuery("(max-width: 800px)");
  const route = useRoute();

  // The server can't tell a phone from a desktop, and Vue doesn't correct
  // a class the server drew differently. So the page carries both states
  // (desktopCollapsed, mobileMenuOpen) and the sidebar's CSS picks one by
  // screen width; nothing here may depend on isMobile while rendering.

  const closeSidebar = () => {
    if (isMobile.value) {
      mobileMenuOpen.value = false;
    }
  };

  const toggleSidebar = () => {
    if (isMobile.value) {
      mobileMenuOpen.value = !mobileMenuOpen.value;
      return;
    }

    desktopCollapsed.value = !desktopCollapsed.value;
  };

  watch(
    () => route.fullPath,
    () => {
      closeSidebar();
    }
  );

  watch(isMobile, (mobile) => {
    if (!mobile) {
      mobileMenuOpen.value = false;
    }
  });

  return { desktopCollapsed, mobileMenuOpen, toggleSidebar, closeSidebar, isMobile };
};
