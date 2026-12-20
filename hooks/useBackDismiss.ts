import { useContext, useEffect, useRef } from "react";
import { NavigationContext } from "@react-navigation/native";
import { BackHandler, Platform } from "react-native";
import { uiBackStack } from "../components/uiBackStack";

export function useBackDismiss(
  open: boolean,
  dismiss: () => void | boolean,
  {
    priority = 10,
    resetOnBlur = true,
  }: { priority?: number; resetOnBlur?: boolean } = {},
) {
  const navigation = useContext(NavigationContext);
  const latest = useRef(dismiss);
  latest.current = dismiss;
  useEffect(() => {
    if (!open) return;
    let remove: (() => void) | undefined;
    let nativeBack: ReturnType<typeof BackHandler.addEventListener> | undefined;
    const arm = () => {
      remove?.();
      nativeBack?.remove();
      remove = uiBackStack.add(() => latest.current(), priority);
      // Opening temporary UI registers above navigator listeners on Android.
      if (Platform.OS !== "web")
        nativeBack = BackHandler.addEventListener("hardwareBackPress", () =>
          uiBackStack.dismissTop(),
        );
    };
    if (!navigation || navigation.isFocused() || priority >= 100) arm();
    const focus = navigation?.addListener("focus", arm);
    const blur = navigation?.addListener("blur", () => {
      if (resetOnBlur) {
        remove?.();
        nativeBack?.remove();
        remove = undefined;
        latest.current();
      } else if (priority < 100) {
        remove?.();
        nativeBack?.remove();
        remove = undefined;
      }
    });
    return () => {
      remove?.();
      nativeBack?.remove();
      focus?.();
      blur?.();
    };
  }, [open, priority, resetOnBlur, navigation]);
}
