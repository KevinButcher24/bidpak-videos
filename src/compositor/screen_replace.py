"""Put a screen recording onto the green screen of a device in a clip.

Two passes over the clip:
1. Track: each frame, find the green screen (all its pieces, so a hand or finger
   crossing it doesn't split it), fit its four corners, and score the fit. Frames
   where the shape suddenly shrinks (a hand covering a corner) are dropped and
   filled in from the good frames around them; then the corners are smoothed.
2. Composite: warp the recording onto the corners and blend it in through the
   green mask, so fingers over the screen stay on top. Any green left right at
   the device's edge is turned into the dark bezel colour, and green spill is removed.

Usage: python screen_replace.py <clip.mp4> <screen.webm> <out.mp4> [--start SECONDS]
"""
import argparse, subprocess
import cv2
import numpy as np

BEZEL = (30, 30, 32)  # BGR, dark device frame


def green_mask(frame, loose=False):
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    lo = (35, 45, 45) if loose else (35, 90, 80)
    m = cv2.inRange(hsv, lo, (85, 255, 255))
    return cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))


def order(pts):
    pts = np.array(pts, dtype=np.float32).reshape(4, 2)
    s, d = pts.sum(1), np.diff(pts, axis=1).ravel()
    return np.array([pts[s.argmin()], pts[d.argmin()], pts[s.argmax()], pts[d.argmax()]], np.float32)  # tl tr br bl


def quad(mask, prev=None):
    """Four corners of the green screen, or None. Joins every green piece near the screen."""
    cs, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cs = [c for c in cs if cv2.contourArea(c) > 150]
    if not cs:
        return None
    big = max(cs, key=cv2.contourArea)
    if cv2.contourArea(big) < 2000:
        return None
    if prev is not None:  # the screen was here last frame
        x, y, w, h = cv2.boundingRect(prev.astype(np.int32))
    else:
        x, y, w, h = cv2.boundingRect(big)
    mx, my = int(w * 0.15), int(h * 0.15)
    box = (x - mx, y - my, x + w + mx, y + h + my)
    keep = []
    for c in cs:  # pieces inside the screen area only (not plants elsewhere in the room)
        bx, by, bw, bh = cv2.boundingRect(c)
        if bx >= box[0] and by >= box[1] and bx + bw <= box[2] and by + bh <= box[3]:
            keep.append(c)
    if not keep:
        keep = [big]
    hull = cv2.convexHull(np.vstack(keep))
    for eps in (0.01, 0.02, 0.03, 0.05):
        a = cv2.approxPolyDP(hull, eps * cv2.arcLength(hull, True), True)
        if len(a) == 4:
            return order(a)
    return order(cv2.boxPoints(cv2.minAreaRect(hull)))


def track(path):
    cap = cv2.VideoCapture(path)
    qs, prev = [], None
    while True:
        ok, f = cap.read()
        if not ok:
            break
        q = quad(green_mask(f), prev)
        qs.append(q)
        if q is not None:
            prev = q
    n = len(qs)
    area = np.array([cv2.contourArea(q) if q is not None else 0 for q in qs], float)
    good = np.zeros(n, bool)
    for i in range(n):  # good = not noticeably smaller than its neighbours (nothing covering a corner)
        lo, hi = max(0, i - 6), min(n, i + 7)
        good[i] = qs[i] is not None and area[i] >= 0.985 * area[lo:hi].max()
    idx = np.nonzero(good)[0]
    if len(idx) == 0:
        raise SystemExit("green screen not found")
    Q = np.zeros((n, 4, 2), np.float32)
    for i in range(n):  # fill bad frames from the good ones around them
        if good[i]:
            Q[i] = qs[i]; continue
        before, after = idx[idx < i], idx[idx > i]
        if len(before) and len(after):
            a, b = before[-1], after[0]; t = (i - a) / (b - a)
            Q[i] = (1 - t) * qs[a] + t * qs[b]
        else:
            Q[i] = qs[before[-1] if len(before) else after[0]]
    S = Q.copy()  # centred smoothing, 5 frames
    for i in range(n):
        S[i] = Q[max(0, i - 2):min(n, i + 3)].mean(0)
    return S, int(n - good.sum())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("clip"); ap.add_argument("screen"); ap.add_argument("out")
    ap.add_argument("--start", type=float, default=0.0, help="seconds into the screen recording to begin")
    a = ap.parse_args()

    quads, refilled = track(a.clip)
    cap, scr = cv2.VideoCapture(a.clip), cv2.VideoCapture(a.screen)
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    scr.set(cv2.CAP_PROP_POS_MSEC, a.start * 1000)
    ff = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
                           "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "17",
                           "-pix_fmt", "yuv420p", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE)
    sframe, n, leftover = None, 0, 0
    while True:
        ok, f = cap.read()
        if not ok or n >= len(quads):
            break
        # advance the screen recording at its own pace; hold its last frame when it ends
        while sframe is None or scr.get(cv2.CAP_PROP_POS_MSEC) / 1000 < a.start + n / fps:
            ok2, s2 = scr.read()
            if not ok2:
                break
            sframe = s2
        q = quads[n]
        sh, sw = sframe.shape[:2]
        c = q.mean(0)
        dst = (c + (q - c) * 1.02).astype(np.float32)  # grow a touch so no green edge shows
        M = cv2.getPerspectiveTransform(np.float32([[0, 0], [sw, 0], [sw, sh], [0, sh]]), dst)
        warped = cv2.warpPerspective(sframe, M, (w, h), flags=cv2.INTER_AREA)
        region = np.zeros((h, w), np.uint8)
        cv2.fillConvexPoly(region, dst.astype(np.int32), 255)
        m = green_mask(f, loose=True)
        # Close small notches (AI clips leave a saw-tooth green edge); fingers are far wider, so they stay on top.
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
        alpha = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)) & region, (5, 5), 0).astype(np.float32)[..., None] / 255
        f = (warped * alpha + f * (1 - alpha)).astype(np.uint8)
        # safety net: green left just outside the screen (on the bezel) becomes bezel colour
        edge = cv2.dilate(region, np.ones((81, 81), np.uint8))
        rest = green_mask(f, loose=True) & edge & np.where(alpha[..., 0] < 0.9, 255, 0).astype(np.uint8)
        leftover += int(rest.sum() > 0)
        if rest.any():
            soft = cv2.GaussianBlur(cv2.dilate(rest, np.ones((5, 5), np.uint8)), (5, 5), 0).astype(np.float32)[..., None] / 255
            soft *= (1 - alpha)  # never paint bezel over the screen itself (that left a saw-tooth edge)
            f = (np.array(BEZEL, np.float32) * soft + f * (1 - soft)).astype(np.uint8)
        # remove green spill around the screen edge and on fingers
        # (only on pixels from the clip, never on the BidPak screen itself, so its yellows stay yellow)
        near = (edge > 0) & (alpha[..., 0] < 0.9)
        b_, g_, r_ = f[..., 0].astype(np.int16), f[..., 1].astype(np.int16), f[..., 2].astype(np.int16)
        f[..., 1] = np.where(near, np.minimum(g_, np.maximum(r_, b_) + 4), g_).astype(np.uint8)
        ff.stdin.write(f.tobytes())
        n += 1
    ff.stdin.close(); ff.wait()
    print(f"{a.out}: {n} frames, {refilled} filled in from neighbours, {leftover} needed edge clean-up")


if __name__ == "__main__":
    main()
