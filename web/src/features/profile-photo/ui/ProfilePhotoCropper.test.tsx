import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { cropProfilePhoto, ProfilePhotoCropper } from './ProfilePhotoCropper';

const drawImage = vi.fn();
const fillRect = vi.fn();
const close = vi.fn();
let fillStyle = '';

function mockImage(width: number, height: number) {
  drawImage.mockClear();
  fillRect.mockClear();
  close.mockClear();
  fillStyle = '';
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width, height, close }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({ clearRect: vi.fn(), drawImage, fillRect, get fillStyle() { return fillStyle; }, set fillStyle(value: string) { fillStyle = value; } } as unknown as CanvasRenderingContext2D));
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(new Blob([new Uint8Array(100)], { type: 'image/jpeg' })));
}

afterEach(() => vi.restoreAllMocks());

describe('profile photo crop', () => {
  it.each([[1600, 900], [900, 1600]])('exports a square JPEG from %ix%i image pixels', async (width, height) => {
    mockImage(width, height);
    const result = await cropProfilePhoto(new File(['image'], 'photo.png', { type: 'image/png' }), { x: 0, y: 0, size: Math.min(width, height) });

    expect(result.type).toBe('image/jpeg');
    expect(createImageBitmap).toHaveBeenCalledWith(expect.any(File), { imageOrientation: 'from-image' });
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, Math.min(width, height), Math.min(width, height), 0, 0, 512, 512);
    expect(result.size).toBeLessThanOrEqual(512 * 1024);
    expect(close).toHaveBeenCalledOnce();
  });

  it('fills transparent image areas with white before JPEG export', async () => {
    mockImage(400, 400);
    const result = await cropProfilePhoto(new File(['image'], 'photo.png', { type: 'image/png' }), { x: 0, y: 0, size: 400 });

    expect(fillStyle).toBe('#fff');
    expect(fillRect).toHaveBeenCalledWith(0, 0, 512, 512);
    expect(fillRect.mock.invocationCallOrder[0]).toBeLessThan(drawImage.mock.invocationCallOrder[0]);
    expect(result.type).toBe('image/jpeg');
  });

  it('keeps pan within the image and allows zoom before confirmation', async () => {
    const user = userEvent.setup();
    mockImage(1200, 800);
    const onConfirm = vi.fn().mockResolvedValue(true);
    render(<ProfilePhotoCropper file={new File(['image'], 'photo.jpg', { type: 'image/jpeg' })} name="Алина" onCancel={vi.fn()} onConfirm={onConfirm} />);
    const canvas = await screen.findByLabelText('Предпросмотр фото профиля: Алина');
    expect(canvas).toHaveAttribute('width', '320');
    expect(canvas).toHaveAttribute('height', '320');
    Object.defineProperty(canvas, 'setPointerCapture', { value: vi.fn() });
    const pointerEvent = (type: string, x: number, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      fireEvent(canvas, event);
    };
    pointerEvent('pointerdown', 0, 0);
    pointerEvent('pointermove', 900, 0);
    pointerEvent('pointerup', 900, 0);
    await user.click(screen.getByRole('button', { name: 'Применить фото' }));

    expect(onConfirm).toHaveBeenCalledOnce();
    const cropCall = drawImage.mock.calls.find((args) => args.length === 9);
    expect(cropCall?.[1]).toBeGreaterThanOrEqual(0);
    expect(Number(cropCall?.[1]) + Number(cropCall?.[3])).toBeLessThanOrEqual(1200);
    expect(cropCall?.[2]).toBeGreaterThanOrEqual(0);
    expect(Number(cropCall?.[2]) + Number(cropCall?.[3])).toBeLessThanOrEqual(800);
  });

  it('cancel does not confirm or upload a photo', async () => {
    const user = userEvent.setup();
    mockImage(600, 400);
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ProfilePhotoCropper file={new File(['image'], 'photo.jpg', { type: 'image/jpeg' })} name="Алина" onCancel={onCancel} onConfirm={onConfirm} />);
    await user.click(await screen.findByRole('button', { name: 'Отмена' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cancels the modal with Escape', async () => {
    mockImage(600, 400);
    const onCancel = vi.fn();
    render(<ProfilePhotoCropper file={new File(['image'], 'photo.jpg', { type: 'image/jpeg' })} name="Алина" onCancel={onCancel} onConfirm={vi.fn()} />);
    const dialog = await screen.findByRole('dialog', { name: 'Настройте фото профиля' });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('keeps the crop open and reports an upload failure', async () => {
    const user = userEvent.setup();
    mockImage(600, 400);
    render(<ProfilePhotoCropper file={new File(['image'], 'photo.jpg', { type: 'image/jpeg' })} name="Алина" onCancel={vi.fn()} onConfirm={vi.fn().mockRejectedValue(new Error('Сервер временно недоступен'))} />);
    await user.click(await screen.findByRole('button', { name: 'Применить фото' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер временно недоступен');
    expect(screen.getByRole('dialog', { name: 'Настройте фото профиля' })).toBeInTheDocument();
  });

  it('rejects files beyond the source and decoded pixel limits', async () => {
    mockImage(5000, 5000);
    const largeBitmap = render(<ProfilePhotoCropper file={new File(['image'], 'photo.jpg', { type: 'image/jpeg' })} name="Алина" onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('20 мегапикселей');
    largeBitmap.unmount();
    render(<ProfilePhotoCropper file={new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'photo.jpg', { type: 'image/jpeg' })} name="Алина" onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('не больше 5 МБ');
  });

  it('tries smaller square output when the first JPEG is above the upload limit', async () => {
    mockImage(1200, 800);
    const sizes: number[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, callback: BlobCallback) {
      sizes.push(this.width);
      callback(new Blob([new Uint8Array(this.width === 512 ? 512 * 1024 + 1 : 100)], { type: 'image/jpeg' }));
    });
    const result = await cropProfilePhoto(new File(['image'], 'photo.jpg', { type: 'image/jpeg' }), { x: 0, y: 0, size: 800 });

    expect(sizes.slice(0, 5)).toEqual([512, 512, 512, 512, 460]);
    expect(result.size).toBeLessThanOrEqual(512 * 1024);
  });

  it('rejects active or unsupported image formats before decoding', async () => {
    mockImage(400, 400);
    await expect(cropProfilePhoto(new File(['<svg/>'], 'photo.svg', { type: 'image/svg+xml' }), { x: 0, y: 0, size: 400 })).rejects.toThrow('JPEG, PNG или WebP');
    expect(createImageBitmap).not.toHaveBeenCalled();
  });
});
