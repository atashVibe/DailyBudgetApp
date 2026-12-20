import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { BackHandler, Platform } from "react-native";
import { CommonActions, DrawerActions } from "@react-navigation/native";
import {
  usePathname,
  useRouter,
  useSegments,
  useNavigationContainerRef,
  type Href,
} from "expo-router";
import { uiBackStack } from "./uiBackStack";
import { handleNativeBack, hasDrawerBackHistory } from "./nativeBack";

const key = "familyBudgetUiBack";
type Marker = { kind: "before" | "guard"; path: string; hasPrevious: boolean };
const BackContext = createContext<((fallback?: Href) => void) | null>(null);
const dashboard = (path: string) =>
  path.replace(/\/+$/, "").endsWith("/dashboard");

export function BackNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter(),
    pathname = usePathname(),
    segments = useSegments();
  const navigationRef = useNavigationContainerRef();
  const latest = useRef({ pathname, inDrawer: segments[0] === "(drawer)" });
  latest.current = { pathname, inDrawer: segments[0] === "(drawer)" };
  const restoring = useRef(false),
    visited = useRef(false);
  const onNativeBack = useCallback(() => {
    // Read the navigator at the time of the press, not a previous render's path.
    const currentRoute = navigationRef.current?.getCurrentRoute();
    const root = navigationRef.current?.getRootState();
    const rootRoute = root?.routes[root.index ?? 0];
    const drawer = rootRoute?.name === "(drawer)" ? rootRoute.state : undefined;
    return handleNativeBack({
      dismissUi: () => uiBackStack.dismissTop(),
      atDashboard: () =>
        currentRoute
          ? currentRoute.name === "dashboard"
          : dashboard(latest.current.pathname),
      inDrawer: () =>
        rootRoute ? rootRoute.name === "(drawer)" : latest.current.inDrawer,
      // Root history can include Login. Back may only consume drawer history.
      canGoBack: () => hasDrawerBackHistory(drawer?.history),
      goBack: () =>
        navigationRef.current?.dispatch({
          ...CommonActions.goBack(),
          target: drawer?.key,
        }),
      goToDashboard: () => {
        if (drawer?.key)
          navigationRef.current?.dispatch({
            ...DrawerActions.jumpTo("dashboard"),
            target: drawer.key,
          });
        else router.replace("/(drawer)/dashboard");
      },
    });
  }, [navigationRef, router]);
  const goBack = useCallback(
    (fallback: Href = "/(drawer)/dashboard") => {
      if (Platform.OS !== "web" && onNativeBack()) return;
      if (uiBackStack.dismissTop() || dashboard(latest.current.pathname))
        return;
      if (Platform.OS === "web" && window.history.state?.[key])
        window.history.back();
      else if (router.canGoBack()) router.back();
      else router.replace(fallback);
    },
    [router, onNativeBack],
  );

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const history = window.history;
    const push = history.pushState,
      replace = history.replaceState;
    const preserve = (original: History["pushState"]): History["pushState"] =>
      function (data, title, url) {
        const marker = history.state?.[key];
        const target = new URL(
          url || window.location.href,
          window.location.href,
        );
        const sameRoute = target.pathname === window.location.pathname;
        original.call(
          history,
          sameRoute && marker && data && typeof data === "object" && !data[key]
            ? { ...data, [key]: marker }
            : data,
          title,
          url,
        );
      };
    const wrappedPush = preserve(push),
      wrappedReplace = preserve(replace);
    history.pushState = wrappedPush;
    history.replaceState = wrappedReplace;
    const onBack = (event: PopStateEvent) => {
      const marker = event.state?.[key] as Marker | undefined;
      if (restoring.current) {
        event.stopImmediatePropagation();
        restoring.current = false;
        return;
      }
      if (marker?.kind !== "before" || marker.path !== latest.current.pathname)
        return;
      event.stopImmediatePropagation();
      if (uiBackStack.dismissTop() || dashboard(marker.path)) {
        restoring.current = true;
        history.forward();
      } else if (!marker.hasPrevious && latest.current.inDrawer)
        router.replace("/(drawer)/dashboard");
      else history.back();
    };
    window.addEventListener("popstate", onBack, true);
    return () => {
      window.removeEventListener("popstate", onBack, true);
      if (history.pushState === wrappedPush) history.pushState = push;
      if (history.replaceState === wrappedReplace)
        history.replaceState = replace;
    };
  }, [router]);

  useEffect(() => {
    if (Platform.OS !== "web") {
      // Register after navigator listeners so temporary UI gets first refusal.
      let listener: ReturnType<typeof BackHandler.addEventListener> | undefined;
      const timer = setTimeout(() => {
        listener = BackHandler.addEventListener(
          "hardwareBackPress",
          onNativeBack,
        );
      }, 0);
      return () => {
        clearTimeout(timer);
        listener?.remove();
      };
    }
    let frame: number;
    const arm = () => {
      const path = latest.current.pathname;
      const actual = window.location.pathname.replace(/\/+$/, "") || "/";
      const expected = path.replace(/\/+$/, "") || "/";
      if (
        !(
          actual === expected ||
          (expected !== "/" && actual.endsWith(expected))
        )
      ) {
        frame = requestAnimationFrame(arm);
        return;
      }
      const current = window.history.state?.[key] as Marker | undefined;
      if (current?.path === path && current.kind === "guard") {
        visited.current = true;
        return;
      }
      if (current?.path === path && current.kind === "before") {
        restoring.current = true;
        window.history.forward();
      } else {
        const marker: Marker = {
          kind: "before",
          path,
          hasPrevious: visited.current,
        };
        window.history.replaceState(
          { ...window.history.state, [key]: marker },
          "",
          window.location.href,
        );
        window.history.pushState(
          { ...window.history.state, [key]: { ...marker, kind: "guard" } },
          "",
          window.location.href,
        );
      }
      visited.current = true;
    };
    frame = requestAnimationFrame(arm);
    return () => cancelAnimationFrame(frame);
  }, [pathname, router, onNativeBack]);
  return <BackContext.Provider value={goBack}>{children}</BackContext.Provider>;
}

export function useAppBack(fallback?: Href) {
  const back = useContext(BackContext),
    router = useRouter();
  return useCallback(() => {
    if (back) back(fallback);
    else if (router.canGoBack()) router.back();
    else router.replace(fallback || "/(drawer)/dashboard");
  }, [back, fallback, router]);
}
