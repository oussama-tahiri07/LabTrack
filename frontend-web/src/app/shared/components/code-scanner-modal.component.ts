import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  AfterViewInit,
  Output,
  ViewChild,
  ElementRef,
  NgZone,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  GlobalHistogramBinarizer,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from '@zxing/library';

@Component({
  selector: 'app-code-scanner-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="modal-backdrop">
      <div class="modal-card scanner-modal-card">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">Scanner Code-barres / QR Code</h2>
            <p class="text-xs text-muted">
              Détection HD par caméra (EAN-13, Code 128, QR, DataMatrix) ou douchette USB
            </p>
          </div>
          <button class="close-btn" (click)="close()">&times;</button>
        </div>

        <div class="scanner-body">
          <!-- Video Stream Viewport -->
          <div class="camera-container">
            <video
              #videoEl
              class="scanner-video"
              playsinline
              muted
              autoplay
            ></video>

            <!-- Purely visual targeting guide -->
            @if (!loadingCamera && !cameraError) {
              <div class="scan-reticle-overlay">
                <div class="scan-reticle-box">
                  <span class="corner tl"></span>
                  <span class="corner tr"></span>
                  <span class="corner bl"></span>
                  <span class="corner br"></span>
                  <div class="scan-laser"></div>
                </div>
                <span class="scan-hint">
                  Alignez le code (10–20 cm)
                  @if (resolutionLabel) {
                    · {{ resolutionLabel }}
                  }
                </span>
              </div>
            }

            @if (loadingCamera) {
              <div class="camera-loading">
                <div class="spinner"></div>
                <span>Activation de la caméra...</span>
              </div>
            }
          </div>

          <!-- Camera Quick Controls (Torch + Photo Fallback) -->
          <div class="camera-controls mt-2">
            @if (torchSupported) {
              <button
                type="button"
                class="btn btn-sm"
                [class.btn-primary]="torchEnabled"
                [class.btn-secondary]="!torchEnabled"
                (click)="toggleTorch()"
              >
                {{ torchEnabled ? 'Flash Activé' : 'Activer Flash' }}
              </button>
            }

            <label class="btn btn-secondary btn-sm photo-scan-btn">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              Prendre une Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                (change)="onPhotoSelected($event)"
                hidden
              />
            </label>
          </div>

          @if (continuous && lastScannedCode) {
            <div class="alert alert-success mt-2 w-full">
              ✓ Scanné : <strong class="font-mono">{{ lastScannedCode }}</strong>
              <span class="badge badge-success ml-2">Total session : {{ continuousScanCount }}</span>
            </div>
          }

          @if (cameraError) {
            <div class="alert alert-warning mt-2 w-full">
              {{ cameraError }}
            </div>
          }

          <!-- Quick manual code input / USB Scanner entry -->
          <div class="manual-input-box mt-3">
            <label class="form-label text-xs">Saisie Manuelle ou Douchette USB</label>
            <div class="input-row">
              <input
                type="text"
                class="form-control"
                [(ngModel)]="manualCode"
                placeholder="Scanner au lecteur ou saisir le code..."
                (keyup.enter)="confirmManualCode()"
              />
              <button
                type="button"
                class="btn btn-primary"
                (click)="confirmManualCode()"
                [disabled]="!manualCode.trim()"
              >
                Valider
              </button>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          @if (videoDevices.length > 1) {
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              (click)="switchCamera()"
              [disabled]="loadingCamera"
            >
              Changer de caméra ({{ selectedDeviceIndex + 1 }}/{{ videoDevices.length }})
            </button>
          }
          <button type="button" class="btn btn-secondary" (click)="close()">
            {{ continuous ? 'Terminer le Scan' : 'Annuler' }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .scanner-modal-card {
        max-width: 520px;
        width: 100%;
      }
      .scanner-body {
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .camera-container {
        position: relative;
        width: 100%;
        min-height: 260px;
        background: #0f172a;
        border-radius: 8px;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .scanner-video {
        width: 100%;
        height: auto;
        max-height: 380px;
        display: block;
        border-radius: 8px;
        background: #0f172a;
      }
      .scan-reticle-overlay {
        position: absolute;
        inset: 0;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }
      .scan-reticle-box {
        position: relative;
        width: 78%;
        max-width: 280px;
        height: 150px;
        border-radius: 8px;
        box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.35);
      }
      .corner {
        position: absolute;
        width: 22px;
        height: 22px;
        border-color: #22d3ee;
        border-style: solid;
      }
      .corner.tl { top: -2px; left: -2px; border-width: 3px 0 0 3px; border-top-left-radius: 6px; }
      .corner.tr { top: -2px; right: -2px; border-width: 3px 3px 0 0; border-top-right-radius: 6px; }
      .corner.bl { bottom: -2px; left: -2px; border-width: 0 0 3px 3px; border-bottom-left-radius: 6px; }
      .corner.br { bottom: -2px; right: -2px; border-width: 0 3px 3px 0; border-bottom-right-radius: 6px; }
      .scan-laser {
        position: absolute;
        left: 6px;
        right: 6px;
        height: 2px;
        background: linear-gradient(90deg, transparent, #ef4444, transparent);
        animation: scanLine 2s ease-in-out infinite;
      }
      @keyframes scanLine {
        0%, 100% { top: 15%; }
        50% { top: 85%; }
      }
      .scan-hint {
        color: #f8fafc;
        background: rgba(15, 23, 42, 0.72);
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 500;
        z-index: 2;
      }
      .camera-controls {
        display: flex;
        gap: 8px;
        width: 100%;
        justify-content: center;
        flex-wrap: wrap;
      }
      .photo-scan-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: pointer;
        margin: 0;
      }
      .camera-loading {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 12px;
        color: #94a3b8;
        font-size: 0.875rem;
        background: rgba(15, 23, 42, 0.9);
        z-index: 5;
      }
      .spinner {
        width: 34px;
        height: 34px;
        border: 3px solid rgba(255, 255, 255, 0.2);
        border-top-color: #38bdf8;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
      .manual-input-box {
        width: 100%;
      }
      .input-row {
        display: flex;
        gap: 8px;
      }
      .w-full {
        width: 100%;
      }
      .mt-2 {
        margin-top: 8px;
      }
      .mt-3 {
        margin-top: 14px;
      }
      .text-xs {
        font-size: 0.75rem;
      }
      .text-muted {
        color: var(--text-muted);
      }
      .alert-warning {
        background-color: var(--warning-bg, #fef3c7);
        color: var(--warning-text, #92400e);
        border: 1px solid #fde68a;
        padding: 8px 12px;
        border-radius: 6px;
        font-size: 0.8125rem;
      }
      .alert-success {
        background-color: #dcfce7;
        color: #166534;
        border: 1px solid #86efac;
        padding: 8px 12px;
        border-radius: 6px;
        font-size: 0.8125rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .font-mono {
        font-family: monospace;
      }
      .ml-2 {
        margin-left: 8px;
      }
    `,
  ],
})
export class CodeScannerModalComponent implements AfterViewInit, OnDestroy {
  @ViewChild('videoEl') videoRef!: ElementRef<HTMLVideoElement>;
  @Input() continuous: boolean = false;
  @Output() codeScanned = new EventEmitter<string>();
  @Output() closed = new EventEmitter<void>();

  manualCode = '';
  cameraError = '';
  loadingCamera = true;
  resolutionLabel = '';
  lastScannedCode = '';
  continuousScanCount = 0;
  private lastScanTimestamp = 0;

  videoDevices: MediaDeviceInfo[] = [];
  selectedDeviceIndex = 0;

  torchSupported = false;
  torchEnabled = false;

  private stream: MediaStream | null = null;
  private scanTimer: any = null;
  private hasScanned = false;
  private isDestroyed = false;

  private zxingReader: MultiFormatReader;
  private nativeDetector: any = null;
  private offscreenCanvas: HTMLCanvasElement;
  private offscreenCtx: CanvasRenderingContext2D | null;
  private frameCounter = 0;

  constructor(private ngZone: NgZone) {
    this.zxingReader = new MultiFormatReader();
    const hints = new Map<DecodeHintType, any>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.QR_CODE,
      BarcodeFormat.DATA_MATRIX,
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.ITF,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    this.zxingReader.setHints(hints);

    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCtx = this.offscreenCanvas.getContext('2d', {
      willReadFrequently: true,
    });

    if ('BarcodeDetector' in window) {
      try {
        const BD = (window as any).BarcodeDetector;
        this.nativeDetector = new BD({
          formats: [
            'qr_code',
            'data_matrix',
            'ean_13',
            'ean_8',
            'code_128',
            'code_39',
            'upc_a',
            'upc_e',
            'itf',
          ],
        });
      } catch {
        try {
          const BD = (window as any).BarcodeDetector;
          this.nativeDetector = new BD();
        } catch {
          this.nativeDetector = null;
        }
      }
    }
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      if (!this.isDestroyed) {
        this.startCamera();
      }
    }, 100);
  }

  ngOnDestroy(): void {
    this.isDestroyed = true;
    this.stopCamera();
  }

  async startCamera(deviceId?: string): Promise<void> {
    this.stopCamera();
    this.loadingCamera = true;
    this.cameraError = '';
    this.resolutionLabel = '';

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.loadingCamera = false;
      this.cameraError =
        'La caméra nécessite une connexion HTTPS sécurisée. Utilisez "Prendre une Photo" ou la saisie manuelle.';
      return;
    }

    try {
      const videoConstraints: MediaTrackConstraints = deviceId
        ? {
            deviceId: { exact: deviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }
        : {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          };

      this.stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });

      if (this.isDestroyed) {
        this.stopCamera();
        return;
      }

      const video = this.videoRef.nativeElement;
      video.srcObject = this.stream;
      await video.play();

      // Configure autofocus & torch if available
      const track = this.stream.getVideoTracks()[0];
      if (track) {
        const settings = track.getSettings();
        if (settings.width && settings.height) {
          this.resolutionLabel = `${settings.width}×${settings.height}`;
        }
        try {
          const caps = track.getCapabilities() as any;
          if (caps?.torch) {
            this.torchSupported = true;
          }
          if (Array.isArray(caps?.focusMode) && caps.focusMode.includes('continuous')) {
            await track.applyConstraints({
              advanced: [{ focusMode: 'continuous' } as any],
            });
          }
        } catch {
          // Optional track capabilities
        }
      }

      // List cameras for optional switching
      try {
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        this.videoDevices = allDevices.filter((d) => d.kind === 'videoinput');
        if (track) {
          const activeId = track.getSettings().deviceId;
          const idx = this.videoDevices.findIndex((d) => d.deviceId === activeId);
          if (idx !== -1) this.selectedDeviceIndex = idx;
        }
      } catch {
        // Optional
      }

      this.loadingCamera = false;
      this.scheduleNextScan();
    } catch {
      this.loadingCamera = false;
      this.cameraError =
        'Impossible d\'accéder à la caméra. Vérifiez l\'autorisation caméra et que la page est en HTTPS, ou utilisez "Prendre une Photo".';
    }
  }

  private scheduleNextScan(): void {
    if (this.isDestroyed || this.hasScanned || !this.stream) return;
    this.scanTimer = setTimeout(() => this.scanCurrentFrame(), 120);
  }

  private async scanCurrentFrame(): Promise<void> {
    if (this.isDestroyed || this.hasScanned || !this.stream) return;

    const video = this.videoRef?.nativeElement;
    if (!video || video.readyState < 2 || video.videoWidth === 0) {
      this.scheduleNextScan();
      return;
    }

    if (!this.resolutionLabel) {
      this.resolutionLabel = `${video.videoWidth}×${video.videoHeight}`;
    }

    // 1. Try hardware-accelerated native BarcodeDetector directly on video
    if (this.nativeDetector) {
      try {
        const barcodes = await this.nativeDetector.detect(video);
        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
          this.onSuccessfulScan(barcodes[0].rawValue);
          return;
        }
      } catch {
        // Native detector failed on this frame; fall through to ZXing
      }
    }

    // 2. Try ZXing with TRY_HARDER: true at high resolution (capped at 1280px max dim)
    const decoded = this.decodeWithZXing(
      video,
      video.videoWidth,
      video.videoHeight,
      1280,
      this.frameCounter % 2 === 1,
    );
    this.frameCounter++;

    if (decoded) {
      this.onSuccessfulScan(decoded);
      return;
    }

    this.scheduleNextScan();
  }

  private decodeWithZXing(
    source: CanvasImageSource,
    srcWidth: number,
    srcHeight: number,
    maxDim: number,
    useGlobalBinarizer: boolean,
  ): string | null {
    if (!this.offscreenCtx || srcWidth === 0 || srcHeight === 0) return null;

    const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
    const width = Math.round(srcWidth * scale);
    const height = Math.round(srcHeight * scale);

    if (
      this.offscreenCanvas.width !== width ||
      this.offscreenCanvas.height !== height
    ) {
      this.offscreenCanvas.width = width;
      this.offscreenCanvas.height = height;
    }

    this.offscreenCtx.drawImage(source, 0, 0, width, height);
    const imageData = this.offscreenCtx.getImageData(0, 0, width, height);
    const rgba = imageData.data;
    const luminances = new Uint8ClampedArray(width * height);

    for (let i = 0, p = 0; i < luminances.length; i++, p += 4) {
      luminances[i] = (rgba[p] + (rgba[p + 1] << 1) + rgba[p + 2]) >> 2;
    }

    const luminanceSource = new RGBLuminanceSource(luminances, width, height);
    const binarizer = useGlobalBinarizer
      ? new GlobalHistogramBinarizer(luminanceSource)
      : new HybridBinarizer(luminanceSource);
    const bitmap = new BinaryBitmap(binarizer);

    try {
      const result = this.zxingReader.decodeWithState(bitmap);
      return result?.getText() || null;
    } catch {
      return null;
    } finally {
      this.zxingReader.reset();
    }
  }

  async onPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.cameraError = '';
    this.loadingCamera = true;

    try {
      const img = await this.loadImageFile(file);

      // Try native detector first
      if (this.nativeDetector) {
        try {
          const barcodes = await this.nativeDetector.detect(img);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            this.loadingCamera = false;
            this.onSuccessfulScan(barcodes[0].rawValue);
            return;
          }
        } catch {
          // Fall through to ZXing
        }
      }

      // Try ZXing with both binarizers at up to 1600px
      const decoded =
        this.decodeWithZXing(img, img.naturalWidth, img.naturalHeight, 1600, false) ||
        this.decodeWithZXing(img, img.naturalWidth, img.naturalHeight, 1600, true);

      this.loadingCamera = false;
      if (decoded) {
        this.onSuccessfulScan(decoded);
      } else {
        this.cameraError =
          'Aucun code-barres ou QR code détecté sur cette photo. Essayez de vous rapprocher ou d\'améliorer l\'éclairage.';
      }
    } catch {
      this.loadingCamera = false;
      this.cameraError = 'Impossible de lire le fichier image sélectionné.';
    } finally {
      input.value = '';
    }
  }

  private loadImageFile(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err);
      };
      img.src = url;
    });
  }

  async toggleTorch(): Promise<void> {
    if (!this.stream || !this.torchSupported) return;
    const track = this.stream.getVideoTracks()[0];
    if (!track) return;
    try {
      this.torchEnabled = !this.torchEnabled;
      await track.applyConstraints({
        advanced: [{ torch: this.torchEnabled } as any],
      });
    } catch {
      this.torchEnabled = false;
    }
  }

  async switchCamera(): Promise<void> {
    if (this.videoDevices.length <= 1 || this.loadingCamera) return;
    this.selectedDeviceIndex =
      (this.selectedDeviceIndex + 1) % this.videoDevices.length;
    await this.startCamera(this.videoDevices[this.selectedDeviceIndex].deviceId);
  }

  private playBeep(): void {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(850, ctx.currentTime);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      }
    } catch {
      // Audio optional
    }
  }

  onSuccessfulScan(decodedText: string): void {
    if (!decodedText) return;

    let cleanCode = decodedText.trim();
    // Handle standard GS1 DataMatrix (starts with Application Identifier 01 for GTIN)
    if (cleanCode.startsWith('01') && cleanCode.length >= 16) {
      const gtin = cleanCode.substring(2, 16);
      cleanCode = gtin.startsWith('0') ? gtin.substring(1) : gtin;
    }

    if (this.continuous) {
      const now = Date.now();
      // Cooldown of 1500ms so holding a single box in front of the camera doesn't double-count
      if (now - this.lastScanTimestamp < 1500) {
        this.scheduleNextScan();
        return;
      }
      this.lastScanTimestamp = now;
      this.playBeep();

      this.ngZone.run(() => {
        this.lastScannedCode = cleanCode;
        this.continuousScanCount++;
        this.codeScanned.emit(cleanCode);
      });
      this.scheduleNextScan();
      return;
    }

    if (this.hasScanned) return;
    this.hasScanned = true;
    this.playBeep();

    this.ngZone.run(() => {
      this.stopCamera();
      this.codeScanned.emit(cleanCode);
    });
  }

  confirmManualCode(): void {
    const val = this.manualCode.trim();
    if (!val) return;
    if (this.continuous) {
      this.playBeep();
      this.lastScannedCode = val;
      this.continuousScanCount++;
      this.manualCode = '';
      this.codeScanned.emit(val);
      return;
    }
    this.stopCamera();
    this.codeScanned.emit(val);
  }

  close(): void {
    this.stopCamera();
    this.closed.emit();
  }

  stopCamera(): void {
    if (this.scanTimer) {
      clearTimeout(this.scanTimer);
      this.scanTimer = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    this.torchSupported = false;
    this.torchEnabled = false;
  }
}
