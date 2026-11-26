#!/bin/bash
# =========================================================================
# Script de Sauvegarde Automatique Quotidienne de la Base PostgreSQL
# =========================================================================

BACKUP_DIR="/var/backups/pharma_stock"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/pharma_backup_${TIMESTAMP}.sql.gz"

mkdir -p ${BACKUP_DIR}

# Exporter et compresser la base de données depuis le conteneur Docker
docker exec pharma_postgres_db pg_dump -U pharma_admin pharma_stock_db | gzip > ${BACKUP_FILE}

# Conserver uniquement les sauvegardes des 30 derniers jours (rotation automatique)
find ${BACKUP_DIR} -type f -name "pharma_backup_*.sql.gz" -mtime +30 -delete

echo "[$(date)] Sauvegarde réussie : ${BACKUP_FILE}"
