export const DESKTOP_REFERENCE_WIDTH = 1360;
export const MIN_SUPPORTED_VIEWPORT_WIDTH = 280;

export interface LaptopLayoutLockConfig {
  isScaledMobileOrTablet: boolean;
  referenceWidthPx: number;
  viewportWidthPx: number;
  zoomScale: number;
  containerStyle: {
    width: string;
    minWidth: string;
    zoom?: number;
  };
}

/**
 * Computes deterministic desktop-exact layout lock styles so mobile and narrow
 * viewports render the exact laptop multi-column layout without reflowing or
 * changing the position of any data.
 */
export function computeLaptopLayoutLock(viewportWidth: number): LaptopLayoutLockConfig {
  const safeViewport = Math.max(MIN_SUPPORTED_VIEWPORT_WIDTH, Math.round(viewportWidth || DESKTOP_REFERENCE_WIDTH));

  if (safeViewport < DESKTOP_REFERENCE_WIDTH) {
    const zoomScale = Number((safeViewport / DESKTOP_REFERENCE_WIDTH).toFixed(5));
    return {
      isScaledMobileOrTablet: true,
      referenceWidthPx: DESKTOP_REFERENCE_WIDTH,
      viewportWidthPx: safeViewport,
      zoomScale,
      containerStyle: {
        width: `${DESKTOP_REFERENCE_WIDTH}px`,
        minWidth: `${DESKTOP_REFERENCE_WIDTH}px`,
        zoom: zoomScale,
      },
    };
  }

  return {
    isScaledMobileOrTablet: false,
    referenceWidthPx: DESKTOP_REFERENCE_WIDTH,
    viewportWidthPx: safeViewport,
    zoomScale: 1,
    containerStyle: {
      width: '100%',
      minWidth: `${DESKTOP_REFERENCE_WIDTH}px`,
    },
  };
}
