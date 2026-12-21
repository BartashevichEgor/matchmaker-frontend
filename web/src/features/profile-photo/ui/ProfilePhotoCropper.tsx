import { localizeMessage, tr, useLocale } from '../../../shared/i18n/index';
import { useEffect, useRef, useState } from 'react';

export type CropSelection = { x: number; y: number; size: number };

const VIEW_SIZE = 320;
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_PIXELS = 20_000_000;
const MAX_OUTPUT_BYTES = 512 * 1024;

function validateImageFile(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error(tr('choose_a_jpeg_png_or_webp_image'));
  if (file.size > MAX_SOURCE_BYTES) throw new Error(tr('the_file_must_be_at_most_5_mb'));
}

async function decodeImage(file: File) {
  validateImageFile(file);
  if (!('createImageBitmap' in window)) throw new Error(tr('your_browser_does_not_support_photo_editing'));
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  if (bitmap.width * bitmap.height > MAX_PIXELS) {
    bitmap.close();
    throw new Error(tr('the_image_is_too_large_choose_a_photo_up_to_20_megapixels'));
  }
  return bitmap;
}

function boundedOffset(value: number, imageSize: number, scale: number) {
  if (!Number.isFinite(value)) return 0;
  const edge = (imageSize * scale - VIEW_SIZE) / 2;
  return Math.max(-edge, Math.min(edge, value));
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error(tr('could_not_process_the_photo_try_another_image'))), 'image/jpeg', quality));
}

export async function cropProfilePhoto(file: File, selection: CropSelection, sourceBitmap?: ImageBitmap) {
  validateImageFile(file);
  const bitmap = sourceBitmap ?? await decodeImage(file);
  if (bitmap.width * bitmap.height > MAX_PIXELS) {
    if (!sourceBitmap) bitmap.close();
    throw new Error(tr('the_image_is_too_large_choose_a_photo_up_to_20_megapixels'));
  }
  try {
    const cropSize = Math.max(1, Math.min(selection.size, bitmap.width, bitmap.height));
    const x = Math.max(0, Math.min(bitmap.width - cropSize, selection.x));
    const y = Math.max(0, Math.min(bitmap.height - cropSize, selection.y));
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error(tr('your_browser_does_not_support_photo_editing'));

    for (let outputSize = 512; ; outputSize = Math.max(128, Math.floor(outputSize * 0.9))) {
      canvas.width = outputSize;
      canvas.height = outputSize;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, outputSize, outputSize);
      context.drawImage(bitmap, x, y, cropSize, cropSize, 0, 0, outputSize, outputSize);
      for (const quality of [0.85, 0.8, 0.75, 0.7]) {
        const blob = await canvasBlob(canvas, quality);
        if (blob.size <= MAX_OUTPUT_BYTES) return new File([blob], 'profile-photo.jpg', { type: 'image/jpeg', lastModified: Date.now() });
      }
      if (outputSize === 128) break;
    }
    throw new Error(tr('could_not_compress_the_photo_to_512_kb_choose_another_image'));
  } finally {
    if (!sourceBitmap) bitmap.close();
  }
}

type Props = { file: File; name: string; onCancel(): void; onConfirm(file: File): Promise<boolean> };

export function ProfilePhotoCropper({ file, name, onCancel, onConfirm }: Props) {
  useLocale();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bitmapRef = useRef<ImageBitmap>();
  const dragRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number }>();
  const [imageSize, setImageSize] = useState<{ width: number; height: number }>();
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else { dialog.setAttribute('open', ''); dialog.focus(); }
    return () => { if (dialog.open) dialog.close?.(); };
  }, []);

  useEffect(() => {
    let active = true;
    void decodeImage(file).then((bitmap) => {
      if (!active) { bitmap.close(); return; }
      bitmapRef.current = bitmap;
      setImageSize({ width: bitmap.width, height: bitmap.height });
    }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : tr('could_not_open_the_photo')));
    return () => { active = false; bitmapRef.current?.close(); bitmapRef.current = undefined; };
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const bitmap = bitmapRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !bitmap || !imageSize) return;
    const scale = Math.max(VIEW_SIZE / imageSize.width, VIEW_SIZE / imageSize.height) * zoom;
    const x = boundedOffset(offset.x, imageSize.width, scale);
    const y = boundedOffset(offset.y, imageSize.height, scale);
    canvas.width = VIEW_SIZE;
    canvas.height = VIEW_SIZE;
    context.clearRect(0, 0, VIEW_SIZE, VIEW_SIZE);
    context.drawImage(bitmap, (VIEW_SIZE - imageSize.width * scale) / 2 + x, (VIEW_SIZE - imageSize.height * scale) / 2 + y, imageSize.width * scale, imageSize.height * scale);
  }, [imageSize, offset, zoom]);

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || !imageSize || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
    const scale = Math.max(VIEW_SIZE / imageSize.width, VIEW_SIZE / imageSize.height) * zoom;
    setOffset({
      x: boundedOffset(drag.offsetX + event.clientX - drag.x, imageSize.width, scale),
      y: boundedOffset(drag.offsetY + event.clientY - drag.y, imageSize.height, scale),
    });
  };

  const confirm = async () => {
    if (!imageSize) return;
    setBusy(true); setError('');
    const scale = Math.max(VIEW_SIZE / imageSize.width, VIEW_SIZE / imageSize.height) * zoom;
    const x = Math.max(0, Math.min(imageSize.width - VIEW_SIZE / scale, (imageSize.width * scale - VIEW_SIZE) / 2 - offset.x) / scale);
    const y = Math.max(0, Math.min(imageSize.height - VIEW_SIZE / scale, (imageSize.height * scale - VIEW_SIZE) / 2 - offset.y) / scale);
    try {
      const result = await cropProfilePhoto(file, { x, y, size: VIEW_SIZE / scale }, bitmapRef.current);
      const saved = await onConfirm(result);
      if (saved === false) setBusy(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tr('could_not_save_the_photo'));
      setBusy(false);
    }
  };

  return (
    <dialog ref={dialogRef} className="profile-photo-cropper" aria-labelledby="profile-photo-crop-title" onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
      <h2 id="profile-photo-crop-title">{tr('adjust_your_profile_photo')}</h2>
      <p>{tr('drag_the_photo_to_select_an_area_it_will_be_cropped_into_a_circle')}</p>
      <canvas ref={canvasRef} width={VIEW_SIZE} height={VIEW_SIZE} className="profile-photo-cropper__canvas" aria-label={tr('profile_photo_preview', { v0: name })} onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { x: event.clientX, y: event.clientY, offsetX: offset.x, offsetY: offset.y }; }} onPointerMove={move} onPointerUp={() => { dragRef.current = undefined; }} onPointerCancel={() => { dragRef.current = undefined; }} />
      {imageSize ? <label className="profile-photo-cropper__zoom">{tr('zoom')} <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(event) => { setZoom(Number(event.target.value)); setOffset({ x: 0, y: 0 }); }} /></label> : null}
      {error ? <p role="alert">{localizeMessage(error)}</p> : null}
      <div className="profile-photo-cropper__actions">
        <button className="button button-secondary" type="button" onClick={onCancel} disabled={busy}>{tr('cancel')}</button>
        <button className="button button-primary" type="button" onClick={() => void confirm()} disabled={!imageSize || busy}>{busy ? tr('saving') : tr('apply_photo')}</button>
      </div>
    </dialog>
  );
}
