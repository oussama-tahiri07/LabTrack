package com.pharma.stock.movement.dto;

import com.pharma.stock.movement.MovementType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MovementHistoryDto {
    private UUID id;
    private MovementType type; // ENTRY or EXIT
    private String reference;
    private String deliveryNoteNumber;
    private LocalDateTime timestamp;
    private String articleCode;
    private String articleName;
    // Backward compatibility
    private String productCode;
    private String productName;
    private String batchNumber;
    private String warehouseRow;
    private BigDecimal quantity;
    private String partyOrReason; // Supplier Name for Entry, Reason for Exit
    private String userFullName;
}
