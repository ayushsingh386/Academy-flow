import React, { useState, useCallback } from 'react';
import Cropper from 'react-easy-crop';
import { X, Check, RotateCw } from 'lucide-react';

interface ImageCropperProps {
  image: string;
  onCropComplete: (croppedImage: Blob) => void;
  onCancel: () => void;
  aspectRatio?: number;
  circular?: boolean;
  targetWidth?: number;
  targetHeight?: number;
}

const ImageCropper: React.FC<ImageCropperProps> = ({ 
  image, 
  onCropComplete, 
  onCancel, 
  aspectRatio = 1,
  circular = false,
  targetWidth,
  targetHeight
}) => {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);

  const onCropChange = (crop: { x: number; y: number }) => {
    setCrop(crop);
  };

  const onZoomChange = (zoom: number) => {
    setZoom(zoom);
  };

  const onCropCompleteInternal = useCallback((_croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const createCroppedImage = async () => {
    try {
      const croppedImage = await getCroppedImg(image, croppedAreaPixels, targetWidth, targetHeight);
      onCropComplete(croppedImage);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-lg">
      <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-black uppercase tracking-tight italic text-slate-900">Crop Image</h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {targetWidth && targetHeight ? `Fixed Output: ${targetWidth}x${targetHeight}px` : 'Adjust the selection area'}
            </p>
          </div>
          <button onClick={onCancel} className="p-2 text-gray-400 hover:text-slate-900 transition-colors">
            <X size={24} />
          </button>
        </div>

        <div className="relative flex-1 bg-slate-100 min-h-[400px]">
          <Cropper
            image={image}
            crop={crop}
            zoom={zoom}
            aspect={aspectRatio}
            cropShape={circular ? 'round' : 'rect'}
            showGrid={true}
            onCropChange={onCropChange}
            onCropComplete={onCropCompleteInternal}
            onZoomChange={onZoomChange}
          />
        </div>

        <div className="px-8 py-6 space-y-6 bg-gray-50/50">
          <div className="flex items-center gap-6">
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-black text-gray-400 uppercase tracking-widest">
                <span>Zoom Level</span>
                <span className="text-secondary">{Math.round(zoom * 100)}%</span>
              </div>
              <input
                type="range"
                value={zoom}
                min={1}
                max={3}
                step={0.1}
                aria-labelledby="Zoom"
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary"
              />
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => setZoom(1)}
                className="p-3 bg-white border border-gray-200 rounded-xl text-gray-400 hover:text-secondary hover:border-secondary transition-all shadow-sm"
                title="Reset Zoom"
              >
                <RotateCw size={18} />
              </button>
            </div>
          </div>

          <div className="flex gap-4">
            <button 
              onClick={onCancel}
              className="flex-1 py-4 bg-white border border-gray-200 text-slate-900 font-black text-[11px] uppercase tracking-widest rounded-2xl hover:bg-gray-100 transition-all shadow-sm"
            >
              Discard
            </button>
            <button 
              onClick={createCroppedImage}
              className="flex-[2] py-4 bg-primary text-white font-black text-[11px] uppercase tracking-[0.2em] rounded-2xl hover:bg-primary/90 transition-all shadow-xl shadow-primary/20 flex items-center justify-center gap-3 active:scale-95"
            >
              <Check size={18} /> Save & Upload Logo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Helper function to process the crop with optional resizing
async function getCroppedImg(imageSrc: string, pixelCrop: any, tW?: number, tH?: number): Promise<Blob> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('No 2d context');
  }

  // Use target dimensions if provided, else use crop dimensions
  canvas.width = tW || pixelCrop.width;
  canvas.height = tH || pixelCrop.height;

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    canvas.width,
    canvas.height
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Canvas is empty'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

function createImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', (error) => reject(error));
    image.setAttribute('crossOrigin', 'anonymous');
    image.src = url;
  });
}

export default ImageCropper;
