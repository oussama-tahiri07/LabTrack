import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-code-scanner-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">Scanner Code-barres / QR Code</h2>
            <p class="text-xs text-muted">Utilisez la caméra intégrée ou une douchette scanner USB</p>
          </div>
          <button class="close-btn" (click)="close()">&times;</button>
        </div>

        <div class="scanner-body">
          <!-- Video Stream Area -->
          <div class="camera-container">
            <video #videoElement autoplay playsinline class="video-preview"></video>
            <div class="scanner-overlay">
              <div class="target-box">
                <div class="scan-laser"></div>
              </div>
            </div>
          </div>

          @if (cameraError) {
            <div class="alert alert-warning mt-2">
              {{ cameraError }} — Vous pouvez également saisir le code ci-dessous ou utiliser une douchette code-barres.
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
                autofocus
              />
              <button type="button" class="btn btn-primary" (click)="confirmManualCode()" [disabled]="!manualCode.trim()">
                Valider
              </button>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" (click)="close()">Annuler</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .scanner-body {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .camera-container {
      position: relative;
      width: 100%;
      height: 240px;
      background: #000;
      border-radius: var(--radius-sm);
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .video-preview {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .scanner-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    .target-box {
      width: 200px;
      height: 120px;
      border: 2px dashed #0d9488;
      border-radius: 8px;
      position: relative;
      overflow: hidden;
    }
    .scan-laser {
      position: absolute;
      left: 0;
      right: 0;
      height: 2px;
      background: #ef4444;
      box-shadow: 0 0 8px #ef4444;
      animation: scan 2s linear infinite;
    }
    @keyframes scan {
      0% { top: 0%; }
      50% { top: 100%; }
      100% { top: 0%; }
    }
    .manual-input-box {
      width: 100%;
    }
    .input-row {
      display: flex;
      gap: 8px;
    }
    .mt-2 { margin-top: 8px; }
    .mt-3 { margin-top: 14px; }
    .text-xs { font-size: 0.75rem; }
    .text-muted { color: var(--text-muted); }
    .alert-warning {
      background-color: var(--warning-bg);
      color: var(--warning-text);
      border: 1px solid #fde68a;
    }
  `]
})
export class CodeScannerModalComponent implements OnInit, OnDestroy {
  @Output() codeScanned = new EventEmitter<string>();
  @Output() closed = new EventEmitter<void>();

  manualCode = '';
  cameraError = '';
  private stream: MediaStream | null = null;
  private intervalId: any = null;

  ngOnInit(): void {
    this.startCamera();
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  startCamera(): void {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        .then((stream) => {
          this.stream = stream;
          const video = document.querySelector('video') as HTMLVideoElement;
          if (video) {
            video.srcObject = stream;
            video.play();
            this.initBarcodeDetector(video);
          }
        })
        .catch(() => {
          this.cameraError = 'Camera access not available or permitted';
        });
    } else {
      this.cameraError = 'Camera not supported in this environment';
    }
  }

  stopCamera(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }

  initBarcodeDetector(video: HTMLVideoElement): void {
    const BarcodeDetectorClass = (window as any).BarcodeDetector;
    if (BarcodeDetectorClass) {
      const detector = new BarcodeDetectorClass({
        formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a']
      });

      this.intervalId = setInterval(async () => {
        try {
          if (video.readyState >= 2) {
            const barcodes = await detector.detect(video);
            if (barcodes.length > 0) {
              const code = barcodes[0].rawValue;
              if (code) {
                this.emitCode(code);
              }
            }
          }
        } catch {
          // ignore scan frame errors
        }
      }, 400);
    }
  }

  confirmManualCode(): void {
    if (this.manualCode.trim()) {
      this.emitCode(this.manualCode.trim());
    }
  }

  emitCode(code: string): void {
    this.stopCamera();
    this.codeScanned.emit(code);
  }

  close(): void {
    this.stopCamera();
    this.closed.emit();
  }
}

