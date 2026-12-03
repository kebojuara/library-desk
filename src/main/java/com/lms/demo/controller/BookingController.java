package com.lms.demo.controller;

import com.lms.demo.dto.BookingRequest;
import com.lms.demo.dto.BookingView;
import com.lms.demo.dto.CancelBookingRequest;
import com.lms.demo.service.BookingService;
import com.lms.demo.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api")
public class BookingController {
    private final BookingService service;
    private final UserService users;

    public BookingController(BookingService service, UserService users) {
        this.service = service;
        this.users = users;
    }

    @GetMapping("/getBookingDetails")
    public List<BookingView> bookings(Principal principal) {
        return service.findAll(users.current(principal.getName()));
    }

    @PostMapping("/makeBooking")
    public BookingView make(@Valid @RequestBody BookingRequest request,
                            @RequestHeader(name = "Idempotency-Key", required = false) String requestKey,
                            Principal principal) {
        return service.create(request.getIsbn(), request.getQuantity(), requestKey, users.current(principal.getName()));
    }

    @PostMapping("/cancelBooking")
    public ResponseEntity<Void> cancel(@Valid @RequestBody CancelBookingRequest request, Principal principal) {
        service.cancel(request.getBookingId(), users.current(principal.getName()));
        return ResponseEntity.noContent().build();
    }
}
