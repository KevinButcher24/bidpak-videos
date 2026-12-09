"""Find a fixed square crop centred on the presenter's face (first 30 frames, median).
Usage: python src/compositor/detect_face.py <avatar.mp4> <out face.json>
"""
import json, sys
import cv2
import numpy as np

src, out = sys.argv[1], sys.argv[2]
cap = cv2.VideoCapture(src)
W, H = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
boxes = []
for _ in range(30):
    ok, frame = cap.read()
    if not ok:
        break
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    faces = cascade.detectMultiScale(gray, 1.1, 6, minSize=(H // 12, H // 12))
    if len(faces):
        boxes.append(max(faces, key=lambda f: f[2] * f[3]))
if not boxes:
    # Fallback: centre of the non-green area, upper third.
    print("WARNING: no face found; using the centre of the frame", file=sys.stderr)
    fx, fy, fs = W / 2, H * 0.35, H * 0.18
else:
    b = np.median(np.array(boxes), axis=0)
    fx, fy, fs = b[0] + b[2] / 2, b[1] + b[3] / 2, b[2]
size = int(min(H, W, fs * 2.6))
cx, cy = fx, fy + fs * 0.28  # a little below the eyes so the chin/shoulders show
x = int(min(max(cx - size / 2, 0), W - size))
y = int(min(max(cy - size / 2, 0), H - size))
json.dump({"x": x, "y": y, "size": size, "frames_with_face": len(boxes), "face": [float(fx), float(fy), float(fs)]}, open(out, "w"), indent=1)
print(f"face crop {size}px at ({x},{y}) from {len(boxes)} frames")
