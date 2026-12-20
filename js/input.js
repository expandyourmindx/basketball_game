/* =====================================================================
   INPUT
   Tap vs flick detection with pointer capture.
   Passes event.timeStamp to handlers for timestamp-accurate meter stops.
   ===================================================================== */
import { CONFIG } from "./config.js";

const gameContainerEl = document.getElementById("game-container");

const pendingTap = {
  active: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  capturedPos: 0,
  capturedZoneCenter: 0.5,
  capturedTarget: null,
};

export function resetPendingTap() {
  releaseCapturedPointer();
}

function releaseCapturedPointer() {
  if (pendingTap.capturedTarget && pendingTap.pointerId !== null) {
    try {
      if (pendingTap.capturedTarget.hasPointerCapture(pendingTap.pointerId)) {
        pendingTap.capturedTarget.releasePointerCapture(pendingTap.pointerId);
      }
    } catch (err) {
      // Ignore release errors
    }
  }
  pendingTap.active = false;
  pendingTap.pointerId = null;
  pendingTap.capturedTarget = null;
}

export function initInput(callbacks) {
  function cancelPendingTap(showToast) {
    if (!pendingTap.active) return;
    releaseCapturedPointer();
    callbacks.onTapCancel(showToast);
  }

  function handlePointerDown(e) {
    if (!callbacks.canAcceptTap()) return;

    // Ignore clicks on overlay/UI controls
    if (
      e.target &&
      e.target.closest &&
      e.target.closest(".overlay-screen, .hud-icon-btn")
    ) {
      return;
    }
    // Ignore non-primary mouse buttons
    if (e.pointerType === "mouse" && e.button !== 0) return;

    if (!pendingTap.active) {
      const capture = callbacks.onTapStart(e.timeStamp);
      if (!capture) return;

      pendingTap.active = true;
      pendingTap.pointerId = e.pointerId;
      pendingTap.startX = e.clientX;
      pendingTap.startY = e.clientY;
      pendingTap.capturedPos = capture.pos;
      pendingTap.capturedZoneCenter = capture.zoneCenter;
      pendingTap.capturedTarget = gameContainerEl || null;

      if (
        pendingTap.capturedTarget &&
        typeof pendingTap.capturedTarget.setPointerCapture === "function"
      ) {
        try {
          pendingTap.capturedTarget.setPointerCapture(e.pointerId);
        } catch (err) {
          // Ignore capture errors on synthetic events
        }
      }
    }
  }

  function handlePointerUp(e) {
    if (!pendingTap.active || e.pointerId !== pendingTap.pointerId) return;

    const dx = e.clientX - pendingTap.startX;
    const dy = e.clientY - pendingTap.startY;
    const dist = Math.hypot(dx, dy);
    const capturedPos = pendingTap.capturedPos;
    const capturedZoneCenter = pendingTap.capturedZoneCenter;

    releaseCapturedPointer();

    if (dist <= CONFIG.tapMaxMovePx) {
      callbacks.onTapCommit(capturedPos, capturedZoneCenter);
    } else {
      callbacks.onTapFlick();
    }
  }

  function handlePointerCancel(e) {
    if (!pendingTap.active || e.pointerId !== pendingTap.pointerId) return;
    cancelPendingTap(false);
  }

  document.addEventListener("pointerdown", handlePointerDown, { passive: true });
  window.addEventListener("pointerup", handlePointerUp, { passive: true });
  window.addEventListener("pointercancel", handlePointerCancel, { passive: true });
}
