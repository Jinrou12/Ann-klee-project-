/**
 * Compute viewport-aware PC docked layout when ReportSectionDrawer is open on the right.
 *
 * Guarantees ZERO overlap on both sides:
 * - Left: respects the PC Hanging Lotus Rail (.pc-left-hanging-rail, active when left gutter >= 212px)
 *   so Toolbar Card, Sticky Edit Mode Bar, and A4 paper NEVER shift left over the lotus sidebar ribbons.
 * - Right: leaves a clean 16px breathing gap before the fixed right ReportSectionDrawer.
 * - Keeps Toolbar Card, ReportEditModeBar, and A4 Paper aligned in one crisp vertical column.
 * - On Mobile (isMobile === true), returns undocked defaults so mobile layout is untouched.
 */
export function computePcDockedLayout({
  isMobile = false,
  enabled = false,
  isWide = false,
  viewportWidth = 1440
}) {
  if (isMobile || !enabled) {
    return { isDocked: false, drawerWidth: 0, boxStyle: null, paperFitScale: 1 };
  }
  if (isWide && viewportWidth < 1280) {
    // Wide table sections use centered modal on < 1280px, so paper stays centered underneath
    return { isDocked: false, drawerWidth: 0, boxStyle: null, paperFitScale: 1 };
  }

  const drawerWidth = isWide
    ? Math.round(Math.min(580, Math.max(460, viewportWidth * 0.40)))
    : Math.round(Math.min(440, Math.max(350, viewportWidth * 0.31)));

  // Matches .monastic-app .app-container (max-width: 1200px, padding-inline: 20px -> inner 1160px)
  const containerW = Math.min(Math.max(320, viewportWidth - 40), 1160);
  const containerLeft = Math.max(20, (viewportWidth - containerW) / 2);

  // Matches MonthSelector.jsx useLeftRail threshold (leftGutter >= 212px)
  const hasLeftRail = containerLeft >= 210;
  const safeLeftEdge = hasLeftRail ? containerLeft : 16;
  const safeRightEdge = Math.max(safeLeftEdge + 320, viewportWidth - drawerWidth - 16);

  const availBoxW = Math.max(320, safeRightEdge - safeLeftEdge);
  const targetBoxW = Math.min(containerW, availBoxW);
  const targetLeftInViewport = hasLeftRail
    ? safeLeftEdge + Math.max(0, Math.round((availBoxW - targetBoxW) / 2))
    : Math.max(16, Math.round((viewportWidth - drawerWidth - targetBoxW) / 2));
  const shiftLeft = Math.round(targetLeftInViewport - containerLeft);

  // Inside .paper-sheet-wrapper (padding 16px left + 16px right = 32px), gently fit 794px A4 sheet only if needed
  const innerPaperW = Math.max(300, targetBoxW - 32);
  const paperFitScale = innerPaperW < 794 ? Math.max(0.55, innerPaperW / 794) : 1;

  return {
    isDocked: true,
    drawerWidth,
    boxStyle: {
      width: targetBoxW,
      maxWidth: targetBoxW,
      marginLeft: shiftLeft,
      boxSizing: 'border-box'
    },
    paperFitScale
  };
}
