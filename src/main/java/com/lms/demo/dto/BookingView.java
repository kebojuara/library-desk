package com.lms.demo.dto;

import com.lms.demo.data.model.Booking;

import java.time.Instant;
import java.time.LocalDate;

public record BookingView(String bookingId, String isbn, LocalDate bookingDate, Integer quantity,
                          Booking.Status status, Instant closedAt, String memberName) {
    public static BookingView from(Booking booking, String memberName) {
        return new BookingView(booking.getBookingId(), booking.getIsbn(), booking.getBookingDate(),
                booking.getQuantity(), booking.getStatus(), booking.getClosedAt(), memberName);
    }
}
