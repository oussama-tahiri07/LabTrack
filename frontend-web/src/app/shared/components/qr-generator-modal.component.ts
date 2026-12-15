import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QrPdfLayout, QrPdfService } from '../../core/services/qr-pdf.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-qr-generator-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="modal-backdrop">
      <div class="modal-card qr-modal-card">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">Générateur de Code QR & Export PDF</h2>
            <p class="text-xs text-muted">
              Générez un code unique, prévisualisez le QR et exportez-le en PDF prêt à imprimer
            </p>
          </div>
          <button class="close-btn" (click)="close()">&times;</button>
        </div>

        <div class="qr-body">
          <!-- Code input + Auto-generate button -->
          <div class="form-group w-full">
            <label class="form-label">Code encodé dans le QR *</label>
            <div class="input-row">
              <input
                type="text"
                class="form-control font-mono"
                [(ngModel)]="editableCode"
                (ngModelChange)="refreshPreview()"
                [readonly]="!allowEditCode"
                placeholder="ex: ART-482910"
              />
              @if (allowEditCode) {
                <button
                  type="button"
                  class="btn btn-secondary"
                  (click)="generateNewCode()"
                  title="Générer un nouveau code aléatoire unique"
                >
                  Nouveau Code
                </button>
              }
            </div>
          </div>

          <!-- QR Code Preview Card -->
          <div class="qr-preview-box">
            @if (qrDataUrl) {
              <div class="qr-sticker-preview">
                <span class="sticker-badge">{{ entityType | uppercase }}</span>
                <img [src]="qrDataUrl" alt="QR Code Preview" class="qr-img" />
                <div class="sticker-code font-mono">{{ editableCode }}</div>
                @if (title) {
                  <div class="sticker-title">{{ title }}</div>
                }
                @if (familyName || subFamilyName) {
                  <div class="sticker-family">
                    {{ familyName }}@if (familyName && subFamilyName) { / }{{ subFamilyName }}
                  </div>
                }
                @if (subtitle) {
                  <div class="sticker-subtitle">{{ subtitle }}</div>
                }
              </div>
            } @else {
              <div class="qr-empty">Saisissez ou générez un code pour afficher le QR Code</div>
            }
          </div>

          <!-- PDF Print Layout Selector -->
          <div class="form-group w-full mt-3">
            <label class="form-label">Format d'impression PDF (QR 2 cm)</label>
            <select class="form-control" [(ngModel)]="selectedLayout">
              <option value="a4_full">Page A4 Complète (30 étiquettes · 3 × 10)</option>
              <option value="label_60x40">Étiquette Thermique (60 × 40 mm)</option>
            </select>
          </div>
        </div>

        <div class="modal-footer qr-footer">
          <button
            type="button"
            class="btn btn-secondary"
            (click)="exportPdf()"
            [disabled]="!editableCode.trim() || exporting"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" />
              <polyline points="9 15 12 18 15 15" />
            </svg>
            {{ exporting ? 'Génération PDF...' : 'Exporter en PDF' }}
          </button>

          <div class="footer-right">
            <button type="button" class="btn btn-secondary" (click)="close()">
              Fermer
            </button>
            @if (allowEditCode) {
              <button
                type="button"
                class="btn btn-primary"
                (click)="applyCode()"
                [disabled]="!editableCode.trim()"
              >
                Utiliser ce Code
              </button>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .qr-modal-card {
        max-width: 480px;
        width: 100%;
      }
      .qr-body {
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .w-full {
        width: 100%;
      }
      .input-row {
        display: flex;
        gap: 8px;
      }
      .qr-preview-box {
        width: 100%;
        display: flex;
        justify-content: center;
        padding: 16px;
        background: #f8fafc;
        border: 1px dashed #cbd5e1;
        border-radius: 10px;
        margin-top: 6px;
      }
      .qr-sticker-preview {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 14px 20px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
        max-width: 260px;
        width: 100%;
      }
      .sticker-badge {
        font-size: 0.65rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        color: #0d9488;
        background: #ccfbf1;
        padding: 2px 8px;
        border-radius: 999px;
        margin-bottom: 6px;
      }
      .qr-img {
        width: 168px;
        height: 168px;
        display: block;
      }
      .sticker-code {
        font-size: 0.95rem;
        font-weight: 700;
        color: #0f172a;
        margin-top: 6px;
        word-break: break-all;
      }
      .sticker-title {
        font-size: 0.8125rem;
        font-weight: 600;
        color: #334155;
        margin-top: 2px;
      }
      .sticker-family {
        font-size: 0.72rem;
        font-weight: 500;
        color: #0d9488;
        margin-top: 2px;
      }
      .sticker-subtitle {
        font-size: 0.72rem;
        color: #64748b;
        margin-top: 2px;
      }
      .qr-empty {
        color: #64748b;
        font-size: 0.85rem;
        padding: 30px 10px;
        text-align: center;
      }
      .qr-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      .footer-right {
        display: flex;
        gap: 8px;
      }
      .mt-3 {
        margin-top: 12px;
      }
      .text-xs {
        font-size: 0.75rem;
      }
      .text-muted {
        color: var(--text-muted);
      }
      .font-mono {
        font-family: monospace;
      }
    `,
  ],
})
export class QrGeneratorModalComponent implements OnInit {
  @Input() code: string = '';
  @Input() title: string = '';
  @Input() familyName: string = '';
  @Input() subFamilyName: string = '';
  @Input() subtitle: string = '';
  @Input() entityType: string = 'Article';
  @Input() prefix: string = 'ART';
  @Input() allowEditCode: boolean = true;

  @Output() codeGenerated = new EventEmitter<string>();
  @Output() closed = new EventEmitter<void>();

  editableCode = '';
  qrDataUrl = '';
  selectedLayout: QrPdfLayout = 'a4_full';
  exporting = false;

  constructor(
    private qrPdfService: QrPdfService,
    private toastService: ToastService,
  ) {}

  ngOnInit(): void {
    const initial = (this.code || '').trim();
    if (initial) {
      this.editableCode = initial;
    } else if (this.allowEditCode) {
      this.editableCode = this.qrPdfService.generateUniqueCode(this.prefix);
    }
    this.refreshPreview();
  }

  generateNewCode(): void {
    this.editableCode = this.qrPdfService.generateUniqueCode(this.prefix);
    this.refreshPreview();
  }

  async refreshPreview(): Promise<void> {
    const val = (this.editableCode || '').trim();
    if (!val) {
      this.qrDataUrl = '';
      return;
    }
    try {
      this.qrDataUrl = await this.qrPdfService.generateQrDataUrl(val, 300);
    } catch {
      this.qrDataUrl = '';
    }
  }

  async exportPdf(): Promise<void> {
    const val = (this.editableCode || '').trim();
    if (!val) return;

    this.exporting = true;
    try {
      await this.qrPdfService.exportQrToPdf({
        code: val,
        title: this.title || val,
        familyName: this.familyName,
        subFamilyName: this.subFamilyName,
        subtitle: this.subtitle,
        entityType: this.entityType,
        layout: this.selectedLayout,
      });
      this.toastService.success('PDF du QR Code téléchargé et prêt à imprimer !');
    } catch {
      this.toastService.error('Erreur lors de la génération du PDF.');
    } finally {
      this.exporting = false;
    }
  }

  applyCode(): void {
    const val = (this.editableCode || '').trim();
    if (val) {
      this.codeGenerated.emit(val);
    }
  }

  close(): void {
    this.closed.emit();
  }
}
