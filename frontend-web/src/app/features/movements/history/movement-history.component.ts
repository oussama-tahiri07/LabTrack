import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MovementService } from '../../../core/services/movement.service';
import { AuthService } from '../../../core/services/auth.service';
import { MovementHistoryItem, MovementType } from '../../../core/models/movement.model';

@Component({
  selector: 'app-movement-history',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">
          Historique des Flux de Stock
          @if (authService.isAdjoint()) {
            <span class="badge badge-info" style="font-size: 0.75rem; vertical-align: middle; margin-left: 8px;">Mon Historique</span>
          }
        </h1>
        <p class="page-subtitle">
          {{ authService.isAdjoint()
            ? 'Journal chronologique de vos entrées et sorties de stock enregistrées'
            : "Journal chronologique complet de l'ensemble des entrées et sorties de stock" }}
        </p>
      </div>
      <div class="filter-controls">
        <select class="form-control filter-select" [(ngModel)]="typeFilter" (change)="applyFilters()">
          <option value="ALL">Tous les flux</option>
          <option value="ENTRY">Entrées (Réceptions) uniquement</option>
          <option value="EXIT">Sorties (Dispensations) uniquement</option>
        </select>
      </div>
    </div>

    <div class="card">
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Référence</th>
              <th>Date & Heure</th>
              <th>Article</th>
              <th>N° de Lot</th>
              <th>Quantité</th>
              <th>Tiers / Motif</th>
              <th>Opérateur</th>
            </tr>
          </thead>
          <tbody>
            @if (loading) {
              <tr><td colspan="8" class="text-center py-4">Chargement de la chronologie des flux...</td></tr>
            } @else if (filteredItems.length === 0) {
              <tr><td colspan="8" class="text-center py-4 text-muted">Aucun mouvement trouvé.</td></tr>
            } @else {
              @for (item of filteredItems; track item.id) {
                <tr>
                  <td>
                    <span class="badge" [ngClass]="item.type === 'ENTRY' ? 'badge-success' : 'badge-danger'">
                      {{ item.type === 'ENTRY' ? 'ENTRÉE' : 'SORTIE' }}
                    </span>
                  </td>
                  <td><span class="font-mono font-bold">{{ item.reference }}</span></td>
                  <td>{{ item.timestamp | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td>
                    <div class="font-bold">{{ item.articleName || item.productName }}</div>
                    <div class="text-xs text-muted">{{ item.articleCode || item.productCode }}</div>
                  </td>
                  <td><span class="font-mono">{{ item.batchNumber }}</span></td>
                  <td>
                    <span class="font-bold" [ngClass]="item.type === 'ENTRY' ? 'text-success' : 'text-danger'">
                      {{ item.type === 'ENTRY' ? '+' : '-' }}{{ item.quantity }}
                    </span>
                  </td>
                  <td><span class="text-sm">{{ item.partyOrReason }}</span></td>
                  <td>{{ item.userFullName }}</td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .filter-controls {
      display: flex;
      gap: 12px;
    }
    .filter-select {
      width: 200px;
    }
    .font-mono { font-family: monospace; }
    .font-bold { font-weight: 600; }
    .text-sm { font-size: 0.8125rem; }
    .text-xs { font-size: 0.75rem; }
    .text-muted { color: var(--text-muted); }
    .text-success { color: #15803d; }
    .text-danger { color: #b91c1c; }
    .text-center { text-align: center; }
    .py-4 { padding-top: 16px; padding-bottom: 16px; }
  `]
})
export class MovementHistoryComponent implements OnInit {
  items: MovementHistoryItem[] = [];
  filteredItems: MovementHistoryItem[] = [];
  typeFilter: 'ALL' | MovementType = 'ALL';
  loading = false;

  constructor(
    private movementService: MovementService,
    public authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadHistory();
  }

  loadHistory(): void {
    this.loading = true;
    this.movementService.getHistory(200).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) {
          this.items = res.data;
          this.applyFilters();
        }
      },
      error: () => { this.loading = false; }
    });
  }

  applyFilters(): void {
    if (this.typeFilter === 'ALL') {
      this.filteredItems = [...this.items];
    } else {
      this.filteredItems = this.items.filter((it) => it.type === this.typeFilter);
    }
  }
}

