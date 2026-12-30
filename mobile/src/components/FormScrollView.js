import { createContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  findNodeHandle,
  Keyboard,
  ScrollView,
  StyleSheet,
  UIManager,
} from 'react-native';

// Shared by every form screen so the field being typed in stays visible
// above the keyboard instead of hiding underneath it.
//
// Why manual handling (and why the previous attempts failed):
// Android edge-to-edge builds (Expo Go resizes its window for the
// keyboard; release APKs do not) need the scrollable range extended by
// the keyboard height, otherwise the last fields cannot be scrolled
// above the keyboard at all. So: on keyboard show we add the keyboard
// height to the content's bottom padding (extends scroll range in both
// environments), then measure the focused field against the *actual*
// visible area (window top of the ScrollView + keyboard top) and only
// scroll (via RN's scroll-to-keyboard helper, header offset compensated,
// negative scroll clamped) when the field would actually be covered.
// Already-visible fields never move, so there is no shake on focus.
export const FormScrollContext = createContext(null);

const GAP = 16;

export default function FormScrollView({ contentContainerStyle, style, children }) {
  const scrollRef = useRef(null);
  const focusedTargetRef = useRef(null);
  const keyboardHeightRef = useRef(0);
  const offsetRef = useRef(0);
  const scrollTimerRef = useRef(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const baseBottomPadding = useMemo(
    () => StyleSheet.flatten(contentContainerStyle)?.paddingBottom || 0,
    [contentContainerStyle]
  );

  function measureFocused(onMeasure) {
    const target = focusedTargetRef.current;
    const scrollView = scrollRef.current;
    if (target == null || !scrollView) return;
    const innerRef = scrollView.getInnerViewRef?.() || scrollView.getNativeScrollRef?.();
    if (!innerRef) return;
    try {
      if (typeof target === 'number') {
        UIManager.measureLayout(target, findNodeHandle(innerRef), () => {}, onMeasure);
      } else if (typeof target?.measureLayout === 'function') {
        target.measureLayout(innerRef, () => {}, onMeasure);
      }
    } catch {
      // Measurement is best-effort; the user can still scroll manually.
    }
  }

  function scrollFocusedToKeyboard() {
    const target = focusedTargetRef.current;
    const scrollView = scrollRef.current;
    const kbHeight = keyboardHeightRef.current;
    if (target == null || !scrollView?.scrollResponderScrollNativeHandleToKeyboard || !kbHeight) {
      return;
    }
    const nativeRef = scrollView.getNativeScrollRef?.();
    if (!nativeRef?.measureInWindow) return;
    nativeRef.measureInWindow((x, windowTop) => {
      measureFocused((mx, contentTop, mw, contentHeight) => {
        const keyboardTop = Dimensions.get('window').height - kbHeight;
        const visibleBottomContent = offsetRef.current + (keyboardTop - windowTop);
        const fieldBottom = contentTop + contentHeight;
        // Already fully visible above the keyboard: do not move at all.
        if (fieldBottom <= visibleBottomContent - GAP) return;
        scrollView.scrollResponderScrollNativeHandleToKeyboard(target, windowTop + GAP, true);
      });
    });
  }

  function scheduleScroll() {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(scrollFocusedToKeyboard, 60);
  }

  const contextValue = useMemo(
    () => ({
      onFieldFocus(event) {
        focusedTargetRef.current = event?.nativeEvent?.target ?? null;
        if (keyboardHeightRef.current > 0) scheduleScroll();
      },
      onFieldBlur() {
        focusedTargetRef.current = null;
        if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const height = event.endCoordinates?.height || 0;
      keyboardHeightRef.current = height;
      setKeyboardHeight(height);
      scheduleScroll();
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardHeightRef.current = 0;
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <FormScrollContext.Provider value={contextValue}>
      <ScrollView
        ref={scrollRef}
        style={style}
        contentContainerStyle={[
          contentContainerStyle,
          { paddingBottom: baseBottomPadding + keyboardHeight },
        ]}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={(event) => {
          offsetRef.current = event.nativeEvent.contentOffset.y;
        }}
      >
        {children}
      </ScrollView>
    </FormScrollContext.Provider>
  );
}
