package com.pharma.stock.movement;

/**
 * Picking / stock allocation strategies for warehouse withdrawals.
 */
public enum PickingStrategy {
    /**
     * Premier Périmé, Premier Sorti:
     * Standard strategy for medications and perishable reagents (earliest expiry first).
     */
    FEFO,

    /**
     * Premier Entré, Premier Sorti:
     * For non-perishable articles (glassware, plastics, needles, packaging materials).
     * Allocates based on arrival date (stock_entries.entry_date ASC) rather than expiry date.
     */
    FIFO,

    /**
     * Mono-Lot / Anti-Fragmentation:
     * For clinical batches, hospital orders, or trials.
     * Ensures an entire withdrawal line is fulfilled from 1 single batch rather than multiple small portions.
     */
    SINGLE_BATCH,

    /**
     * Vidange d'Entames / Batch Exhaustion:
     * When batches have similar expiry dates, prioritizes the smallest remaining quantities
     * to empty shelves completely and avoid lingering remnant balances.
     */
    CLEAN_SWEEP
}

