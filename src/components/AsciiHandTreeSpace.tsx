'use client';

import React, { useEffect, useRef, useState } from 'react';
import { getDoorShape } from '@/lib/doorShapes';
import {
  GESTURE_STEPS,
  classifyStrictHandGesture,
  type HandLandmark,
  type StrictGesture,
} from '@/lib/handGestures';
import {
  TAU,
  clamp,
  createTreeGeometry,
  easeOutBack,
  easeOutCubic,
  lerp,
  projectScreenPointToTreeCone,
} from '@/lib/treeScene/geometry';
import { drawCozyLivingRoom } from '@/lib/treeScene/livingRoomRenderer';
import {
  drawClimbingHarvestSanta,
  drawCrayonGift,
  drawCrayonStar,
} from '@/lib/treeScene/santaRenderer';
import type {
  PluckSpark,
  ProjectedOrnament,
  SantaKinematics,
  TreeLayoutMetrics,
} from '@/lib/treeScene/types';
import type { TreeOrnament } from '@/lib/types';

interface AsciiHandTreeSpaceProps {
  ornaments: TreeOrnament[];
  placingLetterId: string | null;
  onExit: () => void;
  onPlacedOrnament: () => void;
  onPluckOrnament: (orn: TreeOrnament) => Promise<string | null>;
}

declare global {
  interface Window {
    Hands?: new (opts: { locateFile: (file: string) => string }) => {
      setOptions: (opts: Record<string, unknown>) => void;
      onResults: (cb: (res: { multiHandLandmarks?: HandLandmark[][] }) => void) => void;
      send: (input: { image: HTMLVideoElement }) => Promise<void>;
      close?: () => void;
    };
  }
}

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];
const FINGERTIP_SET = new Set([4, 8, 12, 16, 20]);
const HOLD_REQUIRED_SEC = 0.3;
const STAGE_COOLDOWN_SEC = 0.45;

/**
 * Interactive 3D Crayon Christmas Tree Room:
 * - Modular canvas renderers live in `src/lib/treeScene/`
 * - 3 quick hand gestures summon the tree, then 👌 steers Harvest Santa & ✊ plucks stamps
 */
export function AsciiHandTreeSpace({
  ornaments,
  placingLetterId,
  onExit,
  onPlacedOrnament,
  onPluckOrnament,
}: AsciiHandTreeSpaceProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const ornamentsRef = useRef<TreeOrnament[]>(ornaments);
  ornamentsRef.current = ornaments;
  const placingIdRef = useRef<string | null>(placingLetterId);
  placingIdRef.current = placingLetterId;
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const onPlacedOrnamentRef = useRef(onPlacedOrnament);
  onPlacedOrnamentRef.current = onPlacedOrnament;
  const onPluckOrnamentRef = useRef(onPluckOrnament);
  onPluckOrnamentRef.current = onPluckOrnament;

  const [camActive, setCamActive] = useState(false);
  const [camLoading, setCamLoading] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [stageState, setStageState] = useState(placingLetterId ? 3 : 0);
  const [holdPct, setHoldPct] = useState(0);
  const [nearStampLabel, setNearStampLabel] = useState<string | null>(null);
  const [pluckNotice, setPluckNotice] = useState<string | null>(null);
  const [savingPlace, setSavingPlace] = useState(false);
  const [placeSavedToast, setPlaceSavedToast] = useState(false);
  const [showFirstTimeGuide, setShowFirstTimeGuide] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('nightpost_tree_guide_seen') !== '1';
  });
  const [showHelpTip, setShowHelpTip] = useState(false);

  const dismissGuideForever = () => {
    setShowFirstTimeGuide(false);
    try {
      window.localStorage.setItem('nightpost_tree_guide_seen', '1');
    } catch {
      // ignore
    }
  };

  const engineRef = useRef<{
    startCamera: () => Promise<void>;
    stopCamera: () => void;
    advanceManual: () => void;
    resetTree: () => void;
    handleCanvasClick: (clientX: number, clientY: number) => void;
    handleCanvasMove: (clientX: number, clientY: number) => void;
  } | null>(null);

  const stampImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  useEffect(() => {
    const map = stampImagesRef.current;
    for (const o of ornaments) {
      const src = o.thumbUrl || o.stampUrl;
      if (!src || map.has(o.letterId)) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = src;
      map.set(o.letterId, img);
    }
  }, [ornaments]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const videoEl = videoRef.current;
    if (!canvas || !videoEl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let destroyed = false;
    let rafId = 0;
    let mediaStream: MediaStream | null = null;
    let handsDetector: InstanceType<NonNullable<Window['Hands']>> | null = null;

    const { foliage, garland, lights, gifts, sparkles } = createTreeGeometry();
    let pluckSparks: PluckSpark[] = [];

    const metrics: TreeLayoutMetrics = {
      W: 0,
      H: 0,
      treeCx: 0,
      treeBaseY: 0,
      treeTipY: 0,
      treeH: 0,
      treeMaxR: 0,
    };

    const santa: SantaKinematics = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      targetX: 0,
      targetY: 0,
      climbPhase: 0,
      facing: 1,
      reachP: 0,
      pluckBounce: 0,
      climbing: false,
      pluckCooldown: 0,
      pluckHoldSec: 0,
      nearestOrn: null,
      nearestScreenX: 0,
      nearestScreenY: 0,
    };

    function resize() {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const DPR = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(W * DPR);
      canvas!.height = Math.round(H * DPR);
      ctx!.setTransform(DPR, 0, 0, DPR, 0, 0);

      metrics.W = W;
      metrics.H = H;
      metrics.treeCx = W * 0.5;
      metrics.treeBaseY = H * 0.77;
      metrics.treeTipY = H * 0.19;
      metrics.treeH = metrics.treeBaseY - metrics.treeTipY;
      metrics.treeMaxR = Math.min(W * 0.21, metrics.treeH * 0.44);

      if (!santa.x) {
        santa.x = metrics.treeCx - metrics.treeMaxR * 0.4;
        santa.y = metrics.treeBaseY - metrics.treeH * 0.25;
        santa.targetX = santa.x;
        santa.targetY = santa.y;
      }
    }

    let audioCtx: AudioContext | null = null;
    function chime(notes: number[]) {
      try {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        notes.forEach((freq, i) => {
          setTimeout(() => {
            if (!audioCtx) return;
            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.08, now + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
            osc.connect(g);
            g.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.95);
          }, i * 70);
        });
      } catch {
        // ignore
      }
    }

    let stage = placingIdRef.current ? 3 : 0;
    let growP = placingIdRef.current ? 1 : 0;
    let lightP = placingIdRef.current ? 1 : 0;
    let giftP = placingIdRef.current ? 1 : 0;

    let camReady = false;
    let isProcessingHand = false;
    let latestLandmarks: HandLandmark[][] = [];
    let currentGesture: StrictGesture = 'none';
    let currentGestureBadge = 'Show hand';
    let handCursorX = 0.5;
    let handCursorY = 0.5;
    let gestureHoldSec = 0;
    let cooldownSec = 0;
    let uiSyncAccum = 0;
    let treeRot = 0;
    let rotSpeed = 0.24;

    let hoverPlacement: { f: number; angle: number; screenX: number; screenY: number } | null = null;
    let projectedOrnaments: ProjectedOrnament[] = [];

    function unlockNextStage() {
      if (stage >= 3) return;
      stage++;
      gestureHoldSec = 0;
      cooldownSec = STAGE_COOLDOWN_SEC;
      setStageState(stage);
      setHoldPct(0);
      if (stage === 1) chime([440, 554.37, 659.25, 880]);
      if (stage === 2) chime([587.33, 880, 1174.66, 1479.98]);
      if (stage === 3) {
        // Prevent Step 3's Closed Fist from immediately accidental-plucking a stamp!
        santa.pluckCooldown = 1.6;
        santa.pluckHoldSec = 0;
        chime([523.25, 659.25, 783.99, 1046.5]);
      }
    }

    function resetTree() {
      stage = 0;
      growP = 0;
      lightP = 0;
      giftP = 0;
      gestureHoldSec = 0;
      cooldownSec = 0;
      setStageState(0);
      setHoldPct(0);
      setPluckNotice(null);
    }

    let pluckBusy = false;
    async function triggerPluckStamp(orn: TreeOrnament, sx: number, sy: number) {
      if (pluckBusy) return;
      pluckBusy = true;
      chime([659.25, 880, 1318.51]);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        const sp = 55 + Math.random() * 110;
        pluckSparks.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 30,
          life: 0.75 + Math.random() * 0.35,
          color: i % 2 === 0 ? '#FFE182' : '#E86E5A',
        });
      }
      santa.pluckCooldown = 1.4;
      santa.pluckHoldSec = 0;
      santa.pluckBounce = 1;
      try {
        const notice = await onPluckOrnamentRef.current(orn);
        if (notice && !destroyed) {
          setPluckNotice(notice);
          window.setTimeout(() => {
            if (!destroyed) setPluckNotice((cur) => (cur === notice ? null : cur));
          }, 2400);
        }
      } finally {
        pluckBusy = false;
      }
    }

    function onHandsResults(results: { multiHandLandmarks?: HandLandmark[][] }) {
      const lms = results.multiHandLandmarks;
      if (!lms || lms.length === 0) {
        latestLandmarks = [];
        currentGesture = 'none';
        currentGestureBadge = 'Show hand';
        return;
      }
      latestLandmarks = lms;
      let chosen = classifyStrictHandGesture(lms[0]);
      if (chosen.gesture === 'none' && lms.length > 1) {
        chosen = classifyStrictHandGesture(lms[1]);
      }
      currentGesture = chosen.gesture;
      currentGestureBadge = chosen.gesture === 'none' ? 'Hand detected' : `${chosen.emoji} ${chosen.label}`;
      handCursorX = chosen.cursorX;
      handCursorY = chosen.cursorY;
    }

    function handleCanvasMove(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;

      if (placingIdRef.current) {
        hoverPlacement = projectScreenPointToTreeCone(px, py, metrics, treeRot);
        return;
      }
      hoverPlacement = null;

      if (!camReady && stage >= 3) {
        // Keep Santa smoothly following the cursor across the whole tree region without sticking at edges
        const padX = metrics.treeMaxR * 1.25;
        santa.targetX = clamp(px, metrics.treeCx - padX, metrics.treeCx + padX);
        santa.targetY = clamp(py, metrics.treeTipY, metrics.treeBaseY + 12);
      }
    }

    async function handleCanvasClick(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;

      // Tap anywhere on the room while summoning (without camera) advances the tree stage!
      if (!placingIdRef.current && stage < 3 && !camReady) {
        unlockNextStage();
        return;
      }

      if (placingIdRef.current) {
        const hit = projectScreenPointToTreeCone(px, py, metrics, treeRot);
        if (!hit) return;
        const letterId = placingIdRef.current;
        setSavingPlace(true);
        try {
          const res = await fetch(`/api/letters/${letterId}/placement`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ treeF: hit.f, treeAngle: hit.angle }),
          });
          if (res.ok) {
            hoverPlacement = null;
            setPlaceSavedToast(true);
            onPlacedOrnamentRef.current();
            window.setTimeout(() => setPlaceSavedToast(false), 2600);
          }
        } finally {
          setSavingPlace(false);
        }
        return;
      }

      for (let i = projectedOrnaments.length - 1; i >= 0; i--) {
        const p = projectedOrnaments[i];
        if (
          px >= p.screenX - p.w * 0.65 &&
          px <= p.screenX + p.w * 0.65 &&
          py >= p.screenY - p.h * 0.65 &&
          py <= p.screenY + p.h * 0.65
        ) {
          santa.targetX = p.screenX;
          santa.targetY = p.screenY;
          void triggerPluckStamp(p.orn, p.screenX, p.screenY);
          return;
        }
      }
      setPluckNotice(null);
    }

    async function loadMediaPipeScript(): Promise<void> {
      if (typeof window.Hands === 'function') return;
      await new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>('script[data-mp-hands]');
        if (existing) {
          if (existing.dataset.loaded === '1' || typeof window.Hands === 'function') {
            resolve();
            return;
          }
          if (existing.dataset.failed === '1') {
            existing.remove();
          } else {
            existing.addEventListener('load', () => resolve(), { once: true });
            existing.addEventListener('error', () => reject(new Error('Failed to load MediaPipe Hands')), { once: true });
            return;
          }
        }
        const script = document.createElement('script');
        script.src = '/mediapipe/hands/hands.js';
        script.dataset.mpHands = '1';
        script.async = true;
        script.onload = () => {
          script.dataset.loaded = '1';
          resolve();
        };
        script.onerror = () => {
          script.dataset.failed = '1';
          reject(new Error('Could not load MediaPipe Hands.'));
        };
        document.head.appendChild(script);
      });
    }

    let camStarting = false;
    let mpReady = false;
    let consecutiveSendErrors = 0;

    function stopCamera() {
      camReady = false;
      mpReady = false;
      camStarting = false;
      latestLandmarks = [];
      currentGesture = 'none';
      currentGestureBadge = 'Show hand';
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        mediaStream = null;
      }
      if (videoEl) {
        videoEl.srcObject = null;
      }
      try {
        handsDetector?.close?.();
      } catch {
        // ignore
      }
      handsDetector = null;
      if (!destroyed) {
        setCamActive(false);
        setCamLoading(false);
      }
    }

    async function pumpCamera() {
      if (destroyed || !camReady || !handsDetector) return;
      if (videoEl!.readyState >= 2 && videoEl!.videoWidth > 0 && !isProcessingHand) {
        isProcessingHand = true;
        try {
          await handsDetector.send({ image: videoEl! });
          if (!mpReady) {
            mpReady = true;
            if (currentGesture === 'none') currentGestureBadge = 'Show hand';
          }
          consecutiveSendErrors = 0;
        } catch (err) {
          consecutiveSendErrors += 1;
          if (consecutiveSendErrors >= 10 && !destroyed) {
            setCamError(
              err instanceof Error
                ? `Hand tracking error: ${err.message}`
                : 'Hand tracking failed to initialize. Try reloading the page.'
            );
            isProcessingHand = false;
            return;
          }
        }
        isProcessingHand = false;
      }
      if (!destroyed && camReady) requestAnimationFrame(pumpCamera);
    }

    async function startCamera() {
      if (camReady || camStarting) return;
      camStarting = true;
      setCamError(null);
      setCamLoading(true);
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera unavailable on this browser (use tap or Space to summon).');
        }

        // Request camera FIRST inside the click gesture so Safari/Chrome never drop user activation!
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (destroyed) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }

        videoEl!.srcObject = mediaStream;
        if (videoEl!.readyState < 2) {
          await new Promise<void>((resolve) => {
            const onLoaded = () => {
              videoEl!.removeEventListener('loadedmetadata', onLoaded);
              resolve();
            };
            videoEl!.addEventListener('loadedmetadata', onLoaded);
            window.setTimeout(resolve, 1500);
          });
        }
        await videoEl!.play();
        if (destroyed) return;

        // Show live camera PiP immediately while MediaPipe lite model loads in the background!
        camReady = true;
        mpReady = false;
        currentGestureBadge = 'Loading hand AI…';
        setCamActive(true);
        setCamLoading(false);

        await loadMediaPipeScript();
        if (destroyed || !camReady) return;

        if (typeof window.Hands !== 'function') {
          throw new Error('Hand AI script did not initialize. Please reload and try again.');
        }

        handsDetector = new window.Hands({
          locateFile: (file: string) => `/mediapipe/hands/${file}`,
        });
        handsDetector.setOptions({
          maxNumHands: 2,
          modelComplexity: 0, // Lite model (2MB): 3x faster startup with crisp single-hand accuracy
          minDetectionConfidence: 0.68,
          minTrackingConfidence: 0.6,
        });
        handsDetector.onResults(onHandsResults);
        pumpCamera();
      } catch (err) {
        const msg =
          err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
            ? 'Camera permission blocked — allow camera access in your browser address bar, then try again.'
            : err instanceof DOMException && err.name === 'NotFoundError'
              ? 'No webcam detected on this device.'
              : err instanceof Error
                ? err.message
                : 'Could not open camera.';
        stopCamera();
        if (!destroyed) setCamError(msg);
      } finally {
        camStarting = false;
        if (!destroyed) setCamLoading(false);
      }
    }

    engineRef.current = {
      startCamera,
      stopCamera,
      advanceManual: unlockNextStage,
      resetTree,
      handleCanvasClick,
      handleCanvasMove,
    };

    function renderCameraPip() {
      if (!camReady || videoEl!.readyState < 2) return;
      const pipW = Math.min(200, Math.max(135, metrics.W * 0.16));
      const pipH = Math.round(pipW * 0.72);
      const x = metrics.W - pipW - 20;
      const y = 18;
      const vw = videoEl!.videoWidth || 640;
      const vh = videoEl!.videoHeight || 480;
      const targetAspect = pipW / pipH;
      const srcAspect = vw / vh;
      let sx = 0, sy = 0, sw = vw, sh = vh;
      if (srcAspect > targetAspect) {
        sw = vh * targetAspect;
        sx = (vw - sw) * 0.5;
      } else {
        sh = vw / targetAspect;
        sy = (vh - sh) * 0.5;
      }

      ctx!.save();
      ctx!.beginPath();
      ctx!.roundRect(x, y, pipW, pipH, 14);
      ctx!.clip();

      ctx!.save();
      ctx!.translate(x + pipW, y);
      ctx!.scale(-1, 1);
      ctx!.drawImage(videoEl!, sx, sy, sw, sh, 0, 0, pipW, pipH);
      ctx!.restore();

      if (latestLandmarks.length > 0) {
        ctx!.lineCap = 'round';
        ctx!.strokeStyle = 'rgba(255,252,244,0.92)';
        ctx!.lineWidth = 1.8;
        for (const lm of latestLandmarks) {
          const pts = lm.map((p) => {
            const u = (p.x * vw - sx) / sw;
            const v = (p.y * vh - sy) / sh;
            return [x + (1 - u) * pipW, y + v * pipH];
          });
          ctx!.beginPath();
          for (const [a, b] of HAND_CONNECTIONS) {
            ctx!.moveTo(pts[a][0], pts[a][1]);
            ctx!.lineTo(pts[b][0], pts[b][1]);
          }
          ctx!.stroke();
          ctx!.fillStyle = currentGesture === 'none' ? '#fff' : '#F4CF67';
          for (let i = 0; i < 21; i++) {
            ctx!.beginPath();
            ctx!.arc(pts[i][0], pts[i][1], FINGERTIP_SET.has(i) ? 3.4 : 2, 0, TAU);
            ctx!.fill();
          }
        }
      }
      ctx!.restore();

      ctx!.save();
      ctx!.strokeStyle = currentGesture !== 'none' ? '#F4CF67' : 'rgba(253,251,244,0.35)';
      ctx!.lineWidth = 2.2;
      ctx!.setLineDash([6, 4]);
      ctx!.beginPath();
      ctx!.roundRect(x, y, pipW, pipH, 14);
      ctx!.stroke();
      ctx!.setLineDash([]);

      // Tiny live gesture badge inside bottom of Camera PIP so user always sees what camera detects
      const badgeW = pipW - 14;
      const badgeH = 22;
      const badgeX = x + 7;
      const badgeY = y + pipH - badgeH - 6;
      ctx!.fillStyle = currentGesture !== 'none' ? 'rgba(46, 106, 78, 0.88)' : 'rgba(28, 22, 18, 0.68)';
      ctx!.beginPath();
      ctx!.roundRect(badgeX, badgeY, badgeW, badgeH, 999);
      ctx!.fill();
      ctx!.fillStyle = '#FDFBF4';
      ctx!.font = '700 12px sans-serif';
      ctx!.textAlign = 'center';
      ctx!.textBaseline = 'middle';
      ctx!.fillText(currentGestureBadge, badgeX + badgeW * 0.5, badgeY + badgeH * 0.52);
      ctx!.restore();
    }

    let startMs = 0;
    let prevMs = 0;
    const renderFrame = (nowMs: number) => {
      if (destroyed) return;
      rafId = requestAnimationFrame(renderFrame);

      if (!startMs) {
        startMs = nowMs;
        prevMs = nowMs;
      }
      const dt = clamp((nowMs - prevMs) * 0.001, 0, 0.05);
      prevMs = nowMs;
      const realT = (nowMs - startMs) * 0.001;

      // Keep the 3D Christmas tree rotating continuously at all times so you actively steer Santa to pick stamps!
      rotSpeed = lerp(rotSpeed, 0.24, clamp(dt * 4, 0, 1));
      treeRot += dt * rotSpeed;

      if (stage >= 1) growP = Math.min(1, growP + dt * 0.92);
      if (stage >= 2) lightP = Math.min(1, lightP + dt * 1.18);
      if (stage >= 3) giftP = Math.min(1, giftP + dt * 1.25);

      cooldownSec = Math.max(0, cooldownSec - dt);
      santa.pluckCooldown = Math.max(0, santa.pluckCooldown - dt);

      // Phase A: Summoning Stages 0..2
      if (camReady && stage < 3 && cooldownSec <= 0) {
        const expected = GESTURE_STEPS[stage].gesture;
        if (currentGesture === expected) {
          gestureHoldSec += dt;
          if (gestureHoldSec >= HOLD_REQUIRED_SEC) unlockNextStage();
        } else {
          gestureHoldSec = Math.max(0, gestureHoldSec - dt * 2.5);
        }
      }

      // Phase B: Harvest Santa Hand Control
      santa.climbing = false;
      if (stage >= 3 && !placingIdRef.current) {
        if (camReady && currentGesture === 'ok_pinch') {
          santa.climbing = true;
          const normY = clamp((handCursorY - 0.14) / 0.72, 0, 1);
          const py = lerp(metrics.treeTipY + 18, metrics.treeBaseY - 12, normY);
          const f = clamp((metrics.treeBaseY - py) / metrics.treeH, 0.06, 0.92);
          const maxR = (1 - f * 0.85) * metrics.treeMaxR;
          const normX = clamp((handCursorX - 0.22) / 0.56, 0, 1) * 2 - 1;
          santa.targetX = metrics.treeCx + normX * maxR;
          santa.targetY = py;
        }

        const prevX = santa.x;
        const prevY = santa.y;
        const stepFactor = clamp(dt * 6.8, 0, 1);
        santa.x += (santa.targetX - santa.x) * stepFactor;
        santa.y += (santa.targetY - santa.y) * stepFactor;
        const movedX = santa.x - prevX;
        const movedY = santa.y - prevY;
        santa.vx = lerp(santa.vx, dt > 0.001 ? movedX / dt : 0, clamp(dt * 9, 0, 1));
        santa.vy = lerp(santa.vy, dt > 0.001 ? movedY / dt : 0, clamp(dt * 9, 0, 1));
        const moveDist = Math.hypot(movedX, movedY);
        if (moveDist > 0.45) {
          santa.climbing = true;
          santa.climbPhase += moveDist * 0.12;
        }
        if (Math.abs(santa.vx) > 25) santa.facing = santa.vx > 0 ? 1 : -1;
        santa.pluckBounce = Math.max(0, santa.pluckBounce - dt * 2.2);

        let bestOrn: TreeOrnament | null = null;
        let bestDist = 66;
        let bestX = 0;
        let bestY = 0;
        for (const p of projectedOrnaments) {
          const d = Math.hypot(p.screenX - santa.x, p.screenY - santa.y);
          if (d < bestDist) {
            bestDist = d;
            bestOrn = p.orn;
            bestX = p.screenX;
            bestY = p.screenY;
          }
        }
        santa.nearestOrn = bestOrn;
        santa.nearestScreenX = bestX;
        santa.nearestScreenY = bestY;
        santa.reachP = lerp(santa.reachP, bestOrn ? 0.65 : 0, clamp(dt * 10, 0, 1));

        if (camReady && bestOrn && currentGesture === 'closed_fist' && santa.pluckCooldown <= 0) {
          santa.pluckHoldSec += dt;
          if (santa.pluckHoldSec >= HOLD_REQUIRED_SEC) {
            void triggerPluckStamp(bestOrn, bestX, bestY);
          }
        } else {
          santa.pluckHoldSec = Math.max(0, santa.pluckHoldSec - dt * 2.5);
        }
      }

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.08) {
        uiSyncAccum = 0;
        const pct =
          stage < 3
            ? Math.round(clamp(gestureHoldSec / HOLD_REQUIRED_SEC, 0, 1) * 100)
            : Math.round(clamp(santa.pluckHoldSec / HOLD_REQUIRED_SEC, 0, 1) * 100);
        setHoldPct(pct);
        setNearStampLabel(
          santa.nearestOrn ? `Day ${santa.nearestOrn.dayIndex} (${santa.nearestOrn.authorName})` : null
        );
      }

      // 1. Cozy candlelit living room & snowman
      drawCozyLivingRoom(ctx!, metrics, realT);

      const rot = treeRot;
      const gEase = easeOutCubic(growP);
      projectedOrnaments = [];

      // 2. 3D Crayon Christmas Tree, lights, garlands, ornaments & Harvest Santa
      if (growP > 0.01) {
        const { treeCx, treeBaseY, treeTipY, treeH, treeMaxR } = metrics;
        ctx!.fillStyle = 'rgba(42, 22, 14, 0.28)';
        ctx!.beginPath();
        ctx!.ellipse(treeCx, treeBaseY + 20, treeMaxR * 0.94 * gEase, 18 * gEase, 0, 0, TAU);
        ctx!.fill();

        ctx!.fillStyle = '#7A4C30';
        ctx!.fillRect(treeCx - 16, treeBaseY - 12, 32, 38 * gEase);

        type DrawItem = {
          z: number;
          kind: 'leaf' | 'garland' | 'light' | 'stamp';
          x: number;
          y: number;
          w: number;
          h: number;
          tilt: number;
          color: string;
          alpha: number;
          isBauble?: boolean;
          orn?: TreeOrnament;
          cosP?: number;
        };
        const items: DrawItem[] = [];

        for (let i = 0; i < foliage.length; i++) {
          const p = foliage[i];
          if (p.f > gEase * 1.05) continue;
          const localPop = easeOutCubic(clamp((gEase * 1.05 - p.f) / 0.14, 0, 1));
          const r = p.rNorm * treeMaxR * localPop;
          const phi = p.angle + rot;
          const cosP = Math.cos(phi);
          const x = treeCx + r * Math.sin(phi);
          const z = r * cosP;
          const y = treeBaseY - p.f * treeH + z * 0.14;
          items.push({
            z,
            kind: 'leaf',
            x,
            y,
            w: p.w * localPop,
            h: p.h * localPop,
            tilt: p.tilt + Math.sin(phi) * 0.2,
            color: p.isSnowTip ? '#FBF5E6' : p.color,
            alpha: p.alpha * (cosP < 0 ? 0.78 : 1),
          });
        }

        if (lightP > 0.01) {
          const lEase = easeOutCubic(lightP);
          for (let i = 0; i < garland.length; i++) {
            const g = garland[i];
            if (1 - g.f > lEase) continue;
            const r = g.rNorm * treeMaxR;
            const phi = g.angle + rot;
            if (Math.cos(phi) < -0.15) continue;
            const x = treeCx + r * Math.sin(phi);
            const z = r * Math.cos(phi) + 4;
            const y = treeBaseY - (g.f + g.jitter) * treeH + z * 0.14;
            items.push({
              z,
              kind: 'garland',
              x,
              y,
              w: g.isBerry ? 4.5 : 8,
              h: g.isBerry ? 4.5 : 5.2,
              tilt: 0.25,
              color: g.isBerry ? '#DF4C44' : i % 2 === 0 ? '#F2CA5A' : '#E2A63C',
              alpha: 0.94,
            });
          }

          for (const b of lights) {
            if (1 - b.f > lEase) continue;
            const r = b.rNorm * treeMaxR;
            const phi = b.angle + rot;
            const cosP = Math.cos(phi);
            if (cosP < -0.1) continue;
            const x = treeCx + r * Math.sin(phi);
            const z = r * cosP + 6;
            const y = treeBaseY - b.f * treeH + z * 0.14;
            const tw = 0.65 + 0.35 * Math.sin(realT * b.freq + b.phase);
            items.push({
              z,
              kind: 'light',
              x,
              y,
              w: b.size * (b.isBauble ? 1 : tw),
              h: b.size * (b.isBauble ? 1 : tw),
              tilt: 0,
              color: b.color,
              alpha: b.isBauble ? 0.96 : 0.65 + tw * 0.35,
              isBauble: b.isBauble,
            });
          }
        }

        for (const orn of ornamentsRef.current) {
          if (orn.treeF > gEase) continue;
          const shapeSpec = getDoorShape(orn.dayIndex);
          const pop = easeOutBack(clamp((gEase - orn.treeF) / 0.15, 0, 1));
          const r = (1 - orn.treeF * 0.86) * treeMaxR * 1.04;
          const phi = orn.treeAngle + rot;
          const cosP = Math.cos(phi);
          const x = treeCx + r * Math.sin(phi);
          const z = r * cosP + 14;
          const y = treeBaseY - orn.treeF * treeH + z * 0.14;
          const depthScale = lerp(0.74, 1.1, (cosP + 1) * 0.5) * pop;
          const baseUnit = clamp(treeMaxR * 0.28, 38, 58);
          const aspect = shapeSpec.canvasWidth / shapeSpec.canvasHeight;
          const w = (aspect >= 1 ? baseUnit * 1.15 : baseUnit * 0.82) * depthScale;
          const h = w / aspect;
          items.push({
            z,
            kind: 'stamp',
            x,
            y: y + Math.sin(realT * 2.8 + orn.dayIndex) * 2.5,
            w,
            h,
            tilt: Math.sin(realT * 2.2 + orn.dayIndex * 1.4) * 0.08,
            color: orn.stringColor === 'brick_red' ? '#C8443C' : '#2E6A4E',
            alpha: cosP < -0.15 ? 0.36 : 0.98,
            orn,
            cosP,
          });
        }

        items.sort((a, b) => a.z - b.z);

        for (const it of items) {
          ctx!.save();
          ctx!.globalAlpha = it.alpha;
          ctx!.translate(it.x, it.y);
          if (it.kind === 'leaf' || it.kind === 'garland') {
            ctx!.rotate(it.tilt);
            ctx!.fillStyle = it.color;
            ctx!.beginPath();
            ctx!.ellipse(0, 0, it.w, it.h, 0, 0, TAU);
            ctx!.fill();
          } else if (it.kind === 'light') {
            if (!it.isBauble) {
              const glow = ctx!.createRadialGradient(0, 0, 1, 0, 0, it.w * 3.2);
              glow.addColorStop(0, 'rgba(255, 232, 150, 0.78)');
              glow.addColorStop(1, 'rgba(255, 232, 150, 0)');
              ctx!.fillStyle = glow;
              ctx!.beginPath();
              ctx!.arc(0, 0, it.w * 3.2, 0, TAU);
              ctx!.fill();
            }
            ctx!.fillStyle = it.color;
            ctx!.beginPath();
            ctx!.arc(0, 0, it.w, 0, TAU);
            ctx!.fill();
            if (it.isBauble) {
              ctx!.fillStyle = 'rgba(255,255,255,0.52)';
              ctx!.beginPath();
              ctx!.arc(-it.w * 0.3, -it.w * 0.3, it.w * 0.25, 0, TAU);
              ctx!.fill();
            }
          } else if (it.kind === 'stamp' && it.orn) {
            const shapeSpec = getDoorShape(it.orn.dayIndex);
            ctx!.strokeStyle = it.color;
            ctx!.lineWidth = 2.2;
            ctx!.beginPath();
            ctx!.moveTo(0, -it.h * 0.5 - 11);
            ctx!.lineTo(0, -it.h * 0.5 + 3);
            ctx!.stroke();
            ctx!.shadowColor = 'rgba(24, 14, 10, 0.45)';
            ctx!.shadowBlur = 10;
            ctx!.rotate(it.tilt);

            const img = stampImagesRef.current.get(it.orn.letterId);
            if (img && img.complete && img.naturalWidth > 0) {
              ctx!.drawImage(img, -it.w * 0.5, -it.h * 0.5, it.w, it.h);
            } else {
              ctx!.fillStyle = '#FAF5E8';
              if (shapeSpec.shape === 'circle') {
                ctx!.beginPath();
                ctx!.arc(0, 0, it.w * 0.5, 0, TAU);
                ctx!.fill();
              } else {
                ctx!.fillRect(-it.w * 0.5, -it.h * 0.5, it.w, it.h);
              }
            }

            // Crisp pine-green checkmark badge on already-opened stamps
            if (it.orn.isSolved && (it.cosP ?? 1) >= -0.1) {
              ctx!.shadowBlur = 0;
              ctx!.fillStyle = '#2E6A4E';
              ctx!.beginPath();
              ctx!.arc(it.w * 0.42, -it.h * 0.42, 9.5, 0, TAU);
              ctx!.fill();
              ctx!.strokeStyle = '#FDFBF4';
              ctx!.lineWidth = 2;
              ctx!.beginPath();
              ctx!.moveTo(it.w * 0.42 - 4, -it.h * 0.42);
              ctx!.lineTo(it.w * 0.42 - 1, -it.h * 0.42 + 3.2);
              ctx!.lineTo(it.w * 0.42 + 4.5, -it.h * 0.42 - 3);
              ctx!.stroke();
            }

            if ((it.cosP ?? 1) >= -0.15) {
              projectedOrnaments.push({ orn: it.orn, screenX: it.x, screenY: it.y, w: it.w, h: it.h });
            }
          }
          ctx!.restore();
        }

        if (lightP > 0.05) {
          const starScale = easeOutBack(clamp(lightP * 1.4, 0, 1)) * (1 + 0.05 * Math.sin(realT * 2.5));
          drawCrayonStar(ctx!, treeCx, treeTipY - 12, 26, starScale);
        }

        if (giftP > 0.02) {
          for (const g of gifts) {
            const pop = easeOutBack(clamp((giftP - g.delay) / 0.5, 0, 1));
            drawCrayonGift(ctx!, treeCx + g.dxNorm * treeMaxR, treeBaseY + g.dy, g.w, g.h, g.fill, g.ribbon, pop);
          }
        }

        if (stage >= 3 && !placingIdRef.current) {
          drawClimbingHarvestSanta(ctx!, santa, metrics, realT);
        }

        if (placingIdRef.current && hoverPlacement) {
          const hp = hoverPlacement;
          const img = stampImagesRef.current.get(placingIdRef.current);
          ctx!.save();
          ctx!.translate(hp.screenX, hp.screenY);
          ctx!.strokeStyle = '#FFE285';
          ctx!.lineWidth = 2.5;
          ctx!.setLineDash([5, 4]);
          ctx!.strokeRect(-30, -30, 60, 60);
          if (img && img.complete && img.naturalWidth > 0) {
            ctx!.globalAlpha = 0.92;
            ctx!.drawImage(img, -28, -28, 56, 56);
          }
          ctx!.restore();
        }
      }

      // Floating warm sparkles & pluck sparks
      if (giftP > 0.1) {
        ctx!.save();
        for (const sp of sparkles) {
          const y = ((sp.y - realT * sp.speed) % 1 + 1) % 1;
          const x = sp.x + Math.sin(realT + sp.phase) * 0.015;
          const alpha = (0.3 + 0.5 * Math.sin(realT * 3 + sp.phase)) * giftP;
          ctx!.fillStyle = `rgba(255, 224, 128, ${alpha.toFixed(2)})`;
          ctx!.beginPath();
          ctx!.arc(x * metrics.W, y * metrics.H, sp.r, 0, TAU);
          ctx!.fill();
        }
        ctx!.restore();
      }

      if (pluckSparks.length > 0) {
        pluckSparks = pluckSparks.filter((p) => p.life > 0);
        for (const p of pluckSparks) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 120 * dt;
          p.life -= dt;
          ctx!.fillStyle = p.color;
          ctx!.globalAlpha = clamp(p.life, 0, 1);
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, 3.5, 0, TAU);
          ctx!.fill();
        }
        ctx!.globalAlpha = 1;
      }

      renderCameraPip();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        unlockNextStage();
      } else if (e.code === 'Escape') {
        onExitRef.current();
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKeyDown);
    resize();
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      if (mediaStream) mediaStream.getTracks().forEach((t) => t.stop());
      try {
        handsDetector?.close?.();
      } catch {
        // ignore
      }
    };
  }, []);

  const activeStep = stageState < 3 ? GESTURE_STEPS[stageState] : null;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, overflow: 'hidden' }}>
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        style={{ position: 'fixed', width: 1, height: 1, opacity: 0.001, pointerEvents: 'none' }}
      />

      <canvas
        ref={canvasRef}
        onClick={(e) => engineRef.current?.handleCanvasClick(e.clientX, e.clientY)}
        onMouseMove={(e) => engineRef.current?.handleCanvasMove(e.clientX, e.clientY)}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          cursor: placingLetterId ? 'crosshair' : 'default',
        }}
      />

      {/* Top-left quiet navigation */}
      <div style={{ position: 'fixed', top: 18, left: 24, zIndex: 70, display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          type="button"
          onClick={onExit}
          aria-label="Return to Advent house"
          style={{
            background: 'rgba(253,251,244,0.88)',
            border: '2px dashed rgba(143,93,60,0.45)',
            borderRadius: 999,
            color: '#382E28',
            fontSize: '1.02rem',
            fontWeight: 700,
            padding: '5px 16px',
          }}
        >
          ← back to house
        </button>

        {!placingLetterId && (
          camActive ? (
            <button
              type="button"
              onClick={() => engineRef.current?.stopCamera()}
              style={{
                background: 'rgba(253,251,244,0.88)',
                border: '2px solid rgba(46,106,78,0.55)',
                borderRadius: 999,
                color: '#1C4B3F',
                fontSize: '0.94rem',
                fontWeight: 700,
                padding: '5px 14px',
              }}
            >
              📷 Camera On · Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={camLoading}
              onClick={() => {
                dismissGuideForever();
                engineRef.current?.startCamera();
              }}
              style={{
                background: 'rgba(244,207,103,0.94)',
                border: 'none',
                borderRadius: 999,
                color: '#382E28',
                fontSize: '0.96rem',
                fontWeight: 700,
                padding: '5px 14px',
              }}
            >
              {camLoading
                ? 'Opening camera…'
                : stageState >= 3
                  ? '👌 Hand Santa'
                  : '🖐️ Hand Camera'}
            </button>
          )
        )}

        {stageState > 0 && !placingLetterId && (
          <button
            type="button"
            onClick={() => engineRef.current?.resetTree()}
            style={{
              background: 'rgba(253,251,244,0.78)',
              border: 'none',
              borderRadius: 999,
              color: '#5A483C',
              fontSize: '0.94rem',
              fontWeight: 700,
              padding: '5px 12px',
            }}
          >
            replay ↻
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowHelpTip((v) => !v)}
          aria-label="Hand gesture quick guide"
          style={{
            background: 'rgba(253,251,244,0.8)',
            border: 'none',
            borderRadius: '50%',
            color: '#382E28',
            fontSize: '0.96rem',
            fontWeight: 900,
            width: 34,
            height: 34,
            minHeight: 34,
            padding: 0,
          }}
        >
          ?
        </button>
      </div>

      {showHelpTip && (
        <div
          className="cotton-paper"
          style={{
            position: 'fixed',
            top: 64,
            left: 24,
            zIndex: 74,
            padding: '12px 16px',
            fontSize: '0.92rem',
            color: '#382E28',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            maxWidth: 280,
          }}
        >
          <div><strong>Summon:</strong> 🖐️ Palm → ✌️ Peace → ✊ Fist</div>
          <div><strong>Santa:</strong> 👌 OK to climb · ✊ Fist to pluck</div>
        </div>
      )}

      {/* Center launch buttons (guide text shown ONCE ONLY on first visit!) */}
      {!camActive && stageState === 0 && !placingLetterId && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 65,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            pointerEvents: 'none',
            textAlign: 'center',
            padding: 24,
          }}
        >
          {showFirstTimeGuide && (
            <>
              <p
                className="font-display crayon-heading"
                style={{
                  margin: 0,
                  fontSize: '2.2rem',
                  color: '#F5D76E',
                  textShadow: '0 2px 12px rgba(20,12,8,0.75)',
                }}
              >
                Summon Your Tree
              </p>
              <p style={{ margin: 0, fontSize: '1rem', color: '#FAF5E8', fontWeight: 700, textShadow: '0 2px 8px rgba(0,0,0,0.55)' }}>
                🖐️ → ✌️ → ✊ summon · 👌 steer Santa · ✊ pluck letter
              </p>
            </>
          )}
          <div style={{ display: 'flex', gap: 12, marginTop: 4, pointerEvents: 'auto', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn-crimson"
              disabled={camLoading}
              onClick={() => {
                dismissGuideForever();
                engineRef.current?.startCamera();
              }}
            >
              {camLoading ? 'Opening camera…' : '🖐️ Hand Camera'}
            </button>
            <button
              type="button"
              className="btn-paper"
              onClick={() => {
                dismissGuideForever();
                engineRef.current?.advanceManual();
              }}
            >
              Summon →
            </button>
          </div>
          {camError && (
            <p style={{ margin: '4px 0 0', fontSize: '0.92rem', color: '#FFD2CC', fontWeight: 700 }}>
              {camError}
            </p>
          )}
        </div>
      )}

      {placingLetterId && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 72,
            background: 'rgba(253,251,244,0.92)',
            border: '2px dashed #C8443C',
            borderRadius: 999,
            padding: '6px 18px',
            color: '#C8443C',
            fontSize: '1.06rem',
            fontWeight: 700,
            pointerEvents: 'none',
          }}
        >
          {savingPlace ? 'Hanging…' : 'Click a branch to hang your stamp ✦'}
        </div>
      )}

      {placeSavedToast && (
        <div
          style={{
            position: 'fixed',
            top: 68,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 72,
            background: 'rgba(46,106,78,0.94)',
            color: '#FDFBF4',
            borderRadius: 999,
            padding: '5px 16px',
            fontSize: '0.96rem',
            fontWeight: 700,
          }}
        >
          ✦ Hung on the tree!
        </div>
      )}

      {/* Minimal Whisper Pill: ONLY visible while summoning OR when Santa locks onto a stamp */}
      {((activeStep && (camActive || stageState > 0)) || (!activeStep && nearStampLabel)) && (
        <div
          style={{
            position: 'fixed',
            bottom: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 70,
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            background: 'rgba(253, 251, 244, 0.9)',
            border: '2px dashed rgba(143, 93, 60, 0.4)',
            borderRadius: 999,
            padding: '6px 18px',
            maxWidth: '90vw',
          }}
        >
          {activeStep ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.98rem', color: '#382E28', fontWeight: 700 }}>
                <span style={{ color: '#C8443C' }}>
                  {stageState + 1}/3 · {activeStep.emoji} {activeStep.name}
                </span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.advanceManual()}
                  style={{ background: 'none', border: 'none', color: '#2E6A4E', fontWeight: 800, padding: 0, minHeight: 26, textDecoration: 'underline' }}
                >
                  next →
                </button>
              </div>
              {holdPct > 0 && (
                <div style={{ width: 150, height: 4, borderRadius: 99, background: 'rgba(143,93,60,0.2)', overflow: 'hidden' }}>
                  <div style={{ width: `${holdPct}%`, height: '100%', background: '#C8443C', transition: 'width 0.06s linear' }} />
                </div>
              )}
            </>
          ) : (
            <>
              <div style={{ fontSize: '0.98rem', color: '#C8443C', fontWeight: 800 }}>
                ✊ Pluck {nearStampLabel}
              </div>
              {holdPct > 0 && (
                <div style={{ width: 140, height: 4, borderRadius: 99, background: 'rgba(143,93,60,0.2)', overflow: 'hidden' }}>
                  <div style={{ width: `${holdPct}%`, height: '100%', background: '#2E6A4E', transition: 'width 0.06s linear' }} />
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Always-visible camera error toast at ANY stage so camera issues never fail silently */}
      {camError && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            top: 68,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 76,
            background: 'rgba(142, 31, 36, 0.95)',
            color: '#FDFBF4',
            borderRadius: 14,
            padding: '10px 18px',
            fontSize: '0.94rem',
            fontWeight: 700,
            maxWidth: '90vw',
            textAlign: 'center',
            boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
          }}
        >
          {camError}
        </div>
      )}

      {/* Brief whisper toast ONLY if a plucked stamp is locked / already opened / own stamp */}
      {pluckNotice && (
        <div
          style={{
            position: 'fixed',
            top: 22,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 75,
            background: 'rgba(253, 251, 244, 0.94)',
            border: '2px dashed rgba(143, 93, 60, 0.45)',
            borderRadius: 999,
            padding: '6px 18px',
            color: '#C8443C',
            fontSize: '0.98rem',
            fontWeight: 800,
            pointerEvents: 'none',
          }}
        >
          {pluckNotice}
        </div>
      )}
    </div>
  );
}
