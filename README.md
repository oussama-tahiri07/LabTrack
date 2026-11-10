# Pharmaceutical Stock Management System (Système de Gestion de Stock Pharmaceutique)

A centralized solution for pharmaceutical laboratories to manage inventory operations, monitor stock levels, ensure batch traceability, track expiration dates, and control warehouse placements.

---

## 🏗️ System Architecture

```
Pharmaceutical/
├── backend/                  # Java 21 + Spring Boot 3.3.5 REST API
│   ├── src/main/java/com/pharma/stock/
│   │   ├── auth/            # JWT, Security configs, login & register
│   │   ├── user/            # User administration & role-based access
│   │   ├── product/         # Products, Product Families (Categories), Units
│   │   ├── warehouse/       # Entrepôts / Storage Facilities & row placements
│   │   ├── supplier/        # Suppliers directory & stock entry tracking
│   │   ├── batch/           # Batch tracking, FEFO calculations, expiry alerts
│   │   ├── movement/        # Stock entries & exits, over-withdrawal protection
│   │   ├── inventory/       # Real-time stock alerts & physical reconciliation
│   │   ├── dashboard/       # Aggregated KPIs & CSV inventory export
│   │   └── init/            # DataInitializer (seeds demo users, products, batches)
│   └── pom.xml
│
└── frontend-web/             # Angular 19 Standalone Single Page Application
    ├── src/app/
    │   ├── core/            # Models, Services, Interceptors (JWT, Error), Guards
    │   ├── shared/          # Layout (Sidebar, Header, Main layout)
    │   └── features/        # Dashboard, Products, Families, Entrepôts, Movements,
    │                        # Batches, Inventory Audit, Suppliers, Users
    └── package.json
```

---

## 🔑 Default Seed Credentials (Out of the Box)

| Role | Username | Password | Permissions |
|---|---|---|---|
| **Administrator** | `admin` | `Admin@123456` | Full system access, User administration, Deactivations |
| **Stock Manager** | `manager` | `Manager@123456` | Product catalog, Entrepôts, Stock entries, Adjustments |
| **Employee** | `employee` | `Employee@123456` | Product consultation, Stock exits / dispensing |

---

## 🚀 Running the Applications

### 1. Centralized Backend (Spring Boot 3 + Java 21)
```powershell
cd backend
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"
mvn spring-boot:run
```
- **API Base URL**: `http://localhost:8080/api`
- **Swagger / OpenAPI Documentation**: `http://localhost:8080/api/swagger-ui.html`

### 2. Web Application (Angular 19)
```powershell
cd frontend-web
npm start
```
- **Web Portal**: `http://localhost:4200`

