import React, { useCallback, useImperativeHandle, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { uiTokens } from "./dashboardStyles";

type Props = {
  children: React.ReactNode;
  style?: ViewStyle;
  resetScrollOnFocus?: boolean;
};

const AppScreen = React.forwardRef<ScrollView, Props>(function AppScreen(
  { children, style, resetScrollOnFocus = false },
  ref,
) {
  const scrollRef = useRef<ScrollView>(null);
  useImperativeHandle(ref, () => scrollRef.current!, []);
  useFocusEffect(
    useCallback(() => {
      if (!resetScrollOnFocus) return;
      const frame = requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ x: 0, y: 0, animated: false });
        if (Platform.OS === "web") window.scrollTo(0, 0);
      });
      return () => cancelAnimationFrame(frame);
    }, [resetScrollOnFocus]),
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: uiTokens.page }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[
            {
              flexGrow: 1,
              padding: 24,
              paddingBottom: 48,
              width: "100%",
              maxWidth: 960,
              alignSelf: "center",
            },
            style,
            { backgroundColor: uiTokens.page },
          ]}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
});

export default AppScreen;
