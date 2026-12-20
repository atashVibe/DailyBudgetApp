import { useEffect, type ReactNode } from "react";
import { BackHandler, Platform } from "react-native";
import { useDrawerBack, type BackNavigation } from "../hooks/useDrawerBack";

// A listener belongs to the focused drawer screen, not the parent auth stack.
export default function NativeDrawerBackGuard({
  children,
  navigation,
}: {
  children: ReactNode;
  navigation: BackNavigation;
}) {
  const onBack = useDrawerBack(navigation);
  useEffect(() => {
    if (Platform.OS === "web") return;
    let listener: ReturnType<typeof BackHandler.addEventListener> | undefined;
    const clear = () => {
      listener?.remove();
      listener = undefined;
    };
    const arm = () => {
      clear();
      listener = BackHandler.addEventListener("hardwareBackPress", onBack);
    };
    if (navigation.isFocused()) arm();
    const focus = navigation.addListener("focus", arm);
    const blur = navigation.addListener("blur", clear);
    return () => {
      clear();
      focus();
      blur();
    };
  }, [navigation, onBack]);
  return <>{children}</>;
}
