import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { DashboardService } from '../../core/services/dashboard.service';
import { InventoryService } from '../../core/services/inventory.service';
import { BatchService } from '../../core/services/batch.service';
import { FamilyService } from '../../core/services/family.service';
import { SubFamilyService } from '../../core/services/sub-family.service';
import { ArticleService } from '../../core/services/article.service';
import { ApprovalService } from '../../core/services/approval.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { QrPdfService } from '../../core/services/qr-pdf.service';
import { DashboardStats, StockAlert } from '../../core/models/dashboard.model';
import { Batch } from '../../core/models/batch.model';
import { Family } from '../../core/models/family.model';
import { SubFamily } from '../../core/models/sub-family.model';
import {
  Article,
  ArticleRequest,
  UnitOfMeasure,
  PickingStrategy,
} from '../../core/models/article.model';
import { ApprovalRequestResponse } from '../../core/models/approval.model';
import { CodeScannerModalComponent } from '../../shared/components/code-scanner-modal.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    CodeScannerModalComponent,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">Tableau de Bord Laboratoire</h1>
        <p class="page-subtitle">
          Suivi des alertes critiques, approbations en attente et traçabilité
          des lots
        </p>
      </div>
      <div class="header-actions">
        @if (authService.isAdmin()) {
          <button
            class="btn btn-primary"
            (click)="openCreateArticleModal()"
            title="Ajouter un nouvel article au catalogue"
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
            Ajouter un Article
          </button>
        }
        <button
          class="btn btn-secondary"
          (click)="exportInventoryStatePdf()"
          [disabled]="exportingInventoryPdf"
          title="Extraire l'état actuel complet de l'inventaire en PDF"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          {{ exportingInventoryPdf ? 'Extraction...' : 'Extraire État Inventaire' }}
        </button>
        <a routerLink="/movements/entries" class="btn btn-secondary">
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
          Nouvelle Réception (BL)
        </a>
        <a routerLink="/movements/exits" class="btn btn-secondary">
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Nouvelle Sortie
        </a>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- SECTION : Visualisation Hiérarchique des Familles & Sous-Familles         -->
    <!-- ========================================================================= -->
    <div class="card mb-4 hierarchy-card">
      <div class="card-header hierarchy-header">
        <div class="hierarchy-title-area">
          <div class="hierarchy-badge-icon">
            <svg
              viewBox="0 0 24 24"
              width="22"
              fill="none"
              height="22"
              stroke="currentColor"
              stroke-width="2">
              <rect x="3" y="3" width="7" height="7" rx="1.5"></rect>
              <rect x="14" y="3" width="7" height="7" rx="1.5"></rect>
              <rect x="14" y="14" width="7" height="7" rx="1.5"></rect>
              <rect x="3" y="14" width="7" height="7" rx="1.5"></rect>
            </svg>
          </div>
          <div>
            <div class="card-title-with-badge">
              <h2 class="card-title">
                Visualisation des Familles & Sous-Familles
              </h2>
              <span class="badge badge-purple">{{ families.length }} Famille(s)</span>
              <span class="badge badge-info">{{ subFamilies.length }} Sous-Famille(s)</span>
            </div>
            <p class="text-xs text-muted"> Explorez le catalogue : cliquez sur une sous-famille pour afficher les articles associés, leurs stocks réels et leurs seuils.</p>
          </div>
        </div>
      </div>
    <!-- Filtre global par Famille Thérapeutique aligné à droite avant les KPIs -->
    <div class="filter-toolbar-right">
      <div class="family-filter-container">
        <label class="filter-label-inline">Famille :</label>
        <select
          class="form-select global-family-select"
          [(ngModel)]="selectedFamilyFilter"
          (ngModelChange)="applyGlobalFamilyFilter()"
        >
          <option value="ALL">Toutes les Familles</option>
          @for (fam of families; track fam.id) {
            <option [value]="fam.name">{{ fam.name }}</option>
          }
        </select>
      </div>
    </div>

      <!-- Families & Sub-Families Explorer Grid -->
      <div class="hierarchy-grid">
        @if (displayedFamilies.length === 0) {
          <div class="empty-state py-3">
            <p class="text-muted">
              Aucune famille disponible pour le filtre sélectionné.
            </p>
          </div>
        } @else {
          @for (fam of displayedFamilies; track fam.id) {
            <div class="family-block">
              <div class="family-block-header">
                <div class="family-info">
                  <span class="family-pill-code font-mono">{{ fam.code }}</span>
                  <strong class="family-name">{{ fam.name }}</strong>
                </div>
                <div class="family-meta-badges">
                  <span class="badge-sub-count">
                    {{ getSubFamiliesForFamily(fam.id).length }} sous-famille(s)
                  </span>
                  <span class="badge-art-count">
                    {{ getTotalArticlesForFamily(fam.id) }} article(s)
                  </span>
                </div>
              </div>

              <!-- Sub-Families Pills -->
              <div class="subfamilies-pills-list">
                @if (getSubFamiliesForFamily(fam.id).length === 0) {
                  <span class="text-xs text-muted italic"
                    >Aucune sous-famille configurée</span
                  >
                } @else {
                  @for (sf of getSubFamiliesForFamily(fam.id); track sf.id) {
                    <button
                      type="button"
                      class="subfamily-btn"
                      [class.active]="selectedSubFamily?.id === sf.id"
                      (click)="selectSubFamily(sf)"
                      [title]="
                        'Afficher les articles rattachés à la sous-famille ' +
                        sf.name
                      "
                    >
                      <div class="subfamily-btn-left">
                        <span class="sf-code font-mono">{{ sf.code }}</span>
                        <span class="sf-name">{{ sf.name }}</span>
                      </div>
                      <span
                        class="sf-article-badge"
                        [class.badge-has-articles]="(sf.articleCount || 0) > 0"
                      >
                        {{ sf.articleCount || 0 }} art.
                      </span>
                    </button>
                  }
                }
              </div>
            </div>
          }
        }
      </div>

      <!-- Detail View: Articles of Selected Sub-Family -->
      @if (selectedSubFamily) {
        <div class="subfamily-articles-panel animate-fade-in">
          <div class="articles-panel-header">
            <div class="articles-panel-title">
              <div class="panel-icon-circle">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="m7.5 4.27 9 5.15" />
                  <path
                    d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"
                  />
                  <path d="m3.3 7 8.7 5 8.7-5" />
                  <path d="M12 22V12" />
                </svg>
              </div>
              <div>
                <span
                  class="text-xs text-muted uppercase tracking-wider font-bold"
                  >Articles rattachés à la sous-famille</span
                >
                <div class="panel-main-name">
                  <strong>{{ selectedSubFamily.name }}</strong>
                  <span class="font-mono text-xs text-muted"
                    >({{ selectedSubFamily.code }})</span
                  >
                  <span class="badge badge-purple text-xs">{{
                    selectedSubFamily.familyName || 'Famille Parente'
                  }}</span>
                </div>
              </div>
            </div>
            <div class="panel-header-actions">
              @if (authService.isAdmin()) {
                <button
                  type="button"
                  class="btn btn-primary btn-xs"
                  (click)="openCreateArticleModal(selectedSubFamily)"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                  >
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Ajouter un Article
                </button>
              }
              <button
                type="button"
                class="btn btn-secondary btn-xs"
                (click)="exportSubFamilyInventoryPdf(selectedSubFamily)"
                [disabled]="exportingSubFamilyPdf || selectedSubFamilyArticles.length === 0"
                title="Extraire l'état actuel de l'inventaire pour cette sous-famille en PDF"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                {{ exportingSubFamilyPdf ? 'Extraction...' : 'Extraire État PDF' }}
              </button>
              <span class="badge badge-info"
                >{{ selectedSubFamilyArticles.length }} article(s)
                trouvé(s)</span
              >
              <button
                type="button"
                class="btn btn-secondary btn-xs"
                (click)="closeSelectedSubFamily()"
              >
                Fermer &times;
              </button>
            </div>
          </div>

          @if (loadingSubFamilyArticles) {
            <div class="articles-loading">
              <div class="spinner"></div>
              <span>Chargement des articles de la sous-famille...</span>
            </div>
          } @else if (selectedSubFamilyArticles.length === 0) {
            <div class="empty-articles-box">
              <svg
                viewBox="0 0 24 24"
                width="32"
                height="32"
                fill="none"
                stroke="#94a3b8"
                stroke-width="2"
              >
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              <p>
                Aucun article pharmaceutique n'est actuellement rattaché à «
                {{ selectedSubFamily.name }} ».
              </p>
              @if (authService.isAdmin()) {
                <button
                  (click)="openCreateArticleModal(selectedSubFamily)"
                  class="btn btn-primary btn-xs mt-2"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                  >
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Ajouter le Premier Article
                </button>
              } @else {
                <a routerLink="/products" class="btn btn-primary btn-xs mt-2">
                  Gérer les articles dans le Catalogue
                </a>
              }
            </div>
          } @else {
            <div class="table-responsive articles-sub-table">
              <table class="table">
                <thead>
                  <tr>
                    <th>Code Article</th>
                    <th>Désignation & Réf</th>
                    <th>Stock Physique</th>
                    <th>Seuils Min / Max</th>
                    <th>Prix Unitaire</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  @for (art of selectedSubFamilyArticles; track art.id) {
                    <tr>
                      <td>
                        <span class="font-mono font-bold">{{
                          art.articleCode || art.code
                        }}</span>
                      </td>
                      <td>
                        <div class="font-bold">{{ art.name }}</div>
                        @if (art.reference) {
                          <div class="text-xs text-muted">
                            Réf: {{ art.reference }}
                          </div>
                        }
                      </td>
                      <td>
                        <span
                          class="badge"
                          [ngClass]="
                            art.isLowStock
                              ? 'badge-danger'
                              : art.isOverStock
                                ? 'badge-warning'
                                : 'badge-success'
                          "
                        >
                          {{ art.currentStock | number: '1.0-3' }}
                          {{ art.unitOfMeasure }}
                        </span>
                        @if (art.isLowStock) {
                          <span class="text-xs text-danger font-bold ml-1"
                            >Rupture</span
                          >
                        }
                      </td>
                      <td>
                        <div class="stock-limits-small">
                          <span class="limit-tag-sm min"
                            >Min: {{ art.minStock }}</span
                          >
                          <span class="limit-tag-sm max"
                            >Max: {{ art.maxStock }}</span
                          >
                        </div>
                      </td>
                      <td>
                        <strong class="text-primary"
                          >{{
                            art.unitPrice
                              ? (art.unitPrice | number: '1.2-2')
                              : '0.00'
                          }}
                          DH</strong
                        >
                      </td>
                      <td>
                        <span
                          class="badge"
                          [ngClass]="
                            art.active ? 'badge-success' : 'badge-danger'
                          "
                        >
                          {{ art.active ? 'ACTIF' : 'INACTIF' }}
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      }
    </div>
    <!-- KPI Metric Cards (2 Cartes Interactives avec Modales) -->
    <div class="kpi-grid">
      <!-- 1. Alertes Seuil Minimum (Cliquable - Ouvre la modale) -->
      <div
        class="kpi-card clickable-kpi"
        [class.highlight-danger]="filteredLowStockAlerts.length > 0"
        [class.kpi-active]="showLowStockModal"
        (click)="showLowStockModal = true"
        title="Cliquer pour afficher la carte des articles en rupture"
      >
        <div class="kpi-icon icon-amber">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"
            />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>
        <div class="kpi-content">
          <span class="kpi-label">Alertes Seuil Minimum</span>
          <span class="kpi-value text-amber">{{
            filteredLowStockAlerts.length
          }}</span>
          <span class="kpi-sub text-clickable">
            ▼ Cliquer pour afficher la carte
          </span>
        </div>
      </div>

      <!-- 2. Péremptions Proches (< 30j) (Cliquable - Ouvre la modale) -->
      <div
        class="kpi-card clickable-kpi"
        [class.highlight-danger]="filteredExpiringBatches.length > 0"
        [class.kpi-active]="showExpiringModal"
        (click)="showExpiringModal = true"
        title="Cliquer pour afficher la carte des lots proches de péremption"
      >
        <div class="kpi-icon icon-rose">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>
        <div class="kpi-content">
          <span class="kpi-label">Péremptions (< 30j & Périmés)</span>
          <span class="kpi-value text-rose">{{
            filteredExpiringBatches.length
          }}</span>
          <span class="kpi-sub">
            <strong class="text-danger">{{ filteredExpiredBatches.length }} déjà périmé(s)</strong> · <span class="text-clickable">▼ Cliquer pour consulter</span>
          </span>
        </div>
      </div>
    </div>

    <!-- SECTION : Demandes et Approbations en Attente (Double Contrôle 4-Yeux) -->
    <div class="card mb-4 approvals-card">
      <div class="card-header">
        <div>
          <div class="card-title-with-badge">
            <h2 class="card-title">
              Demandes et Approbations en Attente (Double Contrôle 4-Yeux)
            </h2>
            @if (pendingApprovals.length > 0) {
              <span class="badge badge-warning"
                >{{ pendingApprovals.length }} en attente</span
              >
            }
          </div>
          <p class="text-xs text-muted">
            Opérations initiées par les adjoints nécessitant la validation d'un
            Administrateur avant expiration (24h)
          </p>
        </div>
        <div class="header-actions">
          <a routerLink="/approvals" class="btn btn-secondary btn-sm"
            >Consulter le Registre Complet</a
          >
        </div>
      </div>

      @if (pendingApprovals.length === 0) {
        <div class="empty-state">
          <svg
            viewBox="0 0 24 24"
            width="36"
            height="36"
            fill="none"
            stroke="#10b981"
            stroke-width="2"
          >
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <p>
            Toutes les demandes ont été traitées. Aucune approbation en attente
            actuellement.
          </p>
        </div>
      } @else {
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Type d'Opération</th>
                <th>Objet & Détails</th>
                <th>Demandé par</th>
                <th>Délai Restant</th>
                <th *ngIf="canReview()">Actions Rapides</th>
              </tr>
            </thead>
            <tbody>
              @for (req of pendingApprovals; track req.id) {
                <tr>
                  <td>
                    <span
                      class="badge"
                      [ngClass]="getBadgeClass(req.requestType)"
                    >
                      {{ getRequestTypeLabel(req.requestType) }}
                    </span>
                  </td>
                  <td>
                    <div class="font-bold">{{ req.title }}</div>
                    <div class="text-xs text-muted">{{ req.description }}</div>
                  </td>
                  <td>
                    <div class="font-bold">{{ req.requestedByName }}</div>
                    <div class="text-xs text-muted">
                      &#64;{{ req.requestedByUsername }}
                    </div>
                  </td>
                  <td>
                    <span class="text-amber font-mono font-bold">{{
                      getTimeRemaining(req.expiresAt)
                    }}</span>
                    <div class="text-xs text-muted">
                      Expire le {{ req.expiresAt | date: 'dd/MM/yyyy HH:mm' }}
                    </div>
                  </td>
                  <td *ngIf="canReview()">
                    <div class="table-actions">
                      <button
                        class="btn btn-success btn-xs"
                        (click)="quickApprove(req)"
                        [disabled]="actionLoading"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          width="14"
                          height="14"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        Valider
                      </button>
                      <button
                        class="btn btn-danger btn-xs"
                        (click)="quickReject(req)"
                        [disabled]="actionLoading"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          width="14"
                          height="14"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                        >
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                        Refuser
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <!-- ========================================================================= -->
    <!-- MODAL 1 : Articles en Rupture Critique (Backdrop Modal Dialog)            -->
    <!-- ========================================================================= -->
    @if (showLowStockModal) {
      <div class="modal-backdrop" (click)="showLowStockModal = false">
        <div class="modal-card modal-xl" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <div class="modal-title-with-badge">
                <h2 class="modal-title">
                  Articles en Rupture Critique (Sous Seuil Minimum)
                </h2>
                <span class="badge badge-danger"
                  >{{ filteredLowStockAlerts.length }} article(s)</span
                >
              </div>
              <p class="modal-subtitle">
                Filtre Famille Actif :
                <strong>{{
                  selectedFamilyFilter === 'ALL'
                    ? 'Toutes les familles'
                    : selectedFamilyFilter
                }}</strong>
              </p>
            </div>
            <div class="modal-header-actions">
              <button
                class="btn btn-danger btn-sm"
                (click)="exportLowStockPdf()"
                [disabled]="filteredLowStockAlerts.length === 0"
                title="Exporter uniquement les articles affichés"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path
                    d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
                  />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
                Exporter Rapport PDF
              </button>
              <button
                class="close-btn"
                (click)="showLowStockModal = false"
                title="Fermer la fenêtre"
              >
                &times;
              </button>
            </div>
          </div>

          <div class="modal-body-scroll">
            @if (filteredLowStockAlerts.length === 0) {
              <div class="empty-state">
                <svg
                  viewBox="0 0 24 24"
                  width="48"
                  height="48"
                  fill="none"
                  stroke="#10b981"
                  stroke-width="2"
                >
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <p class="font-bold">
                  Aucun article en rupture critique pour cette famille.
                </p>
                <p class="text-xs text-muted">
                  Tous les stocks respectent le seuil de sécurité minimum.
                </p>
              </div>
            } @else {
              <div class="table-responsive">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Article Pharmaceutique</th>
                      <th>Famille</th>
                      <th>Emplacement</th>
                      <th style="text-align: right;">Stock Actuel</th>
                      <th style="text-align: right;">Seuil Min</th>
                      <th style="text-align: right;">Déficit</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (
                      item of filteredLowStockAlerts;
                      track item.productId
                    ) {
                      <tr>
                        <td>
                          <span class="font-mono font-bold text-muted">{{
                            item.productCode
                          }}</span>
                        </td>
                        <td>
                          <div class="font-bold product-name">
                            {{ item.productName }}
                          </div>
                        </td>
                        <td>
                          <span class="badge badge-info">{{
                            item.familyName || 'Général'
                          }}</span>
                        </td>
                        <td>
                          <div class="warehouse-badge">
                            {{ item.warehouseName }}
                          </div>
                          <div class="text-xs text-muted mt-1">
                            {{ item.rowLocation }}
                          </div>
                        </td>
                        <td style="text-align: right;">
                          <span class="badge badge-danger font-mono font-bold"
                            >{{ item.currentStock }}
                            {{ item.unitOfMeasure }}</span
                          >
                        </td>
                        <td style="text-align: right;" class="font-mono">
                          {{ item.minStockThreshold }} {{ item.unitOfMeasure }}
                        </td>
                        <td style="text-align: right;">
                          <span class="text-danger font-bold font-mono"
                            >-{{ item.deficit }} {{ item.unitOfMeasure }}</span
                          >
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-secondary"
              (click)="showLowStockModal = false"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    }

    <!-- ========================================================================= -->
    <!-- MODAL 2 : Lots Proches de Péremption (Backdrop Modal Dialog)              -->
    <!-- ========================================================================= -->
    @if (showExpiringModal) {
      <div class="modal-backdrop" (click)="showExpiringModal = false">
        <div class="modal-card modal-xl" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <div class="modal-title-with-badge">
                <h2 class="modal-title">
                  Lots Proches de Péremption & Lots Déjà Périmés
                </h2>
                <span class="badge badge-warning"
                  >{{ filteredExpiringBatches.length }} &lt; 30j</span
                >
                <span class="badge badge-danger"
                  >{{ filteredExpiredBatches.length }} périmé(s)</span
                >
              </div>
              <p class="modal-subtitle">
                Filtre Famille Actif :
                <strong>{{
                  selectedFamilyFilter === 'ALL'
                    ? 'Toutes les familles'
                    : selectedFamilyFilter
                }}</strong>
                (Règle FEFO)
              </p>
            </div>
            <div class="modal-header-actions">
              <button
                class="close-btn"
                (click)="showExpiringModal = false"
                title="Fermer la fenêtre"
              >
                &times;
              </button>
            </div>
          </div>

          <!-- Onglets : Péremptions proches (< 30j) vs Déjà Périmés -->
          <div class="expiring-tabs">
            <button
              type="button"
              class="expiring-tab-btn"
              [class.active]="expiringModalTab === 'EXPIRING'"
              (click)="expiringModalTab = 'EXPIRING'"
            >
              Péremptions Proches (&lt; 30j)
              <span class="badge badge-warning">{{ filteredExpiringBatches.length }}</span>
            </button>
            <button
              type="button"
              class="expiring-tab-btn"
              [class.active]="expiringModalTab === 'EXPIRED'"
              (click)="expiringModalTab = 'EXPIRED'"
            >
              Déjà Périmés
              <span class="badge badge-danger">{{ filteredExpiredBatches.length }}</span>
            </button>
          </div>

          <div class="modal-body-scroll">
            @if (expiringModalTab === 'EXPIRING') {
              @if (filteredExpiringBatches.length === 0) {
                <div class="empty-state">
                  <svg
                    viewBox="0 0 24 24"
                    width="48"
                    height="48"
                    fill="none"
                    stroke="#10b981"
                    stroke-width="2"
                  >
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  <p class="font-bold">
                    Aucun lot ne périme dans les 30 prochains jours pour cette
                    famille.
                  </p>
                  <p class="text-xs text-muted">
                    La rotation des stocks et la traçabilité des lots sont
                    conformes.
                  </p>
                </div>
              } @else {
                <div class="table-responsive">
                  <table class="table">
                    <thead>
                      <tr>
                        <th>N° de Lot</th>
                        <th>Article</th>
                        <th>Famille</th>
                        <th>Emplacement</th>
                        <th>Date Péremption</th>
                        <th>Quantité Restante</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (batch of filteredExpiringBatches; track batch.id) {
                        <tr>
                          <td>
                            <span class="font-mono font-bold">{{
                              batch.batchNumber
                            }}</span>
                          </td>
                          <td>
                            <div class="font-bold">
                              {{ batch.productName || batch.articleName }}
                            </div>
                            <div class="text-xs text-muted">
                              {{ batch.productCode || batch.articleCode }}
                            </div>
                          </td>
                          <td>
                            <span class="badge badge-info">{{
                              batch.familyName ||
                                getArticleFamily(
                                  batch.productId || batch.articleId
                                ) ||
                                'Général'
                            }}</span>
                          </td>
                          <td>
                            <span class="badge badge-secondary">{{
                              batch.storageLocation || 'Zone Principale'
                            }}</span>
                          </td>
                          <td>
                            <span class="text-danger font-bold font-mono">{{
                              batch.expiryDate
                            }}</span>
                            <div class="text-xs text-muted font-bold">
                              dans {{ batch.daysUntilExpiry }} jours
                            </div>
                          </td>
                          <td class="font-mono font-bold">
                            {{ batch.currentQuantity }} unités
                          </td>
                          <td>
                            <span class="badge badge-warning">PÉRIMANT</span>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            } @else {
              @if (filteredExpiredBatches.length === 0) {
                <div class="empty-state">
                  <svg
                    viewBox="0 0 24 24"
                    width="48"
                    height="48"
                    fill="none"
                    stroke="#10b981"
                    stroke-width="2"
                  >
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  <p class="font-bold">
                    Aucun lot déjà périmé en stock pour cette famille.
                  </p>
                </div>
              } @else {
                <div class="table-responsive">
                  <table class="table">
                    <thead>
                      <tr>
                        <th>N° de Lot</th>
                        <th>Article</th>
                        <th>Famille</th>
                        <th>Emplacement</th>
                        <th>Date Péremption</th>
                        <th>Quantité en Stock</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (batch of filteredExpiredBatches; track batch.id) {
                        <tr class="row-expired">
                          <td>
                            <span class="font-mono font-bold">{{
                              batch.batchNumber
                            }}</span>
                          </td>
                          <td>
                            <div class="font-bold">
                              {{ batch.productName || batch.articleName }}
                            </div>
                            <div class="text-xs text-muted">
                              {{ batch.productCode || batch.articleCode }}
                            </div>
                          </td>
                          <td>
                            <span class="badge badge-info">{{
                              batch.familyName ||
                                getArticleFamily(
                                  batch.productId || batch.articleId
                                ) ||
                                'Général'
                            }}</span>
                          </td>
                          <td>
                            <span class="badge badge-secondary">{{
                              batch.storageLocation || 'Zone Principale'
                            }}</span>
                          </td>
                          <td>
                            <span class="text-danger font-bold font-mono">{{
                              batch.expiryDate
                            }}</span>
                            <div class="text-xs text-danger font-bold">
                              périmé depuis {{ batch.daysUntilExpiry < 0 ? -batch.daysUntilExpiry : batch.daysUntilExpiry }} jour(s)
                            </div>
                          </td>
                          <td class="font-mono font-bold text-danger">
                            {{ batch.currentQuantity }} unités
                          </td>
                          <td>
                            <span class="badge badge-danger">PÉRIMÉ</span>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            }
          </div>

          <div class="modal-footer">
            <a
              routerLink="/batches"
              (click)="showExpiringModal = false"
              class="btn btn-secondary"
            >
              Gérer dans Lots & Péremptions
            </a>
            <button
              type="button"
              class="btn btn-primary"
              (click)="showExpiringModal = false"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Article Create Modal for Admin & Super Admin -->
    @if (showArticleModal) {
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">
              Ajouter un Nouvel Article Pharmaceutique
            </h2>
            <button class="close-btn" (click)="closeArticleModal()">
              &times;
            </button>
          </div>

          <form (ngSubmit)="saveArticle()">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label"
                  >Code Article (Code-barres / QR) *</label
                >
                <div class="input-with-scan">
                  <input
                    type="text"
                    class="form-control"
                    [(ngModel)]="newArticleRequest.articleCode"
                    name="modalArtCode"
                    placeholder="Ex: 6111242000018"
                    required
                  />
                  <button
                    type="button"
                    class="btn btn-secondary"
                    (click)="showScannerForArticle = true"
                  >
                    Scanner
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label"
                  >Référence Laboratoire / Fournisseur</label
                >
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="newArticleRequest.reference"
                  name="modalArtReference"
                  placeholder="Ex: REF-AMX-500G"
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Désignation de l'Article *</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="newArticleRequest.name"
                name="modalArtName"
                placeholder="Ex: Amoxicilline 500mg Gélules"
                required
              />
            </div>

            <!-- Cascading Dropdowns: Famille -> Sous-Famille -->
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Famille Parente</label>
                <select
                  class="form-control"
                  [(ngModel)]="articleModalFamilyId"
                  name="modalArtFamilyId"
                  (change)="onArticleModalFamilyChange()"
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
                  [(ngModel)]="newArticleRequest.subFamilyId"
                  name="modalArtSubFamilyId"
                  required
                >
                  <option value="" disabled>
                    Sélectionner une sous-famille
                  </option>
                  @for (sf of articleModalSubFamilies; track sf.id) {
                    <option [value]="sf.id">
                      {{ sf.name }} ({{ sf.code }})
                    </option>
                  }
                </select>
                @if (
                  articleModalSubFamilies.length === 0 && articleModalFamilyId
                ) {
                  <div class="text-xs text-danger mt-1">
                    Aucune sous-famille dans cette famille. Veuillez d'abord
                    créer une sous-famille.
                  </div>
                }
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Unité de Mesure *</label>
                <select
                  class="form-control"
                  [(ngModel)]="newArticleRequest.unitOfMeasure"
                  name="modalArtUnit"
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
                    [(ngModel)]="newArticleRequest.unitPrice"
                    name="modalArtPrice"
                    placeholder="0.00"
                  />
                  <span class="currency-tag">DH</span>
                </div>
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Seuil Min (Alerte Sécurité)</label>
                <input
                  type="number"
                  step="0.001"
                  class="form-control"
                  [(ngModel)]="newArticleRequest.minStock"
                  name="modalArtMinStock"
                  min="0"
                  required
                />
              </div>

              <div class="form-group">
                <label class="form-label">Seuil Max (Plafond Réassort)</label>
                <input
                  type="number"
                  step="0.001"
                  class="form-control"
                  [(ngModel)]="newArticleRequest.maxStock"
                  name="modalArtMaxStock"
                  min="0"
                />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Nature du Produit *</label>
                <select
                  class="form-control"
                  [(ngModel)]="newArticleRequest.perishable"
                  name="modalArtPerishable"
                >
                  <option [ngValue]="true">
                    Périssable (Médicament, Réactif chimique avec DLUO)
                  </option>
                  <option [ngValue]="false">
                    Non-Périssable (Verrerie, Plastique, Matériel)
                  </option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Stratégie de Sortie *</label>
                <select
                  class="form-control"
                  [(ngModel)]="newArticleRequest.defaultPickingStrategy"
                  name="modalArtPickingStrategy"
                >
                  <option value="FEFO">
                    FEFO (Premier Périmé, Premier Sorti - Médicaments)
                  </option>
                  <option value="FIFO">
                    FIFO (Premier Entré, Premier Sorti - Matériel)
                  </option>
                  <option value="SINGLE_BATCH">
                    Mono-Lot (Anti-Morcellement)
                  </option>
                  <option value="CLEAN_SWEEP">
                    Vidange d'Entames (Épuisement des Reliquats)
                  </option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Description / Remarques</label>
              <textarea
                class="form-control"
                rows="2"
                [(ngModel)]="newArticleRequest.description"
                name="modalArtDescription"
              ></textarea>
            </div>

            <div class="modal-footer">
              <button
                type="button"
                class="btn btn-secondary"
                (click)="closeArticleModal()"
              >
                Annuler
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="
                  savingArticle ||
                  !newArticleRequest.subFamilyId ||
                  !newArticleRequest.name
                "
              >
                @if (savingArticle) {
                  Enregistrement...
                } @else {
                  Enregistrer l'Article
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Barcode Scanner Modal for Article Creation -->
    @if (showScannerForArticle) {
      <app-code-scanner-modal
        (codeScanned)="onArticleCodeScanned($event)"
        (closed)="showScannerForArticle = false"
      ></app-code-scanner-modal>
    }
  `,
  styles: [
    `
      .header-actions {
        display: flex;
        gap: 12px;
        align-items: center;
        flex-wrap: wrap;
      }
      .filter-toolbar-right {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        margin-bottom: 16px;
        width: 100%;
      }
      .family-filter-container {
        display: flex;
        align-items: center;
        gap: 8px;
        background: #ffffff;
        padding: 4px 10px;
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-sm);
      }
      .filter-label-inline {
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--text-muted);
        white-space: nowrap;
      }
      .global-family-select {
        height: 34px;
        padding: 4px 10px;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        font-size: 0.875rem;
        font-weight: 500;
        color: #0f172a;
        background-color: #f8fafc;
        min-width: 180px;
        cursor: pointer;
      }
      .global-family-select:focus {
        outline: none;
        border-color: var(--primary);
        background-color: #ffffff;
      }
      .kpi-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 20px;
        margin-bottom: 24px;
      }
      .kpi-card {
        background: #ffffff;
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        padding: 20px;
        display: flex;
        align-items: center;
        gap: 16px;
        box-shadow: var(--shadow-sm);
        transition: all 0.2s ease;
      }
      .clickable-kpi {
        cursor: pointer;
      }
      .clickable-kpi:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        border-color: #f59e0b;
      }
      .kpi-active {
        border-color: #f59e0b !important;
        background: #fffbeb !important;
        box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.3) !important;
      }
      .highlight-warning {
        border-left: 4px solid #f59e0b;
      }
      .highlight-danger {
        border-left: 4px solid #ef4444;
      }
      .text-clickable {
        color: #0284c7;
        font-weight: 600;
        margin-top: 4px;
      }
      .kpi-icon {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .icon-blue {
        background-color: var(--info-bg);
        color: var(--info-text);
      }
      .icon-amber {
        background-color: var(--warning-bg);
        color: var(--warning-text);
      }
      .icon-rose {
        background-color: var(--danger-bg);
        color: var(--danger-text);
      }
      .kpi-content {
        display: flex;
        flex-direction: column;
      }
      .kpi-label {
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.025em;
      }
      .kpi-value {
        font-size: 1.625rem;
        font-weight: 700;
        color: var(--text-main);
        line-height: 1.2;
        margin: 2px 0;
      }
      .kpi-sub {
        font-size: 0.75rem;
        color: var(--text-muted);
      }
      .text-amber {
        color: #d97706;
      }
      .text-rose {
        color: #e11d48;
      }
      .text-danger {
        color: #dc2626;
      }
      .mb-4 {
        margin-bottom: 24px;
      }

      /* Modal Backdrop Dialog Styles */
      .modal-xl {
        max-width: 1000px;
        width: 95%;
      }
      .modal-title-with-badge {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .modal-subtitle {
        font-size: 0.8125rem;
        color: var(--text-muted);
        margin-top: 4px;
      }
      .modal-header-actions {
        display: flex;
        align-items: center;
        gap: 14px;
      }
      .expiring-tabs {
        display: flex;
        gap: 8px;
        margin-top: 10px;
        flex-wrap: wrap;
      }
      .expiring-tab-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 7px 14px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #475569;
        font-size: 0.8125rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .expiring-tab-btn:hover {
        background: #f1f5f9;
      }
      .expiring-tab-btn.active {
        background: #0f172a;
        color: #ffffff;
        border-color: #0f172a;
      }
      .row-expired {
        background-color: #fef2f2;
      }
      .modal-body-scroll {
        max-height: 65vh;
        overflow-y: auto;
        margin: 12px 0 16px;
        border-top: 1px solid var(--border-color);
        border-bottom: 1px solid var(--border-color);
        padding: 12px 0;
      }

      .card-title-with-badge {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .product-name {
        color: var(--text-main);
        font-size: 0.9375rem;
      }
      .warehouse-badge {
        display: inline-block;
        background: #e0f2fe;
        color: #0369a1;
        padding: 2px 8px;
        border-radius: 4px;
        font-size: 0.75rem;
        font-weight: 600;
      }

      /* Approvals Widget */
      .btn-xs {
        padding: 4px 8px;
        font-size: 0.75rem;
        border-radius: 4px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .table-actions {
        display: flex;
        gap: 6px;
      }
      .empty-state {
        padding: 36px 20px;
        text-align: center;
        color: var(--text-muted);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }
      .font-bold {
        font-weight: 600;
      }
      .font-mono {
        font-family: monospace;
      }
      .text-xs {
        font-size: 0.75rem;
      }
      .text-muted {
        color: var(--text-muted);
      }
      .mt-1 {
        margin-top: 4px;
      }

      @media (max-width: 768px) {
        .modal-xl {
          width: 100% !important;
          max-width: 100% !important;
          border-radius: 16px 16px 0 0 !important;
          padding: 18px 14px !important;
        }
        .modal-header-actions {
          width: 100%;
          justify-content: space-between;
        }
        .modal-title-with-badge {
          flex-direction: column;
          align-items: flex-start;
          gap: 6px;
        }
        .kpi-grid {
          grid-template-columns: 1fr;
          gap: 12px;
        }
        .table-actions {
          flex-direction: column;
          gap: 4px;
        }
        .filter-toolbar-right {
          justify-content: stretch;
        }
        .filter-toolbar-right .family-filter-container {
          width: 100%;
          justify-content: space-between;
        }
        .filter-toolbar-right .global-family-select {
          flex: 1;
        }
        .hierarchy-grid {
          grid-template-columns: 1fr !important;
          padding: 12px !important;
        }
        .articles-panel-header {
          flex-direction: column;
          align-items: flex-start;
        }
        .panel-header-actions {
          width: 100%;
          justify-content: space-between;
        }
        .grid-2 {
          grid-template-columns: 1fr !important;
          gap: 12px !important;
        }
      }

      /* Hierarchy Families & Sub-Families Explorer Card */
      .hierarchy-card {
        background: #ffffff;
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-sm);
        overflow: hidden;
        margin-bottom: 24px;
      }
      .hierarchy-header {
        padding: 16px 20px;
        border-bottom: 1px solid var(--border-color);
        background: #ffffff;
      }
      .hierarchy-title-area {
        display: flex;
        align-items: center;
        gap: 14px;
      }
      .hierarchy-badge-icon {
        width: 44px;
        height: 44px;
        border-radius: 10px;
        background: #f3e8ff;
        color: #7e22ce;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .hierarchy-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
        gap: 16px;
        padding: 16px 20px;
        background: #fafafa;
      }
      .family-block {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 14px 16px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
        display: flex;
        flex-direction: column;
        gap: 10px;
        transition: all 0.2s ease;
      }
      .family-block:hover {
        border-color: #cbd5e1;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
      }
      .family-block-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-bottom: 8px;
        border-bottom: 1px dashed #e2e8f0;
        flex-wrap: wrap;
        gap: 6px;
      }
      .family-info {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .family-pill-code {
        font-size: 0.6875rem;
        background: #e2e8f0;
        color: #334155;
        padding: 2px 6px;
        border-radius: 4px;
        font-weight: 700;
      }
      .family-name {
        font-size: 0.9375rem;
        color: #0f172a;
      }
      .family-meta-badges {
        display: flex;
        gap: 6px;
      }
      .badge-sub-count {
        font-size: 0.6875rem;
        font-weight: 600;
        color: #0369a1;
        background: #e0f2fe;
        padding: 2px 6px;
        border-radius: 4px;
      }
      .badge-art-count {
        font-size: 0.6875rem;
        font-weight: 600;
        color: #7e22ce;
        background: #f3e8ff;
        padding: 2px 6px;
        border-radius: 4px;
      }
      .subfamilies-pills-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .subfamily-btn {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        padding: 7px 12px;
        cursor: pointer;
        text-align: left;
        transition: all 0.15s ease;
        width: 100%;
      }
      .subfamily-btn:hover {
        background: #f0fdfa;
        border-color: #0d9488;
        transform: translateY(-1px);
      }
      .subfamily-btn.active {
        background: #f0fdfa !important;
        border-color: #0d9488 !important;
        box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.25) !important;
      }
      .subfamily-btn-left {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .sf-code {
        font-size: 0.6875rem;
        font-weight: 700;
        color: #64748b;
      }
      .sf-name {
        font-size: 0.8125rem;
        font-weight: 600;
        color: #1e293b;
      }
      .sf-article-badge {
        font-size: 0.6875rem;
        padding: 2px 6px;
        border-radius: 4px;
        background: #f1f5f9;
        color: #64748b;
        font-weight: 600;
        white-space: nowrap;
      }
      .sf-article-badge.badge-has-articles {
        background: #dcfce7;
        color: #15803d;
      }

      /* Sub-Family Articles Detail Panel */
      .subfamily-articles-panel {
        margin: 0 20px 20px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-left: 4px solid var(--primary);
        border-radius: 8px;
        overflow: hidden;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
        animation: fadeIn 0.2s ease;
      }
      @keyframes fadeIn {
        from {
          opacity: 0;
          transform: translateY(-4px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      .articles-panel-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 18px;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        flex-wrap: wrap;
        gap: 10px;
      }
      .articles-panel-title {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .panel-icon-circle {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: #ccfbf1;
        color: var(--primary);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .panel-main-name {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .panel-header-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .articles-sub-table {
        margin-bottom: 0;
      }
      .articles-sub-table th {
        padding: 10px 14px;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .articles-sub-table td {
        padding: 10px 14px;
        vertical-align: middle;
      }
      .stock-limits-small {
        display: flex;
        gap: 4px;
        font-size: 0.6875rem;
      }
      .limit-tag-sm {
        padding: 1px 5px;
        border-radius: 3px;
        font-weight: 600;
      }
      .limit-tag-sm.min {
        background: #fef3c7;
        color: #92400e;
      }
      .limit-tag-sm.max {
        background: #e0f2fe;
        color: #0369a1;
      }
      .articles-loading {
        padding: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        color: var(--text-muted);
        font-size: 0.875rem;
      }
      .empty-articles-box {
        padding: 24px;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        color: var(--text-muted);
        font-size: 0.875rem;
      }
      .spinner {
        width: 18px;
        height: 18px;
        border: 2px solid #e2e8f0;
        border-top-color: var(--primary);
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
      .text-primary {
        color: var(--primary);
      }
      .ml-1 {
        margin-left: 4px;
      }
      .tracking-wider {
        letter-spacing: 0.05em;
      }
      .uppercase {
        text-transform: uppercase;
      }
      .italic {
        font-style: italic;
      }
      .input-with-scan {
        display: flex;
        gap: 8px;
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
      .grid-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
    `,
  ],
})
export class DashboardComponent implements OnInit {
  stats: DashboardStats | null = null;
  families: Family[] = [];

  // Hierarchy Explorer: Sub-Families and Articles
  subFamilies: SubFamily[] = [];
  subFamiliesByFamilyId: { [familyId: string]: SubFamily[] } = {};
  selectedSubFamily: SubFamily | null = null;
  selectedSubFamilyArticles: Article[] = [];
  loadingSubFamilyArticles = false;

  lowStockAlerts: StockAlert[] = [];
  filteredLowStockAlerts: StockAlert[] = [];

  expiringBatches: Batch[] = [];
  filteredExpiringBatches: Batch[] = [];

  expiredBatches: Batch[] = [];
  filteredExpiredBatches: Batch[] = [];
  expiringModalTab: 'EXPIRING' | 'EXPIRED' = 'EXPIRING';

  selectedFamilyFilter: string = 'ALL';

  // Backdrop Modals State
  showLowStockModal = false;
  showExpiringModal = false;

  // Article Creation Modal
  showArticleModal = false;
  showScannerForArticle = false;
  savingArticle = false;
  articleModalFamilyId = '';
  articleModalSubFamilies: SubFamily[] = [];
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
  newArticleRequest: ArticleRequest = this.getEmptyArticleRequest();

  pendingApprovals: ApprovalRequestResponse[] = [];
  downloading = false;
  actionLoading = false;

  constructor(
    private dashboardService: DashboardService,
    private inventoryService: InventoryService,
    private batchService: BatchService,
    private familyService: FamilyService,
    private subFamilyService: SubFamilyService,
    private articleService: ArticleService,
    private approvalService: ApprovalService,
    public authService: AuthService,
    private toastService: ToastService,
    private confirmDialogService: ConfirmDialogService,
    private qrPdfService: QrPdfService,
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.familyService.getAll(true).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.families = res.data;
        }
      },
    });

    this.loadSubFamilies();

    this.dashboardService.getStats().subscribe({
      next: (res) => {
        if (res.success) this.stats = res.data;
      },
    });

    this.inventoryService.getLowStockAlerts().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.lowStockAlerts = res.data;
          this.applyGlobalFamilyFilter();
        }
      },
    });

    this.batchService.getExpiring(30).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.expiringBatches = res.data;
          this.applyGlobalFamilyFilter();
        }
      },
    });

    this.batchService.getExpired().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.expiredBatches = res.data;
          this.applyGlobalFamilyFilter();
        }
      },
    });

    this.loadPendingApprovals();
  }

  loadPendingApprovals(): void {
    this.approvalService.getPending().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.pendingApprovals = res.data;
        }
      },
    });
  }

  loadSubFamilies(): void {
    this.subFamilyService.getAll(undefined, true).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.subFamilies = res.data;
          const map: { [familyId: string]: SubFamily[] } = {};
          for (const sf of res.data) {
            if (!map[sf.familyId]) {
              map[sf.familyId] = [];
            }
            map[sf.familyId].push(sf);
          }
          this.subFamiliesByFamilyId = map;
        }
      },
    });
  }

  selectSubFamily(sf: SubFamily): void {
    if (this.selectedSubFamily?.id === sf.id) {
      this.selectedSubFamily = null;
      this.selectedSubFamilyArticles = [];
      return;
    }
    this.selectedSubFamily = sf;
    this.loadingSubFamilyArticles = true;
    this.selectedSubFamilyArticles = [];
    this.articleService.getAll(undefined, sf.id).subscribe({
      next: (res) => {
        this.loadingSubFamilyArticles = false;
        if (res.success && res.data) {
          this.selectedSubFamilyArticles = res.data;
        }
      },
      error: () => {
        this.loadingSubFamilyArticles = false;
      },
    });
  }

  closeSelectedSubFamily(): void {
    this.selectedSubFamily = null;
    this.selectedSubFamilyArticles = [];
  }

  getSubFamiliesForFamily(familyId: string): SubFamily[] {
    return this.subFamiliesByFamilyId[familyId] || [];
  }

  getTotalArticlesForFamily(familyId: string): number {
    const subs = this.getSubFamiliesForFamily(familyId);
    return subs.reduce((acc, sf) => acc + (sf.articleCount || 0), 0);
  }

  get displayedFamilies(): Family[] {
    if (this.selectedFamilyFilter === 'ALL') {
      return this.families;
    }
    const selected = this.selectedFamilyFilter.trim().toLowerCase();
    return this.families.filter(
      (f) => f.name.trim().toLowerCase() === selected,
    );
  }

  applyGlobalFamilyFilter(): void {
    if (this.selectedFamilyFilter === 'ALL') {
      this.filteredLowStockAlerts = [...this.lowStockAlerts];
      this.filteredExpiringBatches = [...this.expiringBatches];
      this.filteredExpiredBatches = [...this.expiredBatches];
    } else {
      const selected = this.selectedFamilyFilter.trim().toLowerCase();

      // Filter Low Stock Alerts
      this.filteredLowStockAlerts = this.lowStockAlerts.filter((a) => {
        const fam = (a.familyName || '').trim().toLowerCase();
        return fam === selected;
      });

      // Filter Expiring Batches
      this.filteredExpiringBatches = this.expiringBatches.filter((b) => {
        const fam = (
          b.familyName ||
          this.getArticleFamily(b.productId || b.articleId) ||
          ''
        )
          .trim()
          .toLowerCase();
        return fam === selected;
      });

      // Filter Already Expired Batches
      this.filteredExpiredBatches = this.expiredBatches.filter((b) => {
        const fam = (
          b.familyName ||
          this.getArticleFamily(b.productId || b.articleId) ||
          ''
        )
          .trim()
          .toLowerCase();
        return fam === selected;
      });
    }
  }

  getArticleFamily(articleId?: string): string | null {
    if (!articleId) return null;
    const match = this.lowStockAlerts.find((a) => a.productId === articleId);
    return match?.familyName || null;
  }

  canReview(): boolean {
    return this.authService.isAdmin() || this.authService.isSuperAdmin();
  }

  quickApprove(req: ApprovalRequestResponse): void {
    this.confirmDialogService
      .confirm({
        title: "Approuver l'Opération",
        message:
          'Êtes-vous certain de vouloir approuver cette opération en attente ?',
        itemDetails: {
          name: req.title,
          subtitle: req.description,
          extra: `Demandeur : ${req.requestedByName}`,
        },
        consequence:
          'Cette opération sera immédiatement validée et exécutée dans le système.',
        type: 'info',
        confirmText: 'Approuver',
        cancelText: 'Annuler',
      })
      .then((confirmed) => {
        if (confirmed) {
          this.actionLoading = true;
          this.approvalService
            .approve(req.id, 'Approuvé via Tableau de Bord')
            .subscribe({
              next: () => {
                this.actionLoading = false;
                this.toastService.success(
                  `Demande "${req.title}" approuvée avec succès.`,
                );
                this.loadPendingApprovals();
                this.dashboardService.getStats().subscribe({
                  next: (res) => {
                    if (res.success) this.stats = res.data;
                  },
                });
              },
              error: (err) => {
                this.actionLoading = false;
                this.toastService.error(
                  err.error?.message || 'Erreur lors de l’approbation.',
                );
              },
            });
        }
      });
  }

  quickReject(req: ApprovalRequestResponse): void {
    const notes = prompt(`Motif du refus pour "${req.title}" :`);
    if (notes === null) return;
    this.actionLoading = true;
    this.approvalService
      .reject(req.id, notes || 'Refusé depuis le Tableau de bord')
      .subscribe({
        next: () => {
          this.actionLoading = false;
          this.toastService.warning(`Demande "${req.title}" rejetée.`);
          this.loadPendingApprovals();
        },
        error: (err) => {
          this.actionLoading = false;
          this.toastService.error(
            err.error?.message || 'Erreur lors du refus.',
          );
        },
      });
  }

  getRequestTypeLabel(type: string): string {
    switch (type) {
      case 'STOCK_EXIT':
        return 'Sortie de Stock';
      case 'STOCK_ENTRY':
        return 'Réception (BL)';
      case 'ARTICLE_CREATE':
        return 'Création Article';
      case 'ARTICLE_UPDATE':
        return 'Modification Article';
      case 'ARTICLE_DELETE':
        return 'Suppression Article';
      default:
        return type;
    }
  }

  getBadgeClass(type: string): string {
    switch (type) {
      case 'STOCK_EXIT':
        return 'badge-danger';
      case 'STOCK_ENTRY':
        return 'badge-success';
      case 'ARTICLE_CREATE':
        return 'badge-info';
      case 'ARTICLE_UPDATE':
        return 'badge-warning';
      default:
        return 'badge-secondary';
    }
  }

  getTimeRemaining(expiresAt: string): string {
    const now = new Date().getTime();
    const expiry = new Date(expiresAt).getTime();
    const diffMs = expiry - now;
    if (diffMs <= 0) return 'Expiré';
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m restantes`;
  }

  exportLowStockPdf(): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastService.warning(
        'Veuillez autoriser les fenêtres contextuelles pour imprimer le PDF.',
      );
      return;
    }

    // Uniquement les articles actuellement affichés (selon le filtre appliqué)
    const items = this.filteredLowStockAlerts;
    const filterText =
      this.selectedFamilyFilter === 'ALL'
        ? 'Toutes les familles thérapeutiques'
        : `Famille Thérapeutique : ${this.selectedFamilyFilter}`;
    const dateStr = new Date().toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const rowsHtml = items
      .map(
        (it, idx) => `
      <tr>
        <td style="text-align: center;">${idx + 1}</td>
        <td>
          <strong>${it.productName}</strong><br/>
          <small style="color: #64748b;">Code: ${it.productCode}</small>
        </td>
        <td><span class="badge-pdf">${it.familyName || 'Général'}</span></td>
        <td>${it.warehouseName}<br/><small style="color: #64748b;">${it.rowLocation || '-'}</small></td>
        <td style="text-align: right; color: #dc2626; font-weight: bold;">${it.currentStock} ${it.unitOfMeasure}</td>
        <td style="text-align: right;">${it.minStockThreshold} ${it.unitOfMeasure}</td>
        <td style="text-align: right; color: #dc2626; font-weight: bold;">-${it.deficit} ${it.unitOfMeasure}</td>
      </tr>
    `,
      )
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>Rapport d'Audit - Articles en Rupture Critique</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          body {
            font-family: Arial, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 20px;
            font-size: 11pt;
          }
          .report-header {
            border-bottom: 2px solid #0f766e;
            padding-bottom: 15px;
            margin-bottom: 20px;
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
          }
          .title-area h1 {
            color: #0f766e;
            font-size: 16pt;
            margin: 0 0 5px 0;
            text-transform: uppercase;
          }
          .title-area p {
            margin: 0;
            color: #475569;
            font-size: 10pt;
          }
          .meta-area {
            text-align: right;
            font-size: 9pt;
            color: #475569;
          }
          .kpi-summary {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 12px 16px;
            margin-bottom: 20px;
            display: flex;
            justify-content: space-between;
          }
          .kpi-box { font-size: 10pt; }
          .kpi-box strong { color: #dc2626; font-size: 12pt; }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            font-size: 9.5pt;
          }
          th {
            background-color: #f1f5f9;
            color: #334155;
            font-weight: bold;
            padding: 8px 10px;
            border: 1px solid #cbd5e1;
            text-align: left;
          }
          td {
            padding: 8px 10px;
            border: 1px solid #e2e8f0;
            vertical-align: top;
          }
          tr:nth-child(even) { background-color: #f8fafc; }
          .badge-pdf {
            background: #e0f2fe;
            color: #0369a1;
            padding: 2px 6px;
            border-radius: 4px;
            font-size: 8pt;
            font-weight: bold;
          }
          .signatures {
            margin-top: 50px;
            display: flex;
            justify-content: space-between;
            page-break-inside: avoid;
          }
          .sig-box {
            width: 40%;
            border-top: 1px dashed #94a3b8;
            padding-top: 8px;
            text-align: center;
            font-size: 9.5pt;
          }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="report-header">
          <div class="title-area">
            <h1>Laboratoire Central Pharmaceutique</h1>
            <p><strong>RAPPORT D'AUDIT DU STOCK CRITIQUE & SEUILS DE SÉCURITÉ</strong></p>
            <p style="font-size: 9pt; color: #0f766e; font-weight: bold; margin-top: 4px;">Périmètre : ${filterText}</p>
          </div>
          <div class="meta-area">
            <p><strong>Date d'émission :</strong> ${dateStr}</p>
            <p><strong>Généré par :</strong> ${this.authService.getUser()?.fullName || 'Utilisateur Système'}</p>
            <p><strong>Statut :</strong> Urgence Réapprovisionnement</p>
          </div>
        </div>

        <div class="kpi-summary">
          <div class="kpi-box">Articles affichés en rupture : <strong>${items.length}</strong></div>
          <div class="kpi-box">Famille appliquée : <strong>${this.selectedFamilyFilter === 'ALL' ? 'Toutes' : this.selectedFamilyFilter}</strong></div>
          <div class="kpi-box">Classification : <strong>Rupture Immédiate</strong></div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 30px; text-align: center;">#</th>
              <th>Article Pharmaceutique</th>
              <th>Famille Thérapeutique</th>
              <th>Emplacement</th>
              <th style="text-align: right;">Stock Actuel</th>
              <th style="text-align: right;">Seuil Min</th>
              <th style="text-align: right;">Déficit</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="signatures">
          <div class="sig-box">
            <strong>Le Responsable de Gestion des Stocks</strong><br/><br/><br/>
            (Date et Visa)
          </div>
          <div class="sig-box">
            <strong>Le Pharmacien Responsable / Directeur</strong><br/><br/><br/>
            (Date et Visa)
          </div>
        </div>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }

  exportingInventoryPdf = false;
  exportingSubFamilyPdf = false;

  exportSubFamilyInventoryPdf(sf: SubFamily): void {
    this.exportingSubFamilyPdf = true;
    forkJoin({
      articlesRes: this.articleService.getAll(undefined, sf.id, true),
      batchesRes: this.batchService.getAll(),
    }).subscribe({
      next: ({ articlesRes, batchesRes }) => {
        this.exportingSubFamilyPdf = false;
        const activeList = articlesRes.success && articlesRes.data ? articlesRes.data : [];
        if (activeList.length === 0) {
          this.toastService.warning(
            `Aucun article actif à extraire pour la sous-famille « ${sf.name} ».`,
          );
          return;
        }
        const batches = batchesRes.success && batchesRes.data ? batchesRes.data : [];
        const user = this.authService.getUser();
        const operator = user?.fullName || user?.username || 'Opérateur';
        const filterLabel = sf.familyName ? `${sf.familyName} / ${sf.name}` : sf.name;
        this.qrPdfService.exportInventoryStatePdf(
          activeList,
          batches,
          operator,
          filterLabel,
        );
        this.toastService.success(
          `État de l'inventaire pour « ${sf.name} » extrait en PDF !`,
        );
      },
      error: () => {
        this.exportingSubFamilyPdf = false;
        this.toastService.error(
          "Erreur lors de l'extraction de l'inventaire de la sous-famille.",
        );
      },
    });
  }

  exportInventoryStatePdf(): void {
    this.exportingInventoryPdf = true;
    forkJoin({
      articlesRes: this.articleService.getAll(undefined, true),
      batchesRes: this.batchService.getAll(),
    }).subscribe({
      next: ({ articlesRes, batchesRes }) => {
        this.exportingInventoryPdf = false;
        if (!articlesRes.success || !articlesRes.data) {
          this.toastService.error("Impossible de récupérer l'état de l'inventaire.");
          return;
        }
        let list = articlesRes.data;
        if (this.selectedFamilyFilter && this.selectedFamilyFilter !== 'ALL') {
          list = list.filter((a) => a.familyName === this.selectedFamilyFilter);
        }
        if (list.length === 0) {
          this.toastService.warning('Aucun article actif à extraire pour ce filtre.');
          return;
        }
        const batches = batchesRes.success && batchesRes.data ? batchesRes.data : [];
        const user = this.authService.getUser();
        const operator = user?.fullName || user?.username || 'Opérateur';
        this.qrPdfService.exportInventoryStatePdf(
          list,
          batches,
          operator,
          this.selectedFamilyFilter,
        );
        this.toastService.success("État actuel de l'inventaire (avec lots) extrait en PDF !");
      },
      error: () => {
        this.exportingInventoryPdf = false;
        this.toastService.error("Erreur lors de l'extraction de l'inventaire.");
      },
    });
  }

  exportCsv(): void {
    this.downloading = true;
    this.dashboardService.downloadCsv().subscribe({
      next: (blob) => {
        this.downloading = false;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `inventaire_pharmaceutique_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => {
        this.downloading = false;
        this.toastService.error('Erreur lors de l’exportation CSV.');
      },
    });
  }

  getEmptyArticleRequest(): ArticleRequest {
    return {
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
  }

  openCreateArticleModal(targetSubFamily?: SubFamily | null): void {
    this.newArticleRequest = this.getEmptyArticleRequest();
    this.newArticleRequest.articleCode =
      'ART-' + Math.floor(1000 + Math.random() * 9000);

    if (targetSubFamily) {
      this.articleModalFamilyId = targetSubFamily.familyId;
      this.articleModalSubFamilies = this.subFamilies.filter(
        (sf) => sf.familyId === targetSubFamily.familyId,
      );
      this.newArticleRequest.subFamilyId = targetSubFamily.id;
      this.newArticleRequest.familyId = targetSubFamily.familyId;
    } else if (this.families.length > 0) {
      this.articleModalFamilyId = this.families[0].id;
      this.onArticleModalFamilyChange();
    } else {
      this.articleModalFamilyId = '';
      this.articleModalSubFamilies = [...this.subFamilies];
    }

    this.showArticleModal = true;
  }

  closeArticleModal(): void {
    this.showArticleModal = false;
  }

  onArticleModalFamilyChange(): void {
    if (this.articleModalFamilyId) {
      this.articleModalSubFamilies = this.subFamilies.filter(
        (sf) => sf.familyId === this.articleModalFamilyId,
      );
      this.newArticleRequest.familyId = this.articleModalFamilyId;
      if (this.articleModalSubFamilies.length > 0) {
        this.newArticleRequest.subFamilyId = this.articleModalSubFamilies[0].id;
      } else {
        this.newArticleRequest.subFamilyId = '';
      }
    } else {
      this.articleModalSubFamilies = [...this.subFamilies];
      this.newArticleRequest.familyId = undefined;
      this.newArticleRequest.subFamilyId = '';
    }
  }

  onArticleCodeScanned(code: string): void {
    this.showScannerForArticle = false;
    this.newArticleRequest.articleCode = code;
  }

  saveArticle(): void {
    if (!this.newArticleRequest.subFamilyId) {
      this.toastService.warning(
        "Veuillez sélectionner une sous-famille pour l'article.",
      );
      return;
    }
    if (!this.newArticleRequest.name?.trim()) {
      this.toastService.warning("Veuillez saisir la désignation de l'article.");
      return;
    }
    if (!this.newArticleRequest.articleCode?.trim()) {
      this.toastService.warning("Veuillez saisir le code de l'article.");
      return;
    }

    this.newArticleRequest.familyId = this.articleModalFamilyId || undefined;
    this.savingArticle = true;

    this.articleService.create(this.newArticleRequest).subscribe({
      next: (res) => {
        this.savingArticle = false;
        if (res.success) {
          this.toastService.success(
            `Article "${res.data.name}" créé avec succès !`,
          );
          this.showArticleModal = false;
          // Refresh dashboard data and counts
          this.loadData();
          if (this.selectedSubFamily) {
            this.selectSubFamily(this.selectedSubFamily);
          }
        }
      },
      error: (err) => {
        this.savingArticle = false;
        this.toastService.error(
          err.error?.message || "Erreur lors de la création de l'article.",
          'Échec Création',
        );
      },
    });
  }
}
