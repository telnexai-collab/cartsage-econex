from __future__ import annotations

import math

import numpy as np
from PIL import Image, ImageFilter, ImageOps


def to_grayscale(img: Image.Image) -> Image.Image:
    return ImageOps.grayscale(img)


def _deskew_angle(img: Image.Image) -> float:
    """
    Estimate skew angle using a simple projection profile heuristic.
    This is intentionally lightweight and fast for hackathon workloads.
    """
    # Convert to binary array
    bw = img.point(lambda x: 0 if x < 128 else 255, "L")
    arr = np.array(bw)
    edges = arr < 128

    best_angle = 0.0
    best_score = -1.0
    for angle in range(-5, 6):
        rotated = Image.fromarray(edges.astype("uint8") * 255).rotate(
            angle, expand=False, resample=Image.BILINEAR
        )
        proj = np.sum(np.array(rotated) < 128, axis=1)
        score = np.var(proj)
        if score > best_score:
            best_score = score
            best_angle = float(angle)
    return best_angle


def deskew(img: Image.Image) -> Image.Image:
    angle = _deskew_angle(img)
    if math.fabs(angle) < 0.1:
        return img
    return img.rotate(angle, expand=True, fillcolor=255)


def adaptive_threshold(img: Image.Image) -> Image.Image:
    """
    Local adaptive threshold using a mean filter.
    """
    blur = img.filter(ImageFilter.BoxBlur(1))
    img_arr = np.array(img, dtype=np.int16)
    blur_arr = np.array(blur, dtype=np.int16)
    diff = img_arr - blur_arr
    thresh = (diff > 0).astype("uint8") * 255
    return Image.fromarray(thresh, mode="L")


def preprocess_image(img: Image.Image) -> Image.Image:
    """
    Full preprocessing chain for receipts:
    - Grayscale
    - Deskew
    - Adaptive threshold to sharpen text
    """
    gray = to_grayscale(img)
    deskewed = deskew(gray)
    thresh = adaptive_threshold(deskewed)
    return thresh


