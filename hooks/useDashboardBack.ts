import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { BackHandler, Platform } from "react-native";
import { uiBackStack } from "../components/uiBackStack";

// Returning to Dashboard collapses presentation only; Back never signs out.
export function useDashboardBack() {
  useFocusEffect(
    useCallback(() => {
      uiBackStack.collapseSections();
      if (Platform.OS === "web") return;
      // Focus owns the Dashboard floor, including rapid Back during navigation.
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          uiBackStack.dismissTop();
          return true;
        },
      );
      return () => subscription.remove();
    }, []),
  );
}
