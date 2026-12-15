import { Routes } from '@angular/router';
import { authGuard, adminGuard, managerOrAdminGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/auth/login/login.component';
import { MainLayoutComponent } from './shared/layout/main-layout.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { ProductListComponent } from './features/products/product-list.component';
import { FamilyListComponent } from './features/families/family-list.component';
import { WarehouseListComponent } from './features/warehouses/warehouse-list.component';
import { SupplierListComponent } from './features/suppliers/supplier-list.component';
import { StockEntryFormComponent } from './features/movements/stock-entries/stock-entry-form.component';
import { StockExitFormComponent } from './features/movements/stock-exits/stock-exit-form.component';
import { MovementHistoryComponent } from './features/movements/history/movement-history.component';
import { BatchListComponent } from './features/batches/batch-list.component';
import { InventoryAuditComponent } from './features/inventory/inventory-audit.component';
import { UserListComponent } from './features/users/user-list.component';
import { ApprovalListComponent } from './features/approvals/approval-list.component';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent
  },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'products', component: ProductListComponent },
      { path: 'families', component: FamilyListComponent },
      { path: 'warehouses', component: WarehouseListComponent },
      { path: 'suppliers', component: SupplierListComponent },
      { path: 'movements/entries', component: StockEntryFormComponent },
      { path: 'movements/exits', component: StockExitFormComponent },
      { path: 'movements/history', component: MovementHistoryComponent },
      { path: 'batches', component: BatchListComponent },
      {
        path: 'inventory/audit',
        component: InventoryAuditComponent,
        canActivate: [managerOrAdminGuard]
      },
      { path: 'approvals', component: ApprovalListComponent },
      {
        path: 'users',
        component: UserListComponent,
        canActivate: [adminGuard]
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
