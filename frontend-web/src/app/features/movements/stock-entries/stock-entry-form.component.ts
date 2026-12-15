import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MovementService } from '../../../core/services/movement.service';
import { ArticleService } from '../../../core/services/article.service';
import { SupplierService } from '../../../core/services/supplier.service';
import { WarehouseService } from '../../../core/services/warehouse.service';
import { FamilyService } from '../../../core/services/family.service';
import { SubFamilyService } from '../../../core/services/sub-family.service';
import { ToastService } from '../../../core/services/toast.service';
import { Article, ArticleRequest, UnitOfMeasure, PickingStrategy } from '../../../core/models/article.model';
import { Supplier, SupplierRequest } from '../../../core/models/supplier.model';
import { Warehouse, WarehouseRow } from '../../../core/models/warehouse.model';
import { Family } from '../../../core/models/family.model';
import { SubFamily } from '../../../core/models/sub-family.model';
import {
  StockEntryRequest,
  StockEntryResponse,
  StockEntryItemRequest
} from '../../../core/models/movement.model';
import { CodeScannerModalComponent } from '../../../shared/components/code-scanner-modal.component';
import { QrGeneratorModalComponent } from '../../../shared/components/qr-generator-modal.component';

export interface StagedEntryItem {
  id: string;
  articleId: string;
  articleName: string;
  articleCode: string;
  batchNumber: string;
  quantity: number;
  unitPrice: number;
  expiryDate: string;
  warehouseRowId: string;
  warehouseName: string;
  rowName: string;
}

@Component({
  selector: 'app-stock-entry-form',
  standalone: true,
  imports: [CommonModule, FormsModule, CodeScannerModalComponent, QrGeneratorModalComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Réceptions en Stock (Bons de Livraison)</h1>
        <p class="page-subtitle">
          Enregistrement des livraisons fournisseurs multi-articles, traçabilité des lots et affectation aux rangées
        </p>
      </div>
      <button
        class="btn btn-primary"
        (click)="showNewEntryForm = !showNewEntryForm"
      >
        {{
          showNewEntryForm ? 'Masquer le Formulaire' : '+ Nouvelle Réception BL'
        }}
      </button>
    </div>

    <!-- New Entry Form -->
    @if (showNewEntryForm) {
      <div class="card entry-card">
        <h2 class="card-title mb-4">
          Enregistrer une Réception (Bon de Livraison)
        </h2>

        <form (ngSubmit)="submitEntry()">
          <!-- BL Header Information -->
          <div class="grid-3">
            <div class="form-group">
              <label class="form-label">N° Bon de Livraison (BL) *</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="request.deliveryNoteNumber"
                name="deliveryNoteNumber"
                placeholder="ex: BL-2026-9812"
                required
              />
            </div>

            <div class="form-group">
              <div class="label-with-action">
                <label class="form-label">Fournisseur *</label>
                <button
                  type="button"
                  class="btn-link-action"
                  (click)="openCreateSupplierModal()"
                  title="Créer un fournisseur absent de la liste"
                >
                  + Nouveau Fournisseur
                </button>
              </div>
              <select
                class="form-control"
                [(ngModel)]="request.supplierId"
                name="supplierId"
                required
              >
                <option value="" disabled>Sélectionner le fournisseur</option>
                @for (s of suppliers; track s.id) {
                  <option [value]="s.id">{{ s.name }} ({{ s.code }})</option>
                }
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Observations / Notes Générales</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="request.notes"
                name="notes"
                placeholder="ex: Colis conformes, scellés intacts"
              />
            </div>
          </div>

          <!-- Article & Batch Input Box -->
          <div class="item-box">
            <div class="item-box-header">
              <div class="item-box-title">
                Ajout d'Articles & Lots au Bon de Livraison
              </div>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                (click)="showScanner = true"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                  <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                  <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                  <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                </svg>
                Scanner Code-barres / QR
              </button>
            </div>

            <div class="grid-3">
              <div class="form-group">
                <div class="label-with-action">
                  <label class="form-label">Article *</label>
                  <button
                    type="button"
                    class="btn-link-action"
                    (click)="openCreateArticleModal()"
                    title="Créer un article absent du catalogue"
                  >
                    + Nouvel Article
                  </button>
                </div>
                <select
                  class="form-control"
                  [(ngModel)]="item.articleId"
                  name="articleId"
                  (change)="onArticleSelected()"
                >
                  <option value="" disabled>Sélectionner l'article</option>
                  @for (a of articles; track a.id) {
                    <option [value]="a.id">
                      {{ a.name }} ({{ a.articleCode || a.code }})
                    </option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">N° de Lot *</label>
                <div class="input-with-scan">
                  <input
                    type="text"
                    class="form-control"
                    [(ngModel)]="item.batchNumber"
                    name="batchNumber"
                    placeholder="ex: LOT-2026-X1"
                  />
                  <button
                    type="button"
                    class="btn btn-secondary"
                    (click)="showScannerForBatch = true"
                  >
                    Scanner
                  </button>
                  <button
                    type="button"
                    class="btn btn-secondary"
                    (click)="openQrForBatch()"
                    title="Générer un QR Code pour ce N° de Lot et exporter en PDF"
                  >
                    Générer QR
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Quantité Reçue *</label>
                <input
                  type="number"
                  step="1"
                  class="form-control"
                  [(ngModel)]="item.quantity"
                  name="quantity"
                  min="1"
                />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Date de Péremption *</label>
                <input
                  type="date"
                  class="form-control"
                  [(ngModel)]="item.expiryDate"
                  name="expiryDate"
                />
              </div>

              <div class="form-group">
                <label class="form-label">Prix Unitaire (DH)</label>
                <div class="price-input-wrapper">
                  <input
                    type="number"
                    step="0.01"
                    class="form-control"
                    [(ngModel)]="item.unitPrice"
                    name="unitPrice"
                    placeholder="0.00"
                  />
                  <span class="currency-tag">DH</span>
                </div>
              </div>
            </div>

            <!-- Warehouse & Row Destination -->
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Entrepôt de Stockage *</label>
                <select
                  class="form-control"
                  [(ngModel)]="selectedWarehouseId"
                  name="selectedWarehouseId"
                  (change)="onWarehouseChanged()"
                >
                  <option value="" disabled>Sélectionner l'entrepôt</option>
                  @for (w of warehouses; track w.id) {
                    <option [value]="w.id">
                      {{ w.name }} ({{ w.location || 'Central' }})
                    </option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Rangée / Allée de Rangement *</label>
                <select
                  class="form-control"
                  [(ngModel)]="item.warehouseRowId"
                  name="warehouseRowId"
                >
                  <option value="" disabled>Sélectionner la rangée</option>
                  @for (r of currentWarehouseRows; track r.id) {
                    <option [value]="r.id">
                      {{ r.rowName }} ({{ r.rowCode }})
                    </option>
                  }
                </select>
              </div>
            </div>

            <div class="item-box-actions">
              <button
                type="button"
                class="btn btn-secondary btn-add-line"
                (click)="addStagedItem()"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Ajouter cette ligne au Bon de Livraison
              </button>
            </div>
          </div>

          <!-- Staged Items Grid (Multi-articles réceptionnés) -->
          @if (stagedItems.length > 0) {
            <div class="staged-table-box mb-4">
              <div class="staged-table-header">
                <div class="staged-title-wrap">
                  <h3 class="staged-table-title">Articles dans cette réception</h3>
                  <span class="badge badge-purple">{{ stagedItems.length }} ligne(s)</span>
                </div>
                <button
                  type="button"
                  class="btn-link-danger text-xs"
                  (click)="clearAllStaged()"
                >
                  Tout vider
                </button>
              </div>

              <div class="table-responsive">
                <table class="table staged-table">
                  <thead>
                    <tr>
                      <th style="width: 40px">#</th>
                      <th>Article</th>
                      <th>N° Lot</th>
                      <th>Date Pér.</th>
                      <th>Emplacement</th>
                      <th class="text-right">Quantité</th>
                      <th class="text-right">Prix Unit.</th>
                      <th class="text-right">Total HT</th>
                      <th class="text-center" style="width: 60px">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (si of stagedItems; track si.id; let idx = $index) {
                      <tr>
                        <td>{{ idx + 1 }}</td>
                        <td>
                          <div class="font-bold">{{ si.articleName }}</div>
                          <div class="text-xs text-muted">{{ si.articleCode }}</div>
                        </td>
                        <td>
                          <span class="font-mono font-bold">{{ si.batchNumber }}</span>
                        </td>
                        <td>
                          <span class="text-sm font-bold">{{ si.expiryDate | date: 'dd/MM/yyyy' }}</span>
                        </td>
                        <td>
                          <span class="badge badge-secondary">
                            {{ si.warehouseName }} · {{ si.rowName }}
                          </span>
                        </td>
                        <td class="text-right font-bold text-success">
                          +{{ si.quantity }}
                        </td>
                        <td class="text-right">
                          {{ si.unitPrice ? (si.unitPrice | number: '1.2-2') : '0.00' }} DH
                        </td>
                        <td class="text-right font-bold text-primary">
                          {{ ((si.quantity * si.unitPrice) || 0) | number: '1.2-2' }} DH
                        </td>
                        <td class="text-center">
                          <button
                            type="button"
                            class="btn-icon btn-icon-delete"
                            (click)="removeStagedItem(si.id)"
                            title="Retirer cette ligne"
                          >
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                  <tfoot>
                    <tr class="staged-summary-row">
                      <td colspan="5" class="text-right font-bold">
                        Totaux du Bon de Livraison :
                      </td>
                      <td class="text-right font-bold text-lg text-success">
                        {{ totalStagedQuantity }} unités
                      </td>
                      <td></td>
                      <td class="text-right font-bold text-lg text-primary">
                        {{ totalStagedAmount | number: '1.2-2' }} DH
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          }

          <div class="form-actions">
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="submitting"
            >
              {{
                submitting
                  ? 'Validation de la réception...'
                  : stagedItems.length > 0
                    ? 'Valider & Enregistrer la Réception (' + stagedItems.length + ' article(s))'
                    : 'Valider & Enregistrer la Réception'
              }}
            </button>
          </div>
        </form>
      </div>
    }

    <!-- Quick Create Supplier Modal -->
    @if (showCreateSupplierModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">Enregistrer un Nouveau Fournisseur</h2>
            <button class="close-btn" (click)="showCreateSupplierModal = false">&times;</button>
          </div>

          <form (ngSubmit)="saveNewSupplier()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Raison Sociale / Nom *</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="newSupplier.name"
                  name="suppName"
                  (input)="onSupplierNameInput()"
                  placeholder="ex: Laboratoires Bottu SA"
                  required
                />
              </div>

              <div class="form-group">
                <label class="form-label">Code Fournisseur * (5 premiers caractères en majuscules)</label>
                <div class="input-with-scan">
                  <input
                    type="text"
                    class="form-control"
                    [(ngModel)]="newSupplier.code"
                    name="suppCode"
                    (input)="supplierCodeManuallyEdited = true"
                    placeholder="ex: BOTTU"
                    required
                  />
                  <button
                    type="button"
                    class="btn btn-secondary"
                    (click)="showScannerForSupplierModal = true"
                  >
                    Scanner
                  </button>
                  <button
                    type="button"
                    class="btn btn-secondary"
                    (click)="showQrForSupplierModal = true"
                    title="Générer un QR Code et exporter en PDF"
                  >
                    Générer QR
                  </button>
                </div>
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Contact / Interlocuteur</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="newSupplier.contactPerson"
                  name="suppContact"
                  placeholder="ex: Dr. Benali"
                />
              </div>

              <div class="form-group">
                <label class="form-label">Téléphone</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="newSupplier.phone"
                  name="suppPhone"
                  placeholder="ex: +212 5 22 00 00 00"
                />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Email</label>
                <input
                  type="email"
                  class="form-control"
                  [(ngModel)]="newSupplier.email"
                  name="suppEmail"
                  placeholder="contact@bottu.com"
                />
              </div>

              <div class="form-group">
                <label class="form-label">Identifiant Fiscal / ICE</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="newSupplier.taxNumber"
                  name="suppTaxNumber"
                  placeholder="ex: ICE 001928374000082"
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Adresse</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="newSupplier.address"
                name="suppAddress"
                placeholder="ex: Casablanca, Maroc"
              />
            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-secondary"
                (click)="showCreateSupplierModal = false"
              >
                Annuler
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="savingSupplier || !newSupplier.code || !newSupplier.name"
              >
                {{ savingSupplier ? 'Enregistrement...' : 'Créer & Sélectionner' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Quick Create Article Modal -->
    @if (showCreateArticleModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">Enregistrer un Nouvel Article Pharmaceutique</h2>
            <button class="close-btn" (click)="showCreateArticleModal = false">&times;</button>
          </div>

          <form (ngSubmit)="saveNewArticle()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Code Article (Code-barres / QR) *</label>
                <div class="input-with-scan">
                  <input
                    type="text"
                    class="form-control"
                    [(ngModel)]="newArticle.articleCode"
                    name="artCode"
                    placeholder="ex: 6111242000018"
                    required
                  />
                  <button
                    type="button"
                    class="btn btn-secondary"
                    (click)="showScannerForArticleModal = true"
                  >
                    Scanner
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Référence Laboratoire</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="newArticle.reference"
                  name="artReference"
                  placeholder="ex: REF-AMX-500"
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Désignation de l'Article *</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="newArticle.name"
                name="artName"
                placeholder="ex: Amoxicilline 500mg Gélules"
                required
              />
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Famille Parente</label>
                <select
                  class="form-control"
                  [(ngModel)]="modalFamilyId"
                  name="modalFamilyId"
                  (change)="onModalFamilyChange()"
                >
                  <option value="">Sélectionner une famille</option>
                  @for (f of families; track f.id) {
                    <option [value]="f.id">{{ f.name }} ({{ f.code }})</option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Sous-Famille de Rattachement *</label>
                <select
                  class="form-control"
                  [(ngModel)]="newArticle.subFamilyId"
                  name="artSubFamilyId"
                  required
                >
                  <option value="" disabled>Sélectionner une sous-famille</option>
                  @for (sf of modalSubFamilies; track sf.id) {
                    <option [value]="sf.id">{{ sf.name }} ({{ sf.code }})</option>
                  }
                </select>
                @if (modalSubFamilies.length === 0 && modalFamilyId) {
                  <div class="text-xs text-danger mt-1">
                    Aucune sous-famille dans cette famille.
                  </div>
                }
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Unité de Mesure *</label>
                <select
                  class="form-control"
                  [(ngModel)]="newArticle.unitOfMeasure"
                  name="artUnit"
                  required
                >
                  @for (unit of units; track unit) {
                    <option [value]="unit">{{ unit }}</option>
                  }
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Prix Unitaire (DH)</label>
                <div class="price-input-wrapper">
                  <input
                    type="number"
                    step="0.01"
                    class="form-control"
                    [(ngModel)]="newArticle.unitPrice"
                    name="artPrice"
                    placeholder="0.00"
                  />
                  <span class="currency-tag">DH</span>
                </div>
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Nature du Produit *</label>
                <select
                  class="form-control"
                  [(ngModel)]="newArticle.perishable"
                  name="artPerishable"
                >
                  <option [ngValue]="true">Périssable (Médicament, Réactif)</option>
                  <option [ngValue]="false">Non-Périssable (Matériel, Verrerie)</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Stratégie par Défaut *</label>
                <select
                  class="form-control"
                  [(ngModel)]="newArticle.defaultPickingStrategy"
                  name="artPicking"
                >
                  <option value="FEFO">FEFO (Premier Périmé, Premier Sorti)</option>
                  <option value="FIFO">FIFO (Premier Entré, Premier Sorti)</option>
                  <option value="SINGLE_BATCH">Mono-Lot (Anti-Morcellement)</option>
                  <option value="CLEAN_SWEEP">Vidange d'Entames</option>
                </select>
              </div>
            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-secondary"
                (click)="showCreateArticleModal = false"
              >
                Annuler
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="savingArticle || !newArticle.name || !newArticle.articleCode"
              >
                {{ savingArticle ? 'Création en cours...' : 'Créer & Sélectionner' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Entries History Table -->
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Historique des Réceptions (BL)</h2>
        <span class="badge badge-info">{{ entries.length }} livraison(s)</span>
      </div>

      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>N° Bon de Livraison (BL)</th>
              <th>Date & Heure</th>
              <th>Fournisseur</th>
              <th>Articles & Lots Reçus</th>
              <th>Emplacement</th>
              <th>Enregistré Par</th>
              <th>Statut</th>
              <th>Observations</th>
            </tr>
          </thead>
          <tbody>
            @if (loadingEntries) {
              <tr>
                <td colspan="8" class="text-center py-4">
                  Chargement de l'historique des réceptions...
                </td>
              </tr>
            } @else if (entries.length === 0) {
              <tr>
                <td colspan="8" class="text-center py-4 text-muted">
                  Aucune réception enregistrée pour le moment.
                </td>
              </tr>
            } @else {
              @for (entry of entries; track entry.id) {
                <tr>
                  <td>
                    <span class="font-mono font-bold">{{
                      entry.deliveryNoteNumber || entry.reference
                    }}</span>
                  </td>
                  <td>{{ entry.entryDate | date: 'dd/MM/yyyy HH:mm' }}</td>
                  <td>
                    <div class="font-bold">{{ entry.supplierName }}</div>
                    <div class="text-xs text-muted">
                      {{ entry.supplierCode }}
                    </div>
                  </td>
                  <td>
                    @for (it of entry.items; track it.id) {
                      <div class="entry-item-badge">
                        <strong>{{ it.articleName || it.productName }}</strong>
                        (Lot: {{ it.batchNumber }})
                        <span class="badge badge-purple ml-2"
                          >{{ it.quantity }} unités</span
                        >
                        @if (it.unitPrice) {
                          <span class="text-xs text-muted">
                            · {{ it.unitPrice }} DH</span
                          >
                        }
                      </div>
                    }
                  </td>
                  <td>
                    @for (it of entry.items; track it.id) {
                      <div class="text-xs font-bold">
                        {{ it.warehouseName }} · {{ it.rowName }}
                      </div>
                    }
                  </td>
                  <td>{{ entry.recordedByName }}</td>
                  <td>
                    @if (entry.status === 'PENDING' || entry.isTemporary) {
                      <span class="badge badge-warning">En attente (24h)</span>
                    } @else if (entry.status === 'VOID') {
                      <span class="badge badge-danger">Annulée (Void)</span>
                    } @else {
                      <span class="badge badge-success">Validée</span>
                    }
                  </td>
                  <td class="text-muted text-xs">{{ entry.notes || '—' }}</td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (showScanner) {
      <app-code-scanner-modal
        (codeScanned)="onCodeScanned($event)"
        (closed)="showScanner = false"
      ></app-code-scanner-modal>
    }

    @if (showScannerForArticleModal) {
      <app-code-scanner-modal
        (codeScanned)="onArticleModalScanned($event)"
        (closed)="showScannerForArticleModal = false"
      ></app-code-scanner-modal>
    }

    @if (showScannerForSupplierModal) {
      <app-code-scanner-modal
        (codeScanned)="onSupplierModalScanned($event)"
        (closed)="showScannerForSupplierModal = false"
      ></app-code-scanner-modal>
    }

    @if (showScannerForBatch) {
      <app-code-scanner-modal
        (codeScanned)="onBatchScanned($event)"
        (closed)="showScannerForBatch = false"
      ></app-code-scanner-modal>
    }

    @if (showQrForBatch) {
      <app-qr-generator-modal
        [code]="item.batchNumber"
        [title]="qrBatchTitle"
        [familyName]="qrBatchFamilyName"
        [subFamilyName]="qrBatchSubFamilyName"
        [subtitle]="item.expiryDate ? 'Pér: ' + item.expiryDate : ''"
        entityType="Lot"
        prefix="LOT"
        [allowEditCode]="true"
        (codeGenerated)="onBatchQrGenerated($event)"
        (closed)="showQrForBatch = false"
      ></app-qr-generator-modal>
    }

    @if (showQrForSupplierModal) {
      <app-qr-generator-modal
        [code]="newSupplier.code"
        [title]="newSupplier.name || 'Nouveau Fournisseur'"
        [subtitle]="newSupplier.phone || newSupplier.contactPerson || ''"
        entityType="Fournisseur"
        prefix="FRN"
        [allowEditCode]="true"
        (codeGenerated)="onSupplierModalQrGenerated($event)"
        (closed)="showQrForSupplierModal = false"
      ></app-qr-generator-modal>
    }
  `,
  styles: [
    `
      .entry-card {
        margin-bottom: 24px;
      }
      .grid-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      .grid-3 {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 16px;
      }
      .label-with-action {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 4px;
      }
      .btn-link-action {
        background: none;
        border: none;
        color: var(--primary, #0284c7);
        font-size: 0.75rem;
        font-weight: 700;
        cursor: pointer;
        padding: 0;
        text-decoration: underline;
        transition: color 0.15s ease;
      }
      .btn-link-action:hover {
        color: #0369a1;
      }
      .btn-link-danger {
        background: none;
        border: none;
        color: var(--danger, #ef4444);
        cursor: pointer;
        font-weight: 600;
        text-decoration: underline;
      }
      .item-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 16px 20px;
        margin-top: 16px;
        margin-bottom: 16px;
      }
      .item-box-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
      }
      .item-box-title {
        font-weight: 700;
        font-size: 0.875rem;
        color: #1e293b;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .item-box-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 14px;
      }
      .btn-add-line {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        background: #e2e8f0;
        color: #1e293b;
        border: 1px solid #cbd5e1;
      }
      .btn-add-line:hover {
        background: #cbd5e1;
      }
      .staged-table-box {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 16px;
        margin-top: 20px;
        margin-bottom: 20px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
      }
      .staged-table-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
      }
      .staged-title-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .staged-table-title {
        font-size: 1rem;
        font-weight: 700;
        color: #0f172a;
        margin: 0;
      }
      .staged-table th {
        font-size: 0.75rem;
        text-transform: uppercase;
        color: #64748b;
        background: #f8fafc;
      }
      .staged-summary-row {
        background-color: #f8fafc;
        border-top: 2px solid #cbd5e1;
      }
      .text-right {
        text-align: right;
      }
      .text-center {
        text-align: center;
      }
      .text-success {
        color: #16a34a;
      }
      .text-lg {
        font-size: 1.0625rem;
      }
      .price-input-wrapper {
        position: relative;
        display: flex;
        align-items: center;
      }
      .currency-tag {
        position: absolute;
        right: 12px;
        font-weight: 700;
        font-size: 0.8125rem;
        color: var(--text-muted);
      }
      .input-with-scan {
        display: flex;
        gap: 8px;
      }
      .form-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 16px;
      }
      .entry-item-badge {
        font-size: 0.8125rem;
        margin-bottom: 4px;
      }
      .font-mono {
        font-family: monospace;
      }
      .font-bold {
        font-weight: 600;
      }
      .text-xs {
        font-size: 0.75rem;
      }
      .text-muted {
        color: var(--text-muted);
      }
      .py-4 {
        padding-top: 16px;
        padding-bottom: 16px;
      }
      .ml-2 {
        margin-left: 8px;
      }

      @media (max-width: 768px) {
        .grid-2,
        .grid-3 {
          grid-template-columns: 1fr;
          gap: 12px;
        }
        .item-box {
          padding: 14px 12px;
        }
        .item-box-header {
          flex-direction: column;
          align-items: flex-start;
          gap: 8px;
        }
        .form-actions {
          flex-direction: column;
        }
        .form-actions .btn {
          width: 100%;
          justify-content: center;
        }
      }
    `,
  ],
})
export class StockEntryFormComponent implements OnInit {
  suppliers: Supplier[] = [];
  articles: Article[] = [];
  warehouses: Warehouse[] = [];
  currentWarehouseRows: WarehouseRow[] = [];
  entries: StockEntryResponse[] = [];

  showNewEntryForm = true;
  showScanner = false;
  showScannerForArticleModal = false;
  loadingEntries = false;
  submitting = false;

  selectedWarehouseId = '';

  request: StockEntryRequest = {
    deliveryNoteNumber: '',
    supplierId: '',
    notes: '',
    items: [],
  };

  item = {
    articleId: '',
    batchNumber: '',
    quantity: 10,
    unitPrice: 0,
    expiryDate: '',
    warehouseRowId: '',
  };

  // Multi-item staged reception lines
  stagedItems: StagedEntryItem[] = [];

  // Quick Create Supplier Modal State
  showCreateSupplierModal = false;
  savingSupplier = false;
  newSupplier: SupplierRequest = {
    code: '',
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    taxNumber: '',
    active: true,
  };

  // Quick Create Article Modal State
  showCreateArticleModal = false;
  savingArticle = false;
  families: Family[] = [];
  modalSubFamilies: SubFamily[] = [];
  modalFamilyId = '';
  newArticle: ArticleRequest = {
    articleCode: '',
    name: '',
    reference: '',
    familyId: '',
    subFamilyId: '',
    unitOfMeasure: 'BOX',
    unitPrice: 0,
    minStock: 5,
    maxStock: 100,
    perishable: true,
    defaultPickingStrategy: 'FEFO',
    active: true,
    description: '',
  };
  units: UnitOfMeasure[] = [
    'BOX',
    'BOTTLE',
    'VIAL',
    'AMPOULE',
    'TABLET',
    'CAPSULE',
    'LITER',
    'MILLILITER',
    'KILOGRAM',
    'GRAM',
    'KIT',
  ];

  constructor(
    private movementService: MovementService,
    private articleService: ArticleService,
    private supplierService: SupplierService,
    private warehouseService: WarehouseService,
    private familyService: FamilyService,
    private subFamilyService: SubFamilyService,
    private toastService: ToastService,
  ) {}

  ngOnInit(): void {
    this.loadSuppliers();
    this.loadArticles();
    this.loadWarehouses();
    this.loadEntries();

    // Default expiry date
    const today = new Date();
    const expiry = new Date();
    expiry.setFullYear(today.getFullYear() + 2);
    this.item.expiryDate = expiry.toISOString().slice(0, 10);
  }

  get totalStagedQuantity(): number {
    return this.stagedItems.reduce((acc, curr) => acc + (curr.quantity || 0), 0);
  }

  get totalStagedAmount(): number {
    return this.stagedItems.reduce((acc, curr) => acc + (curr.quantity * curr.unitPrice || 0), 0);
  }

  loadSuppliers(selectedId?: string): void {
    this.supplierService.getAll(true).subscribe({
      next: (res) => {
        if (res.success) {
          this.suppliers = res.data;
          if (selectedId) {
            this.request.supplierId = selectedId;
          } else if (!this.request.supplierId && this.suppliers.length > 0) {
            this.request.supplierId = this.suppliers[0].id;
          }
        }
      },
    });
  }

  loadArticles(selectedId?: string): void {
    this.articleService.getAll(undefined, true).subscribe({
      next: (res) => {
        if (res.success) {
          this.articles = res.data;
          if (selectedId) {
            this.item.articleId = selectedId;
            this.onArticleSelected();
          } else if (!this.item.articleId && this.articles.length > 0) {
            this.item.articleId = this.articles[0].id;
            this.onArticleSelected();
          }
        }
      },
    });
  }

  loadWarehouses(): void {
    this.warehouseService.getAll(true).subscribe({
      next: (res) => {
        if (res.success) {
          this.warehouses = res.data;
          if (this.warehouses.length > 0) {
            this.selectedWarehouseId = this.warehouses[0].id;
            this.onWarehouseChanged();
          }
        }
      },
    });
  }

  onWarehouseChanged(): void {
    if (!this.selectedWarehouseId) return;
    this.warehouseService.getRowDetails(this.selectedWarehouseId).subscribe({
      next: (res) => {
        if (res.success) {
          this.currentWarehouseRows = res.data;
          if (this.currentWarehouseRows.length > 0) {
            this.item.warehouseRowId = this.currentWarehouseRows[0].id;
          } else {
            this.item.warehouseRowId = '';
          }
        }
      },
    });
  }

  onArticleSelected(): void {
    const selected = this.articles.find((a) => a.id === this.item.articleId);
    if (selected && selected.unitPrice) {
      this.item.unitPrice = selected.unitPrice;
    }
  }

  onCodeScanned(scannedCode: string): void {
    this.showScanner = false;
    const found = this.articles.find(
      (a) =>
        (a.articleCode || a.code || '').toLowerCase() ===
        scannedCode.trim().toLowerCase(),
    );
    if (found) {
      this.item.articleId = found.id;
      this.onArticleSelected();
      this.toastService.info(`Article "${found.name}" scanné et sélectionné.`);
    } else {
      this.toastService.warning(
        `Article avec le code '${scannedCode}' non trouvé dans le catalogue. Vous pouvez le créer via "+ Nouvel Article".`,
      );
    }
  }

  // --- Multi-Item Staging Logic ---

  addStagedItem(): boolean {
    if (
      !this.item.articleId ||
      !this.item.batchNumber ||
      !this.item.expiryDate ||
      !this.item.warehouseRowId ||
      !this.item.quantity ||
      this.item.quantity <= 0
    ) {
      this.toastService.warning(
        'Veuillez renseigner l\'article, le numéro de lot, la quantité (> 0), la date de péremption et la rangée.',
      );
      return false;
    }

    const article = this.articles.find((a) => a.id === this.item.articleId);
    const warehouse = this.warehouses.find((w) => w.id === this.selectedWarehouseId);
    const row = this.currentWarehouseRows.find((r) => r.id === this.item.warehouseRowId);

    const staged: StagedEntryItem = {
      id: 'staged-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      articleId: this.item.articleId,
      articleName: article ? article.name : 'Article inconnu',
      articleCode: article ? (article.articleCode || article.code || '') : '',
      batchNumber: this.item.batchNumber.trim().toUpperCase(),
      quantity: Number(this.item.quantity),
      unitPrice: Number(this.item.unitPrice) || 0,
      expiryDate: this.item.expiryDate,
      warehouseRowId: this.item.warehouseRowId,
      warehouseName: warehouse ? warehouse.name : 'Entrepôt',
      rowName: row ? `${row.rowName} (${row.rowCode})` : 'Rangée',
    };

    this.stagedItems.push(staged);
    this.toastService.success(
      `Ligne ajoutée : ${staged.articleName} (Lot ${staged.batchNumber}, ${staged.quantity} unités).`,
    );

    // Reset line fields for the next article
    this.item.batchNumber = '';
    this.item.quantity = 10;
    return true;
  }

  removeStagedItem(id: string): void {
    this.stagedItems = this.stagedItems.filter((i) => i.id !== id);
    this.toastService.info('Ligne retirée de la réception.');
  }

  clearAllStaged(): void {
    this.stagedItems = [];
    this.toastService.info('Liste des articles vidée.');
  }

  // --- Quick Create Supplier ---

  supplierCodeManuallyEdited = false;

  generateCodeFromName(name: string): string {
    if (!name) return '';
    const normalized = name
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const first5 = normalized.slice(0, 5);
    return first5.toUpperCase().replace(/\s+/g, '-');
  }

  onSupplierNameInput(): void {
    if (!this.supplierCodeManuallyEdited) {
      this.newSupplier.code = this.generateCodeFromName(this.newSupplier.name);
    }
  }

  openCreateSupplierModal(): void {
    this.supplierCodeManuallyEdited = false;
    this.newSupplier = {
      code: '',
      name: '',
      contactPerson: '',
      email: '',
      phone: '',
      address: '',
      taxNumber: '',
      active: true,
    };
    this.showCreateSupplierModal = true;
  }

  saveNewSupplier(): void {
    if (!this.newSupplier.code?.trim() || !this.newSupplier.name?.trim()) {
      this.toastService.warning('Le code et le nom du fournisseur sont obligatoires.');
      return;
    }

    this.savingSupplier = true;
    this.supplierService.create(this.newSupplier).subscribe({
      next: (res) => {
        this.savingSupplier = false;
        if (res.success) {
          this.toastService.success(`Fournisseur "${res.data.name}" créé avec succès !`);
          this.showCreateSupplierModal = false;
          this.loadSuppliers(res.data.id);
        }
      },
      error: (err) => {
        this.savingSupplier = false;
        this.toastService.error(
          err.error?.message || 'Erreur lors de la création du fournisseur.',
        );
      },
    });
  }

  // --- Quick Create Article ---

  openCreateArticleModal(): void {
    this.newArticle = {
      articleCode: 'ART-' + (this.articles.length + 1).toString().padStart(4, '0'),
      name: '',
      reference: '',
      familyId: '',
      subFamilyId: '',
      unitOfMeasure: 'BOX',
      unitPrice: 0,
      minStock: 5,
      maxStock: 100,
      perishable: true,
      defaultPickingStrategy: 'FEFO',
      active: true,
      description: '',
    };
    this.modalFamilyId = '';
    this.modalSubFamilies = [];
    this.showCreateArticleModal = true;

    // Load active families
    this.familyService.getAll(true).subscribe({
      next: (res) => {
        if (res.success) {
          this.families = res.data;
          if (this.families.length > 0) {
            this.modalFamilyId = this.families[0].id;
            this.onModalFamilyChange();
          }
        }
      },
    });
  }

  onModalFamilyChange(): void {
    if (!this.modalFamilyId) {
      this.modalSubFamilies = [];
      this.newArticle.subFamilyId = '';
      return;
    }
    this.subFamilyService.getAll(this.modalFamilyId, true).subscribe({
      next: (res) => {
        if (res.success) {
          this.modalSubFamilies = res.data;
          if (this.modalSubFamilies.length > 0) {
            this.newArticle.subFamilyId = this.modalSubFamilies[0].id;
          } else {
            this.newArticle.subFamilyId = '';
          }
        }
      },
    });
  }

  onArticleModalScanned(code: string): void {
    this.showScannerForArticleModal = false;
    this.newArticle.articleCode = code.trim().toUpperCase();
    this.toastService.info(`Code scanné : ${code}`);
  }

  showScannerForSupplierModal = false;
  showScannerForBatch = false;
  showQrForBatch = false;
  qrBatchTitle = 'Nouveau Lot';
  qrBatchFamilyName = '';
  qrBatchSubFamilyName = '';
  showQrForSupplierModal = false;

  onSupplierModalScanned(code: string): void {
    this.showScannerForSupplierModal = false;
    this.newSupplier.code = code.trim().toUpperCase();
    this.supplierCodeManuallyEdited = true;
    this.toastService.info(`Code fournisseur scanné : ${code}`);
  }

  onBatchScanned(code: string): void {
    this.showScannerForBatch = false;
    this.item.batchNumber = code.trim().toUpperCase();
    this.toastService.info(`N° de Lot scanné : ${this.item.batchNumber}`);
  }

  openQrForBatch(): void {
    const art = this.articles.find((a) => a.id === this.item.articleId);
    this.qrBatchTitle = art ? art.name : 'Lot Réceptionné';
    this.qrBatchFamilyName = art?.familyName || '';
    this.qrBatchSubFamilyName = art?.subFamilyName || '';
    this.showQrForBatch = true;
  }

  onBatchQrGenerated(code: string): void {
    this.showQrForBatch = false;
    this.item.batchNumber = code.trim().toUpperCase();
  }

  onSupplierModalQrGenerated(code: string): void {
    this.showQrForSupplierModal = false;
    this.newSupplier.code = code;
    this.supplierCodeManuallyEdited = true;
  }

  saveNewArticle(): void {
    if (!this.newArticle.articleCode?.trim() || !this.newArticle.name?.trim()) {
      this.toastService.warning('Le code et le nom de l\'article sont obligatoires.');
      return;
    }

    this.newArticle.familyId = this.modalFamilyId || undefined;
    this.savingArticle = true;

    this.articleService.create(this.newArticle).subscribe({
      next: (res) => {
        this.savingArticle = false;
        if (res.success) {
          this.toastService.success(`Article "${res.data.name}" créé avec succès !`);
          this.showCreateArticleModal = false;
          this.loadArticles(res.data.id);
        }
      },
      error: (err) => {
        this.savingArticle = false;
        this.toastService.error(
          err.error?.message || 'Erreur lors de la création de l\'article.',
        );
      },
    });
  }

  loadEntries(): void {
    this.loadingEntries = true;
    this.movementService.getAllEntries().subscribe({
      next: (res) => {
        this.loadingEntries = false;
        if (res.success) this.entries = res.data;
      },
      error: () => {
        this.loadingEntries = false;
      },
    });
  }

  submitEntry(): void {
    if (!this.request.deliveryNoteNumber?.trim() || !this.request.supplierId) {
      this.toastService.warning(
        'Veuillez renseigner le N° de Bon de Livraison (BL) et sélectionner un fournisseur.',
      );
      return;
    }

    // If staged items list is empty, but user filled in current item fields, auto-stage it
    if (this.stagedItems.length === 0) {
      if (
        this.item.articleId &&
        this.item.batchNumber?.trim() &&
        this.item.expiryDate &&
        this.item.warehouseRowId &&
        this.item.quantity > 0
      ) {
        this.addStagedItem();
      } else {
        this.toastService.warning(
          'Veuillez ajouter au moins un article au Bon de Livraison via le bouton "Ajouter cette ligne".',
        );
        return;
      }
    }

    this.submitting = true;
    const payloadItems: StockEntryItemRequest[] = this.stagedItems.map((si) => ({
      articleId: si.articleId,
      productId: si.articleId,
      batchNumber: si.batchNumber,
      quantity: si.quantity,
      unitPrice: si.unitPrice,
      warehouseRowId: si.warehouseRowId,
      expiryDate: si.expiryDate,
    }));

    const payload: StockEntryRequest = {
      deliveryNoteNumber: this.request.deliveryNoteNumber.trim(),
      supplierId: this.request.supplierId,
      notes: this.request.notes,
      items: payloadItems,
    };

    this.movementService.createEntry(payload).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          const isTemp = res.data.isTemporary || res.data.status === 'PENDING';
          const itemsCount = res.data.items?.length || payloadItems.length;
          if (isTemp) {
            this.toastService.warning(
              `Réception BL ${res.data.deliveryNoteNumber || res.data.reference} (${itemsCount} article(s)) enregistrée à titre TEMPORAIRE (soumise à confirmation Admin sous 24h).`,
            );
          } else {
            this.toastService.success(
              `Réception BL ${res.data.deliveryNoteNumber || res.data.reference} (${itemsCount} article(s)) validée et enregistrée avec succès !`,
            );
          }
          this.request.deliveryNoteNumber = '';
          this.request.notes = '';
          this.stagedItems = [];
          this.item.batchNumber = '';
          this.loadEntries();
        }
      },
      error: (err) => {
        this.submitting = false;
        this.toastService.error(
          err.error?.message ||
            'Erreur lors de l’enregistrement de la réception.',
        );
      },
    });
  }
}
