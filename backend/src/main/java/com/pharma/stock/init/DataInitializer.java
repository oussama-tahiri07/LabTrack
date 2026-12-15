package com.pharma.stock.init;

import com.pharma.stock.balance.StockBalance;
import com.pharma.stock.balance.StockBalanceRepository;
import com.pharma.stock.batch.Batch;
import com.pharma.stock.batch.BatchRepository;
import com.pharma.stock.product.Article;
import com.pharma.stock.product.ArticleRepository;
import com.pharma.stock.product.Family;
import com.pharma.stock.product.FamilyRepository;
import com.pharma.stock.product.SubFamily;
import com.pharma.stock.product.SubFamilyRepository;
import com.pharma.stock.product.UnitOfMeasure;
import com.pharma.stock.supplier.Supplier;
import com.pharma.stock.supplier.SupplierRepository;
import com.pharma.stock.user.Role;
import com.pharma.stock.user.User;
import com.pharma.stock.user.UserRepository;
import com.pharma.stock.warehouse.Warehouse;
import com.pharma.stock.warehouse.WarehouseRepository;
import com.pharma.stock.warehouse.WarehouseRow;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final FamilyRepository familyRepository;
    private final SubFamilyRepository subFamilyRepository;
    private final WarehouseRepository warehouseRepository;
    private final ArticleRepository articleRepository;
    private final SupplierRepository supplierRepository;
    private final BatchRepository batchRepository;
    private final StockBalanceRepository stockBalanceRepository;
    private final PasswordEncoder passwordEncoder;
    private final org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    @Override
    @Transactional
    public void run(String... args) {
        fixLegacyDatabaseConstraints();
        seedUsers();
        //seedData();
        //migrateSubFamiliesIfMissing();
    }

    private void fixLegacyDatabaseConstraints() {
        try {
            jdbcTemplate.execute("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check");
            jdbcTemplate.execute("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('ROLE_SUPER_ADMIN', 'ROLE_ADMIN', 'ROLE_ADJOINT', 'ROLE_MANAGER', 'ROLE_EMPLOYEE'))");
            jdbcTemplate.execute("UPDATE users SET enforce_working_hours = false WHERE enforce_working_hours IS NULL");
            jdbcTemplate.execute("UPDATE users SET work_start_time = '08:00:00' WHERE work_start_time IS NULL");
            jdbcTemplate.execute("UPDATE users SET work_end_time = '18:00:00' WHERE work_end_time IS NULL");
            jdbcTemplate.execute("UPDATE users SET work_days = 'MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY' WHERE work_days IS NULL");
            jdbcTemplate.execute("UPDATE users SET role = 'ROLE_ADMIN' WHERE username != 'superadmin' AND role = 'ROLE_SUPER_ADMIN'");
            
            // Fix legacy column names for batches: product_id -> article_id
            jdbcTemplate.execute("""
                DO $$ 
                BEGIN 
                  IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'batches' AND column_name = 'product_id') AND 
                     NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = 'batches' AND column_name = 'article_id') THEN
                    ALTER TABLE batches RENAME COLUMN product_id TO article_id;
                  END IF;
                END $$;
            """);

            // Drop any legacy foreign keys on ANY table pointing to the obsolete 'products' table
            jdbcTemplate.execute("""
                DO $$ 
                DECLARE
                    r RECORD;
                BEGIN 
                    -- 1. Drop all foreign key constraints on any table that reference 'products'
                    FOR r IN (
                        SELECT tc.table_name, tc.constraint_name 
                        FROM information_schema.table_constraints tc
                        JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
                        WHERE tc.constraint_type = 'FOREIGN KEY'
                          AND ccu.table_name = 'products'
                    ) LOOP
                        EXECUTE 'ALTER TABLE ' || quote_ident(r.table_name) || ' DROP CONSTRAINT IF EXISTS ' || quote_ident(r.constraint_name) || ' CASCADE';
                    END LOOP;

                    -- 2. Explicitly drop the legacy constraint name from previous Hibernate generation
                    EXECUTE 'ALTER TABLE batches DROP CONSTRAINT IF EXISTS fkjb38v1mk479a6t6ay2mewo03m CASCADE';

                    -- 3. Ensure foreign key on batches correctly points to 'articles(id)'
                    IF NOT EXISTS (
                        SELECT 1 FROM information_schema.table_constraints tc
                        JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
                        WHERE tc.table_name = 'batches' 
                          AND tc.constraint_type = 'FOREIGN KEY'
                          AND ccu.table_name = 'articles'
                    ) THEN
                        ALTER TABLE batches ADD CONSTRAINT fk_batches_articles FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE;
                    END IF;
                END $$;
            """);
            
            // Clean up any orphaned batches referencing deleted articles
            jdbcTemplate.execute("DELETE FROM stock_balances WHERE batch_id IN (SELECT id FROM batches WHERE article_id IS NULL OR article_id NOT IN (SELECT id FROM articles))");
            jdbcTemplate.execute("DELETE FROM stock_entry_items WHERE batch_id IN (SELECT id FROM batches WHERE article_id IS NULL OR article_id NOT IN (SELECT id FROM articles))");
            jdbcTemplate.execute("DELETE FROM stock_exit_items WHERE batch_id IN (SELECT id FROM batches WHERE article_id IS NULL OR article_id NOT IN (SELECT id FROM articles))");
            jdbcTemplate.execute("DELETE FROM batches WHERE article_id IS NULL OR article_id NOT IN (SELECT id FROM articles)");

            // Drop NOT NULL constraints on legacy columns and apply defaults safely
            jdbcTemplate.execute("""
                DO $$
                BEGIN
                    BEGIN ALTER TABLE batches ALTER COLUMN current_quantity DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE batches ALTER COLUMN initial_quantity DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE batches ALTER COLUMN status DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE batches ALTER COLUMN storage_location DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE batches ALTER COLUMN current_quantity SET DEFAULT 0; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE batches ALTER COLUMN initial_quantity SET DEFAULT 0; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE batches ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true; EXCEPTION WHEN OTHERS THEN NULL; END;

                    BEGIN ALTER TABLE articles ADD COLUMN IF NOT EXISTS is_perishable BOOLEAN DEFAULT true; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN UPDATE articles SET is_perishable = true WHERE is_perishable IS NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE articles ADD COLUMN IF NOT EXISTS default_picking_strategy VARCHAR(30) DEFAULT 'FEFO'; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN UPDATE articles SET default_picking_strategy = 'FEFO' WHERE default_picking_strategy IS NULL; EXCEPTION WHEN OTHERS THEN NULL; END;

                    BEGIN ALTER TABLE stock_entries ALTER COLUMN recorded_by DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entries ALTER COLUMN supplier_id DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entries ADD COLUMN IF NOT EXISTS supplier_name VARCHAR(150); EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entries ADD COLUMN IF NOT EXISTS supplier_code VARCHAR(50); EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN 
                        UPDATE stock_entries se 
                        SET supplier_name = s.name, supplier_code = s.code 
                        FROM suppliers s 
                        WHERE se.supplier_id = s.id AND (se.supplier_name IS NULL OR se.supplier_code IS NULL); 
                    EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entries ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'APPROVED'; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entries ADD COLUMN IF NOT EXISTS is_temporary BOOLEAN DEFAULT false; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entries ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entries ADD COLUMN IF NOT EXISTS reviewed_by UUID; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entries ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN UPDATE stock_entries SET status = 'APPROVED' WHERE status IS NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN UPDATE stock_entries SET is_temporary = false WHERE is_temporary IS NULL; EXCEPTION WHEN OTHERS THEN NULL; END;

                    BEGIN ALTER TABLE stock_exits ALTER COLUMN recorded_by DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_exits ALTER COLUMN responsible_employee_id DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;

                    BEGIN ALTER TABLE stock_entry_items ALTER COLUMN batch_number DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entry_items ALTER COLUMN manufacturing_date DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entry_items ALTER COLUMN expiry_date DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_entry_items ALTER COLUMN product_id DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                    BEGIN ALTER TABLE stock_exit_items ALTER COLUMN product_id DROP NOT NULL; EXCEPTION WHEN OTHERS THEN NULL; END;
                END $$;
            """);

            // Ensure stock_entries foreign key to suppliers uses ON DELETE SET NULL (never cascade delete stock entries)
            jdbcTemplate.execute("""
                DO $$
                DECLARE
                    r RECORD;
                BEGIN
                    FOR r IN (
                        SELECT tc.constraint_name 
                        FROM information_schema.table_constraints AS tc 
                        JOIN information_schema.key_column_usage AS kcu 
                          ON tc.constraint_name = kcu.constraint_name 
                          AND tc.table_schema = kcu.table_schema 
                        WHERE tc.constraint_type = 'FOREIGN KEY' 
                          AND tc.table_name = 'stock_entries' 
                          AND kcu.column_name = 'supplier_id'
                    ) LOOP
                        EXECUTE 'ALTER TABLE stock_entries DROP CONSTRAINT IF EXISTS ' || quote_ident(r.constraint_name);
                    END LOOP;
                    BEGIN
                        ALTER TABLE stock_entries ADD CONSTRAINT fk_stock_entries_supplier 
                        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;
                    EXCEPTION WHEN OTHERS THEN NULL;
                    END;
                END $$;
            """);

            // Update sub_families unique constraint to composite UNIQUE(family_id, code) instead of global code
            jdbcTemplate.execute("""
                DO $$
                DECLARE
                    r RECORD;
                BEGIN
                    FOR r IN (
                        SELECT tc.constraint_name 
                        FROM information_schema.table_constraints AS tc 
                        JOIN information_schema.key_column_usage AS kcu 
                          ON tc.constraint_name = kcu.constraint_name 
                          AND tc.table_schema = kcu.table_schema 
                        WHERE tc.constraint_type = 'UNIQUE' 
                          AND tc.table_name = 'sub_families' 
                          AND kcu.column_name = 'code'
                    ) LOOP
                        EXECUTE 'ALTER TABLE sub_families DROP CONSTRAINT IF EXISTS ' || quote_ident(r.constraint_name);
                    END LOOP;
                    BEGIN
                        ALTER TABLE sub_families ADD CONSTRAINT uk_sub_families_family_code 
                        UNIQUE (family_id, code);
                    EXCEPTION WHEN OTHERS THEN NULL;
                    END;
                END $$;
            """);
            log.info("Database constraints and user default fields verified/updated successfully.");
        } catch (Exception e) {
            log.debug("Database constraint check adjustment skipped: {}", e.getMessage());
        }
    }

    private void seedUsers() {
        // 1. Super Admin
        if (!userRepository.existsByUsername("superadmin")) {
            User superAdmin = User.builder()
                    .username("superadmin")
                    .email("superadmin@pharmastock.ma")
                    .password(passwordEncoder.encode("SuperAdmin@123456"))
                    .firstName("Directeur")
                    .lastName("Général")
                    .role(Role.ROLE_SUPER_ADMIN)
                    .active(true)
                    .build();
            userRepository.save(superAdmin);
            log.info("Initialized Super Admin: superadmin / SuperAdmin@123456");
        }

        // if (!userRepository.existsByUsername("admin")) {
        //     User admin = User.builder()
        //             .username("admin")
        //             .email("admin@pharmastock.ma")
        //             .password(passwordEncoder.encode("Admin@123456"))
        //             .firstName("Responsable")
        //             .lastName("Admin")
        //             .role(Role.ROLE_ADMIN)
        //             .active(true)
        //             .build();
        //     userRepository.save(admin);
        //     log.info("Initialized default admin alias: admin / Admin@123456 (ROLE_ADMIN)");
        // }

        // // 2. 3 Admins (Managers / Pharmaciens Responsables)
        // if (!userRepository.existsByUsername("admin1")) {
        //     User admin1 = User.builder()
        //             .username("admin1")
        //             .email("karim.admin@pharmastock.ma")
        //             .password(passwordEncoder.encode("Admin@123456"))
        //             .firstName("Dr. Karim")
        //             .lastName("El Amrani")
        //             .role(Role.ROLE_ADMIN)
        //             .active(true)
        //             .build();
        //     userRepository.save(admin1);
        //     log.info("Initialized Admin 1: admin1 / Admin@123456");
        // }

        // if (!userRepository.existsByUsername("admin2")) {
        //     User admin2 = User.builder()
        //             .username("admin2")
        //             .email("samira.admin@pharmastock.ma")
        //             .password(passwordEncoder.encode("Admin@123456"))
        //             .firstName("Dr. Samira")
        //             .lastName("Bennani")
        //             .role(Role.ROLE_ADMIN)
        //             .active(true)
        //             .build();
        //     userRepository.save(admin2);
        //     log.info("Initialized Admin 2: admin2 / Admin@123456");
        // }

        // if (!userRepository.existsByUsername("admin3")) {
        //     User admin3 = User.builder()
        //             .username("admin3")
        //             .email("youssef.admin@pharmastock.ma")
        //             .password(passwordEncoder.encode("Admin@123456"))
        //             .firstName("Dr. Youssef")
        //             .lastName("Alami")
        //             .role(Role.ROLE_ADMIN)
        //             .active(true)
        //             .build();
        //     userRepository.save(admin3);
        //     log.info("Initialized Admin 3: admin3 / Admin@123456");
        // }

        // if (!userRepository.existsByUsername("manager")) {
        //     User manager = User.builder()
        //             .username("manager")
        //             .email("manager@pharmastock.ma")
        //             .password(passwordEncoder.encode("Manager@123456"))
        //             .firstName("Stock")
        //             .lastName("Manager")
        //             .role(Role.ROLE_ADMIN)
        //             .active(true)
        //             .build();
        //     userRepository.save(manager);
        // }

        // // 3. Employees ("Adjoint" / Adjoint technique / Opérateur)
        // if (!userRepository.existsByUsername("adjoint1")) {
        //     User adjoint1 = User.builder()
        //             .username("adjoint1")
        //             .email("fatima.adjoint@pharmastock.ma")
        //             .password(passwordEncoder.encode("Adjoint@123456"))
        //             .firstName("Fatima")
        //             .lastName("Zahra")
        //             .role(Role.ROLE_ADJOINT)
        //             .active(true)
        //             .build();
        //     userRepository.save(adjoint1);
        //     log.info("Initialized Adjoint 1: adjoint1 / Adjoint@123456");
        // }

        // if (!userRepository.existsByUsername("adjoint2")) {
        //     User adjoint2 = User.builder()
        //             .username("adjoint2")
        //             .email("hassan.adjoint@pharmastock.ma")
        //             .password(passwordEncoder.encode("Adjoint@123456"))
        //             .firstName("Hassan")
        //             .lastName("Tazi")
        //             .role(Role.ROLE_ADJOINT)
        //             .active(true)
        //             .build();
        //     userRepository.save(adjoint2);
        //     log.info("Initialized Adjoint 2: adjoint2 / Adjoint@123456");
        // }

        // if (!userRepository.existsByUsername("employee")) {
        //     User employee = User.builder()
        //             .username("employee")
        //             .email("employee@pharmastock.ma")
        //             .password(passwordEncoder.encode("Employee@123456"))
        //             .firstName("Lab")
        //             .lastName("Technician")
        //             .role(Role.ROLE_ADJOINT)
        //             .active(true)
        //             .build();
        //     userRepository.save(employee);
        // }
    }

    private void seedData() {
        if (familyRepository.count() > 0) {
            return;
        }

        // 1. Entrepôts & Predefined Rows
        Warehouse warehouseCentral = Warehouse.builder()
                .code("ENT-CENTRAL")
                .name("Entrepôt Central")
                .location("Bâtiment A - Rez-de-chaussée")
                .description("Stockage principal sous température régulée (15-25°C)")
                .active(true)
                .build();

        WarehouseRow rowA01 = WarehouseRow.builder().rowCode("R-A01").rowName("Rangée A-01").active(true).build();
        WarehouseRow rowA02 = WarehouseRow.builder().rowCode("R-A02").rowName("Rangée A-02").active(true).build();
        WarehouseRow rowA03 = WarehouseRow.builder().rowCode("R-A03").rowName("Rangée A-03").active(true).build();
        WarehouseRow rowB01 = WarehouseRow.builder().rowCode("R-B01").rowName("Rangée B-01").active(true).build();
        warehouseCentral.addRow(rowA01);
        warehouseCentral.addRow(rowA02);
        warehouseCentral.addRow(rowA03);
        warehouseCentral.addRow(rowB01);
        warehouseCentral = warehouseRepository.save(warehouseCentral);

        Warehouse warehouseCold = Warehouse.builder()
                .code("ENT-FROID")
                .name("Chambre Froide 2-8°C")
                .location("Bâtiment B - Zone Biologiques")
                .description("Chaîne du froid pour vaccins et produits thermosensibles")
                .active(true)
                .build();
        WarehouseRow rowF01 = WarehouseRow.builder().rowCode("ZONE-F01").rowName("Zone Frigo F-01 (Vaccins)").active(true).build();
        WarehouseRow rowF02 = WarehouseRow.builder().rowCode("ZONE-F02").rowName("Zone Frigo F-02 (Insulines)").active(true).build();
        warehouseCold.addRow(rowF01);
        warehouseCold.addRow(rowF02);
        warehouseCold = warehouseRepository.save(warehouseCold);

        Warehouse warehouseReagents = Warehouse.builder()
                .code("ENT-REACTIFS")
                .name("Magasin Solvants & Réactifs")
                .location("Bâtiment Chimique C")
                .description("Armoires ventilées pour réactifs et solvants")
                .active(true)
                .build();
        WarehouseRow rowC01 = WarehouseRow.builder().rowCode("R-C01").rowName("Rangée C-01 (Inflammables)").active(true).build();
        WarehouseRow rowC02 = WarehouseRow.builder().rowCode("R-C02").rowName("Rangée C-02 (Acides)").active(true).build();
        warehouseReagents.addRow(rowC01);
        warehouseReagents.addRow(rowC02);
        warehouseReagents = warehouseRepository.save(warehouseReagents);

        // 2. Product Families & Sub-Families
        Family antibiotics = familyRepository.save(Family.builder()
                .code("FAM-ANTIBIO")
                .name("Antibiotiques")
                .description("Médicaments antibactériens et antimicrobiens")
                .active(true)
                .build());

        SubFamily penicillins = subFamilyRepository.save(SubFamily.builder()
                .code("SF-PENI")
                .name("Pénicillines & Dérivés")
                .description("Antibiotiques de la famille des bêta-lactamines")
                .family(antibiotics)
                .active(true)
                .build());

        subFamilyRepository.save(SubFamily.builder()
                .code("SF-CEPH")
                .name("Céphalosporines")
                .description("Bêta-lactamines à large spectre")
                .family(antibiotics)
                .active(true)
                .build());

        Family analgesics = familyRepository.save(Family.builder()
                .code("FAM-ANALGES")
                .name("Analgésiques & Antipyrétiques")
                .description("Médicaments contre la douleur et la fièvre")
                .active(true)
                .build());

        SubFamily antipyretics = subFamilyRepository.save(SubFamily.builder()
                .code("SF-ANTIPYR")
                .name("Antipyrétiques & Antalgiques Simples")
                .description("Médicaments contre la douleur et la fièvre (Paracétamol)")
                .family(analgesics)
                .active(true)
                .build());

        subFamilyRepository.save(SubFamily.builder()
                .code("SF-AINS")
                .name("Anti-inflammatoires Non Stéroïdiens (AINS)")
                .description("Ibuprofène, Kétoprofène, etc.")
                .family(analgesics)
                .active(true)
                .build());

        Family reagents = familyRepository.save(Family.builder()
                .code("FAM-REAGENT")
                .name("Réactifs de Laboratoire & Solvants")
                .description("Produits chimiques et solvants pour contrôle qualité")
                .active(true)
                .build());

        SubFamily organicSolvents = subFamilyRepository.save(SubFamily.builder()
                .code("SF-SOLVENT")
                .name("Solvants Organiques")
                .description("Éthanol, méthanol, acétone pour contrôle qualité")
                .family(reagents)
                .active(true)
                .build());

        // 3. Suppliers
        Supplier pfizer = supplierRepository.save(Supplier.builder()
                .code("SUP-PFIZER")
                .name("Pfizer Distribution Ltd")
                .contactPerson("Dr. Robert Vance")
                .email("orders@pfizer-distrib.com")
                .phone("+33 1 40 50 60 70")
                .address("23 Boulevard de la Recherche, Paris")
                .taxNumber("FR98765432101")
                .active(true)
                .build());

        Supplier sanofi = supplierRepository.save(Supplier.builder()
                .code("SUP-SANOFI")
                .name("Sanofi Healthcare Logistics")
                .contactPerson("Marie Laurent")
                .email("contact@sanofi-logistics.com")
                .phone("+33 1 70 80 90 00")
                .address("54 Avenue de l'Innovation, Lyon")
                .taxNumber("FR12345678909")
                .active(true)
                .build());

        // 4. Articles
        Article amoxicillin = articleRepository.save(Article.builder()
                .articleCode("MED-AMOX-500")
                .name("Amoxicilline 500mg Gélules")
                .reference("REF-AMX-500G")
                .family(antibiotics)
                .subFamily(penicillins)
                .unitOfMeasure(UnitOfMeasure.BOX)
                .minStock(new BigDecimal("30.000"))
                .maxStock(new BigDecimal("200.000"))
                .unitPrice(new BigDecimal("12.50"))
                .description("Antibiotique à large spectre (boîte de 30 gélules)")
                .active(true)
                .build());

        Article paracetamol = articleRepository.save(Article.builder()
                .articleCode("MED-PARA-1000")
                .name("Paracétamol 1000mg Comprimés")
                .reference("REF-PARA-1000C")
                .family(analgesics)
                .subFamily(antipyretics)
                .unitOfMeasure(UnitOfMeasure.BOX)
                .minStock(new BigDecimal("50.000"))
                .maxStock(new BigDecimal("300.000"))
                .unitPrice(new BigDecimal("4.20"))
                .description("Antalgique et antipyrétique (boîte de 20 comprimés)")
                .active(true)
                .build());

        Article ethanol = articleRepository.save(Article.builder()
                .articleCode("LAB-ETH-96")
                .name("Éthanol 96% Grade Analytique")
                .reference("REF-SOLV-ETH96")
                .family(reagents)
                .subFamily(organicSolvents)
                .unitOfMeasure(UnitOfMeasure.LITER)
                .minStock(new BigDecimal("15.000"))
                .maxStock(new BigDecimal("80.000"))
                .unitPrice(new BigDecimal("28.00"))
                .description("Solvant haute pureté pour laboratoire et contrôle qualité")
                .active(true)
                .build());

        // 5. Batches
        Batch batchAmx1 = batchRepository.save(Batch.builder()
                .article(amoxicillin)
                .batchNumber("LOT-AMX-2026A")
                .manufacturingDate(LocalDate.now().minusMonths(4))
                .expiryDate(LocalDate.now().plusMonths(18))
                .qualityStatus("CONFORME")
                .active(true)
                .build());

        Batch batchAmx2 = batchRepository.save(Batch.builder()
                .article(amoxicillin)
                .batchNumber("LOT-AMX-2025Z")
                .manufacturingDate(LocalDate.now().minusMonths(11))
                .expiryDate(LocalDate.now().plusDays(25)) // Expiring soon!
                .qualityStatus("CONFORME")
                .active(true)
                .build());

        Batch batchPara = batchRepository.save(Batch.builder()
                .article(paracetamol)
                .batchNumber("LOT-PAR-2026-01")
                .manufacturingDate(LocalDate.now().minusMonths(2))
                .expiryDate(LocalDate.now().plusYears(2))
                .qualityStatus("CONFORME")
                .active(true)
                .build());

        Batch batchEth = batchRepository.save(Batch.builder()
                .article(ethanol)
                .batchNumber("LOT-ETH-2026-01")
                .manufacturingDate(LocalDate.now().minusMonths(1))
                .expiryDate(LocalDate.now().plusYears(3))
                .qualityStatus("CONFORME")
                .active(true)
                .build());

        // 6. Stock Balances (Physical Inventory per batch & warehouse row)
        // Amoxicillin Lot A: 85 boxes in Rangée A-01
        stockBalanceRepository.save(StockBalance.builder()
                .batch(batchAmx1)
                .warehouseRow(rowA01)
                .quantity(new BigDecimal("85.000"))
                .updatedAt(LocalDateTime.now())
                .build());

        // Amoxicillin Lot Z: 12 boxes in Rangée A-02
        stockBalanceRepository.save(StockBalance.builder()
                .batch(batchAmx2)
                .warehouseRow(rowA02)
                .quantity(new BigDecimal("12.000"))
                .updatedAt(LocalDateTime.now())
                .build());

        // Paracetamol: 180 boxes in Rangée A-03
        stockBalanceRepository.save(StockBalance.builder()
                .batch(batchPara)
                .warehouseRow(rowA03)
                .quantity(new BigDecimal("180.000"))
                .updatedAt(LocalDateTime.now())
                .build());

        // Ethanol: 8 liters in Rangée C-01 (below minStock 15 -> triggers low stock alert!)
        stockBalanceRepository.save(StockBalance.builder()
                .batch(batchEth)
                .warehouseRow(rowC01)
                .quantity(new BigDecimal("8.000"))
                .updatedAt(LocalDateTime.now())
                .build());

        log.info("Initialized pharmaceutical data: Entrepôts, Rows, Families, Articles, Batches, and StockBalances.");
    }

    private void migrateSubFamiliesIfMissing() {
        try {
            List<Family> families = familyRepository.findAll();
            for (Family f : families) {
                if (subFamilyRepository.findByFamilyId(f.getId()).isEmpty()) {
                    String subCode = "SF-" + f.getCode().replace("FAM-", "");
                    if (subFamilyRepository.existsByCode(subCode)) {
                        subCode = subCode + "-" + f.getId().toString().substring(0, 4).toUpperCase();
                    }
                    SubFamily defaultSub = subFamilyRepository.save(SubFamily.builder()
                            .code(subCode)
                            .name(f.getName() + " - Général")
                            .description("Sous-famille standard par défaut pour " + f.getName())
                            .family(f)
                            .active(true)
                            .build());
                    log.info("Création de la sous-famille par défaut {} pour la famille {}", defaultSub.getCode(), f.getName());
                }
            }

            // Link any articles missing sub_family_id
            List<Article> articles = articleRepository.findAll();
            for (Article a : articles) {
                if (a.getSubFamily() == null && a.getFamily() != null) {
                    List<SubFamily> subs = subFamilyRepository.findByFamilyId(a.getFamily().getId());
                    if (!subs.isEmpty()) {
                        a.setSubFamily(subs.get(0));
                        articleRepository.save(a);
                        log.info("Article {} rattaché à la sous-famille {}", a.getName(), subs.get(0).getName());
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Migration des sous-familles ignorée ou déjà appliquée: {}", e.getMessage());
        }
    }
}
