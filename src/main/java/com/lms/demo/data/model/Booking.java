package com.lms.demo.data.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "order_details")
@Getter
@Setter
public class Booking {
    public enum Status { ACTIVE, CANCELLED, LEGACY, LEGACY_CLOSED }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "booking_id", length = 64)
    private String bookingId;

    @Column(length = 64)
    private String isbn;

    private LocalDate bookingDate;
    @Column(columnDefinition = "datetime(6)")
    private Instant createdAt;

    private Integer quantity;

    @Column(length = 64)
    private String ownerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Status status = Status.LEGACY;

    @Column(columnDefinition = "datetime(6)")
    private Instant closedAt;

    @Column(length = 36)
    private String requestKey;
}
