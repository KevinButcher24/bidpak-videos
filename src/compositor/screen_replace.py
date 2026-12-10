"""Put a screen recording onto the green screen of a device in a clip.

Each frame: find the green area, fit its four corners (smoothed over time so it
doesn't jitter), warp the recording onto them, and blend through the green
mask so fingers over the screen stay on top. Green spill on the edges is removed.

Usage: python screen_replace.py <clip.mp4> <screen.webm> <out.mp4> [--start SECONDS]
"""
import argparse, subprocess
import cv2
import numpy as np


def green_mask(frame):
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    m = cv2.inRange(hsv, (35, 90, 80), (85, 255, 255))
    return cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))


def order(pts):
    pts = np.array(pts, dtype=np.float32).reshape(4, 2)
    s, d = pts.sum(1), np.diff(pts, axis=1).ravel()
    return np.array([pts[s.argmin()], pts[d.argmin()], pts[s.argmax()], pts[d.argmax()]], np.float32)  # tl tr br bl


def quad(mask):
    cs, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cs:
        return None
    c = max(cs, key=cv2.contourArea)
    if cv2.contourArea(c) < 2000:
        return None
    hull = cv2.convexHull(c)  # fingers cut into the screen; the hull bridges them
    for eps in (0.01, 0.02, 0.03, 0.05):
        a = cv2.approxPolyDP(hull, eps * cv2.arcLength(hull, True), True)
        if len(a) == 4:
            return order(a)
    return order(cv2.boxPoints(cv2.minAreaRect(hull)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("clip"); ap.add_argument("screen"); ap.add_argument("out")
    ap.add_argument("--start", type=float, default=0.0, help="seconds into the screen recording to begin")
    a = ap.parse_args()

    cap, scr = cv2.VideoCapture(a.clip), cv2.VideoCapture(a.screen)
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    sfps = scr.get(cv2.CAP_PROP_FPS) or 25
    scr.set(cv2.CAP_PROP_POS_MSEC, a.start * 1000)
    ff = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
                           "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "17",
                           "-pix_fmt", "yuv420p", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE)
    q_s, sframe, n, missed = None, None, 0, 0
    while True:
        ok, f = cap.read()
        if not ok:
            break
        # advance the screen recording at its own frame rate; hold its last frame when it ends
        while sframe is None or scr.get(cv2.CAP_PROP_POS_MSEC) / 1000 < a.start + n / fps:
            ok2, s2 = scr.read()
            if not ok2:
                break
            sframe = s2
        m = green_mask(f)
        q = quad(m)
        if q is None:
            missed += 1
        else:
            q_s = q if q_s is None else 0.6 * q_s + 0.4 * q
        if q_s is not None and sframe is not None:
            sh, sw = sframe.shape[:2]
            c = q_s.mean(0)
            dst = (c + (q_s - c) * 1.03).astype(np.float32)  # grow a touch so no green edge shows
            M = cv2.getPerspectiveTransform(np.float32([[0, 0], [sw, 0], [sw, sh], [0, sh]]), dst)
            warped = cv2.warpPerspective(sframe, M, (w, h), flags=cv2.INTER_AREA)
            region = np.zeros((h, w), np.uint8)
            cv2.fillConvexPoly(region, dst.astype(np.int32), 255)
            alpha = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)) & region, (5, 5), 0).astype(np.float32)[..., None] / 255
            f = (warped * alpha + f * (1 - alpha)).astype(np.uint8)
            # remove green spill around the screen edge and on thumbs
            near = cv2.dilate(region, np.ones((25, 25), np.uint8)) > 0
            b_, g_, r_ = f[..., 0].astype(np.int16), f[..., 1].astype(np.int16), f[..., 2].astype(np.int16)
            g_fix = np.minimum(g_, np.maximum(r_, b_) + 8)
            f[..., 1] = np.where(near, g_fix, g_).astype(np.uint8)
        ff.stdin.write(f.tobytes())
        n += 1
    ff.stdin.close(); ff.wait()
    print(f"{a.out}: {n} frames, screen not found in {missed}")


if __name__ == "__main__":
    main()
