"""Render a slide image offline with a local diffusion model (no API key, no network).

Uses the downloaded model in ``presenton/models`` (DreamShaper 8 / SD 1.5, or
SDXL) through diffusers. Falls back to a decorative abstract image on any error.
"""

from __future__ import annotations

import hashlib
import math
import os
import random
import threading
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

MAX_DIMENSION = 1600
MIN_DIMENSION = 256

_DEFAULT_MODEL_DIR = Path(__file__).resolve().parents[3] / "models" / "dreamshaper-8"
_PIPELINE = None
_IMG2IMG_PIPELINE = None
_PIPELINE_LOCK = threading.Lock()
# Run one diffusion call at a time to keep GPU memory stable when several
# slides ask for images at the same time.
_GENERATION_LOCK = threading.Lock()
_PIPELINE_TRIED = False
_PIPELINE_ERROR = ""


def _get_local_pipeline():
    """Load the local diffusion model once. No network access is used."""
    global _PIPELINE, _PIPELINE_TRIED, _PIPELINE_ERROR
    if _PIPELINE is not None:
        return _PIPELINE
    # Hold the lock for the whole load: other threads that ask for an image at
    # the same time wait here for the model instead of falling back to the
    # abstract renderer.
    with _PIPELINE_LOCK:
        if _PIPELINE is not None or _PIPELINE_TRIED:
            return _PIPELINE
        _PIPELINE_TRIED = True
        model_dir = os.getenv("LOCAL_IMAGE_MODEL_DIR") or str(_DEFAULT_MODEL_DIR)
        index_path = Path(model_dir) / "model_index.json"
        if not index_path.is_file() and _DEFAULT_MODEL_DIR != Path(model_dir):
            model_dir = str(_DEFAULT_MODEL_DIR)
            index_path = Path(model_dir) / "model_index.json"
        if not index_path.is_file():
            _PIPELINE_ERROR = f"Local image model not found at {model_dir}"
            return None
        try:
            os.environ.setdefault("HF_HUB_OFFLINE", "1")
            import json

            import torch
            import diffusers

            with open(index_path, "r", encoding="utf-8") as handle:
                class_name = json.load(handle).get("_class_name", "")
            pipeline_cls = getattr(diffusers, class_name, None)
            if pipeline_cls is None:
                pipeline_cls = diffusers.StableDiffusionPipeline
            use_fp16 = torch.cuda.is_available()
            kwargs = {
                "torch_dtype": torch.float16 if use_fp16 else torch.float32,
                "local_files_only": True,
            }
            # The downloaded model only ships fp16 weight files, so ask for the
            # fp16 variant even on CPU (weights are converted to float32 there).
            has_fp16_weights = any(Path(model_dir).glob("*/**/*.fp16.safetensors")) or any(
                Path(model_dir).glob("*/*.fp16.safetensors")
            )
            if has_fp16_weights:
                kwargs["variant"] = "fp16"
            if pipeline_cls is diffusers.StableDiffusionPipeline:
                kwargs["safety_checker"] = None
                kwargs["requires_safety_checker"] = False
            try:
                pipeline = pipeline_cls.from_pretrained(model_dir, **kwargs)
            except Exception:
                if "variant" in kwargs:
                    kwargs.pop("variant")
                    pipeline = pipeline_cls.from_pretrained(model_dir, **kwargs)
                else:
                    raise
            if use_fp16:
                pipeline.to("cuda")
                try:
                    pipeline.enable_vae_tiling()
                except Exception:
                    pass
            if hasattr(pipeline, "set_progress_bar_config"):
                pipeline.set_progress_bar_config(disable=True)
            _PIPELINE = pipeline
        except Exception as exc:  # fall back to the abstract renderer
            _PIPELINE_ERROR = f"{type(exc).__name__}: {exc}"
            print(f"[local_image_generator] pipeline load failed: {_PIPELINE_ERROR}", flush=True)
            _PIPELINE = None
        return _PIPELINE


def get_local_pipeline_error() -> str:
    """Return the last model load error (for diagnostics)."""
    return _PIPELINE_ERROR


def warm_local_image_pipeline() -> bool:
    """Load the local diffusion pipeline in the background without generating.

    Returns True when the pipeline is ready, or False when loading failed (the
    renderer then falls back to the abstract image generator).
    """
    return _get_local_pipeline() is not None


def _resolve_seed(prompt: str, seed: int | None, mod: int) -> int:
    """Return a stable non-negative seed.

    An explicit seed wins so the same prompt can be rendered into different
    images for different slides; otherwise fall back to the prompt hash.
    """
    if seed is not None:
        return int(seed) % mod
    return int(hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:8], 16) % mod


def render_local_sdxl_image(
    prompt: str,
    width: int,
    height: int,
    destination: str,
    seed: int | None = None,
) -> str | None:
    """Render a real AI image with the downloaded local diffusion model."""
    pipeline = _get_local_pipeline()
    if pipeline is None:
        return None
    try:
        import torch

        if torch.cuda.is_available():
            gen_width = max(512, min(1280, round(width / 8) * 8))
            gen_height = max(512, min(1280, round(height / 8) * 8))
        else:
            gen_width = max(384, min(768, round(width / 64) * 64))
            gen_height = max(384, min(768, round(height / 64) * 64))
        resolved_seed = _resolve_seed(prompt, seed, 2**31 - 1)
        generator = torch.Generator(
            device="cuda" if torch.cuda.is_available() else "cpu"
        ).manual_seed(resolved_seed)
        styled_prompt = (
            f"{prompt}, professional editorial photograph, single cohesive scene, "
            "clean modern composition, rich natural colors, sharp details, "
            "cinematic lighting, high dynamic range, no text, no watermark"
        )
        negative_prompt = (
            "split screen, collage, diptych, triptych, multiple panels, seam, "
            "border, frame, low quality, blurry, distorted, deformed, extra limbs, "
            "text, letters, watermark, logo, ugly, worst quality"
        )
        with _GENERATION_LOCK:
            image = pipeline(
                prompt=styled_prompt,
                negative_prompt=negative_prompt,
                width=gen_width,
                height=gen_height,
                num_inference_steps=25,
                guidance_scale=7.0,
                generator=generator,
            ).images[0]
        image.convert("RGB").save(destination, "JPEG", quality=92, optimize=True)
        return destination
    except Exception as exc:
        print(
            f"[local_image_generator] image render failed: {type(exc).__name__}: {exc}",
            flush=True,
        )
        return None


def _get_local_img2img_pipeline():
    """Build an image-to-image pipeline that shares the loaded txt2img weights."""
    global _IMG2IMG_PIPELINE
    base = _get_local_pipeline()
    if base is None:
        return None
    if _IMG2IMG_PIPELINE is not None:
        return _IMG2IMG_PIPELINE
    with _PIPELINE_LOCK:
        if _IMG2IMG_PIPELINE is not None:
            return _IMG2IMG_PIPELINE
        try:
            from diffusers import AutoPipelineForImage2Image

            pipeline = AutoPipelineForImage2Image.from_pipe(base)
            if hasattr(pipeline, "set_progress_bar_config"):
                pipeline.set_progress_bar_config(disable=True)
            _IMG2IMG_PIPELINE = pipeline
        except Exception as exc:
            print(
                f"[local_image_generator] img2img pipeline init failed: "
                f"{type(exc).__name__}: {exc}",
                flush=True,
            )
            _IMG2IMG_PIPELINE = None
    return _IMG2IMG_PIPELINE


def _fit_cover(image: Image.Image, target_width: int, target_height: int) -> Image.Image:
    source_width, source_height = image.size
    if source_width <= 0 or source_height <= 0:
        return image.resize((target_width, target_height), Image.LANCZOS)
    scale = max(target_width / source_width, target_height / source_height)
    resized_width = max(target_width, round(source_width * scale))
    resized_height = max(target_height, round(source_height * scale))
    resized = image.resize((resized_width, resized_height), Image.LANCZOS)
    left = (resized_width - target_width) // 2
    top = (resized_height - target_height) // 2
    return resized.crop((left, top, left + target_width, top + target_height))


def render_local_img2img_image(
    prompt: str,
    width: int,
    height: int,
    destination: str,
    source_image_path: str,
    strength: float = 0.55,
    seed: int | None = None,
) -> str | None:
    """Edit an existing image with the local diffusion model (image-to-image).

    The source image keeps its composition and subject while the prompt changes
    details such as colors, lighting, background or style. Returns None when
    the local img2img pipeline is unavailable so callers can fall back.
    """
    pipeline = _get_local_img2img_pipeline()
    if pipeline is None:
        return None
    try:
        import torch

        with Image.open(source_image_path) as opened:
            source = opened.convert("RGB")
        if torch.cuda.is_available():
            gen_width = max(512, min(1152, round(width / 8) * 8))
            gen_height = max(512, min(1152, round(height / 8) * 8))
        else:
            gen_width = max(384, min(768, round(width / 8) * 8))
            gen_height = max(384, min(768, round(height / 8) * 8))
        source = _fit_cover(source, gen_width, gen_height)
        resolved_strength = max(0.2, min(0.85, float(strength)))
        resolved_seed = _resolve_seed(prompt, seed, 2**31 - 1)
        generator = torch.Generator(
            device="cuda" if torch.cuda.is_available() else "cpu"
        ).manual_seed(resolved_seed)
        styled_prompt = (
            f"{prompt}, keep the main subject and overall composition consistent "
            "with the reference image, professional editorial photograph, clean "
            "modern look, rich natural colors, sharp details, no text, no watermark"
        )
        negative_prompt = (
            "split screen, collage, diptych, multiple panels, seam, border, frame, "
            "low quality, blurry, distorted, deformed, extra limbs, text, letters, "
            "watermark, logo, ugly, worst quality"
        )
        with _GENERATION_LOCK:
            image = pipeline(
                prompt=styled_prompt,
                negative_prompt=negative_prompt,
                image=source,
                strength=resolved_strength,
                guidance_scale=7.0,
                num_inference_steps=30,
                generator=generator,
            ).images[0]
            # Run under the generation lock because from_pipe shares weights
            # and CUDA state with the txt2img pipeline.
        image.convert("RGB").save(destination, "JPEG", quality=92, optimize=True)
        return destination
    except Exception as exc:
        print(
            f"[local_image_generator] image edit failed: {type(exc).__name__}: {exc}",
            flush=True,
        )
        return None


def _clamp_dimension(value: float) -> int:
    return max(MIN_DIMENSION, min(MAX_DIMENSION, int(round(value))))


def _hsv_to_rgb(hue: float, saturation: float, value: float) -> tuple[int, int, int]:
    hue = hue % 360.0
    chroma = value * saturation
    x = chroma * (1 - abs((hue / 60.0) % 2 - 1))
    match = value - chroma
    if hue < 60:
        red, green, blue = chroma, x, 0.0
    elif hue < 120:
        red, green, blue = x, chroma, 0.0
    elif hue < 180:
        red, green, blue = 0.0, chroma, x
    elif hue < 240:
        red, green, blue = 0.0, x, chroma
    elif hue < 300:
        red, green, blue = x, 0.0, chroma
    else:
        red, green, blue = chroma, 0.0, x
    return (
        int((red + match) * 255),
        int((green + match) * 255),
        int((blue + match) * 255),
    )


def _palette(seed: int) -> tuple[tuple[int, int, int], tuple[int, int, int], list[tuple[int, int, int]]]:
    base_hue = seed % 360
    dark = _hsv_to_rgb(base_hue, 0.55, 0.32)
    light = _hsv_to_rgb(base_hue + 28, 0.32, 0.88)
    accents = [
        _hsv_to_rgb(base_hue + offset, 0.55, 0.80)
        for offset in (150, 195, 95, 320)
    ]
    return dark, light, accents


def _gradient(width: int, height: int, start, end, angle: float) -> Image.Image:
    """Build a smooth linear gradient cheaply at low resolution, then scale it."""
    buffer_width = 64
    buffer_height = max(1, round(buffer_width * height / max(1, width)))
    buffer = Image.new("RGB", (buffer_width, buffer_height))
    pixels = buffer.load()
    radians = math.radians(angle)
    direction_x, direction_y = math.cos(radians), math.sin(radians)
    span = abs(buffer_width * direction_x) + abs(buffer_height * direction_y)
    span = max(1.0, span)
    for y in range(buffer_height):
        for x in range(buffer_width):
            ratio = min(
                1.0, max(0.0, (x * direction_x + y * direction_y) / span)
            )
            pixels[x, y] = (
                round(start[0] + (end[0] - start[0]) * ratio),
                round(start[1] + (end[1] - start[1]) * ratio),
                round(start[2] + (end[2] - start[2]) * ratio),
            )
    return buffer.resize((width, height), Image.BILINEAR)


def _render_abstract_image(
    prompt: str,
    width: int,
    height: int,
    destination: str,
    seed: int | None = None,
) -> str:
    """Draw an abstract image for the prompt and save it as a JPEG."""
    image_width = _clamp_dimension(width)
    image_height = _clamp_dimension(height)
    digest = hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:12]
    base_seed = int(digest, 16)
    if seed is not None:
        base_seed = (base_seed ^ (int(seed) * 2654435761)) & 0xFFFFFFFFFFFF
    rng = random.Random(base_seed)
    dark, light, accents = _palette(base_seed)

    canvas = _gradient(
        image_width,
        image_height,
        dark,
        light,
        angle=20 + rng.random() * 40,
    ).convert("RGBA")

    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    longest = max(image_width, image_height)
    for index, color in enumerate(accents):
        radius = longest * rng.uniform(0.22, 0.46)
        center_x = rng.uniform(0.05, 0.95) * image_width
        center_y = rng.uniform(0.05, 0.95) * image_height
        alpha = 120 - index * 18
        draw.ellipse(
            [
                center_x - radius,
                center_y - radius,
                center_x + radius,
                center_y + radius,
            ],
            fill=(color[0], color[1], color[2], alpha),
        )
    overlay = overlay.filter(ImageFilter.GaussianBlur(longest * 0.07))
    canvas = Image.alpha_composite(canvas, overlay)

    ribbons = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ribbon_draw = ImageDraw.Draw(ribbons)
    for _ in range(3):
        amplitude = image_height * rng.uniform(0.08, 0.18)
        baseline = image_height * rng.uniform(0.25, 0.8)
        points = []
        steps = 24
        for step in range(steps + 1):
            ratio = step / steps
            x = ratio * image_width
            y = baseline + math.sin(ratio * math.pi * rng.uniform(1.2, 2.4)) * amplitude
            points.append((x, y))
        ribbon_draw.line(
            points,
            fill=(255, 255, 255, 38),
            width=max(2, int(longest * 0.004)),
            joint="curve",
        )
    canvas = Image.alpha_composite(canvas, ribbons)

    canvas.convert("RGB").save(destination, "JPEG", quality=92, optimize=True)
    return destination


def render_local_image(
    prompt: str,
    width: int,
    height: int,
    destination: str,
    seed: int | None = None,
) -> str:
    """Render with the local SDXL model. Fall back to abstract art on any error."""
    ai_result = render_local_sdxl_image(prompt, width, height, destination, seed)
    if ai_result:
        return ai_result
    return _render_abstract_image(prompt, width, height, destination, seed)
